import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { QueueJobStatus } from '@prisma/client';
import { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { MediaPreparationService } from './media-preparation.service';

export type MediaPreparationJobData = {
  queueJobId: string;
};

@Processor(QUEUE_NAMES.MEDIA_PREPARATION)
export class MediaPreparationProcessor extends WorkerHost {
  private readonly logger = new Logger(MediaPreparationProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaPreparationService: MediaPreparationService,
  ) {
    super();
  }

  async process(job: Job<MediaPreparationJobData>): Promise<{ status: string; storageKey?: string }> {
    const queueJob = await this.prisma.queueJob.findUnique({
      where: { id: job.data.queueJobId },
    });

    if (!queueJob) {
      return { status: 'missing' };
    }

    try {
      await this.prisma.queueJob.update({
        where: { id: queueJob.id },
        data: { status: QueueJobStatus.PREPARING, attempts: { increment: 1 } },
      });

      const result = await this.mediaPreparationService.prepare(job.data.queueJobId);

      return {
        status: QueueJobStatus.READY_FOR_ANALYSIS,
        storageKey: result.storageKey,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Media preparation failed';
      const attempts = queueJob.attempts + 1;
      const isFinal = attempts >= 3;

      await this.prisma.queueJob.update({
        where: { id: queueJob.id },
        data: {
          status: isFinal ? QueueJobStatus.FAILED_FINAL : QueueJobStatus.FAILED_RETRYABLE,
          lastError: message,
        },
      });

      this.logger.error(`Media preparation failed for ${queueJob.id}: ${message}`);
      throw error;
    }
  }
}
