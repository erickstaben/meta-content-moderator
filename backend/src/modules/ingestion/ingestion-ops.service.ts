import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, NotFoundException } from '@nestjs/common';
import { IngestionEventStatus, QueueJobStatus } from '@prisma/client';
import { Queue } from 'bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { INGESTION_JOB_NAMES } from './ingestion-queue.types';

@Injectable()
export class IngestionOpsService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.MEDIA_PREPARATION) private readonly mediaPrepQueue: Queue,
    @InjectQueue(QUEUE_NAMES.INGESTION) private readonly ingestionQueue: Queue,
  ) {}

  async getStats(tenantId: string) {
    const [events, jobs, failedJobs, alerts] = await Promise.all([
      this.prisma.ingestionEvent.groupBy({
        by: ['status'],
        where: { tenantId },
        _count: true,
      }),
      this.prisma.queueJob.groupBy({
        by: ['status'],
        where: { tenantId },
        _count: true,
      }),
      this.prisma.queueJob.count({
        where: {
          tenantId,
          status: { in: [QueueJobStatus.FAILED_FINAL, QueueJobStatus.FAILED_RETRYABLE] },
        },
      }),
      this.prisma.violationAlert.count({
        where: { tenantId, deliveryStatus: 'PENDING' },
      }),
    ]);

    return { events, jobs, failedJobs, pendingAlerts: alerts };
  }

  async listJobs(tenantId: string, limit = 50) {
    return this.prisma.queueJob.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        ingestionEvent: { select: { externalMediaId: true, source: true } },
        mediaAsset: { select: { externalMediaId: true, storageKey: true, mediaType: true } },
      },
    });
  }

  async retryJob(tenantId: string, jobId: string) {
    const job = await this.prisma.queueJob.findFirst({
      where: { id: jobId, tenantId },
    });
    if (!job) {
      throw new NotFoundException('Queue job not found');
    }

    await this.prisma.queueJob.update({
      where: { id: job.id },
      data: {
        status: QueueJobStatus.RECEIVED,
        lastError: null,
      },
    });

    const event = job.ingestionEventId
      ? await this.prisma.ingestionEvent.findUnique({
          where: { id: job.ingestionEventId },
          select: { status: true },
        })
      : null;

    if (event?.status === IngestionEventStatus.QUEUED || !job.ingestionEventId) {
      await this.mediaPrepQueue.add(
        'prepare-media',
        { queueJobId: job.id },
        { jobId: `retry-prep-${job.id}-${Date.now()}` },
      );
    } else if (job.ingestionEventId) {
      await this.ingestionQueue.add(
        INGESTION_JOB_NAMES.PROCESS_EVENT,
        { name: INGESTION_JOB_NAMES.PROCESS_EVENT, ingestionEventId: job.ingestionEventId },
        { jobId: `retry-ingest-${job.id}-${Date.now()}` },
      );
    }

    return { retried: true, jobId: job.id };
  }

  async reprocessStuckEvents(tenantId: string): Promise<{ requeued: number; stuck: number }> {
    const stuckEvents = await this.prisma.ingestionEvent.findMany({
      where: {
        tenantId,
        status: { in: [IngestionEventStatus.RECEIVED, IngestionEventStatus.NORMALIZED] },
      },
      select: { id: true },
    });

    let requeued = 0;
    for (const event of stuckEvents) {
      const existingJob = await this.prisma.queueJob.findFirst({
        where: { ingestionEventId: event.id },
      });
      if (existingJob) {
        continue;
      }

      await this.ingestionQueue.add(
        INGESTION_JOB_NAMES.PROCESS_EVENT,
        { name: INGESTION_JOB_NAMES.PROCESS_EVENT, ingestionEventId: event.id },
        { jobId: `reprocess-${event.id}-${Date.now()}` },
      );
      requeued += 1;
    }

    return { requeued, stuck: stuckEvents.length };
  }
}
