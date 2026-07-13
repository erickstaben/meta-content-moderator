import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QueueJobStatus } from '@prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ProcessingCallbacksService } from './processing-callbacks.service';
import { ProcessingEngineClient } from './processing-engine.client';

@Injectable()
export class ProcessingReconcileService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ProcessingReconcileService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly engineClient: ProcessingEngineClient,
    private readonly callbacksService: ProcessingCallbacksService,
  ) {}

  onModuleInit(): void {
    if (!this.engineClient.isConfigured()) return;

    const intervalMs = 60_000;
    this.timer = setInterval(() => {
      void this.reconcileStaleJobs().catch((err) =>
        this.logger.error('Reconcile failed', err),
      );
    }, intervalMs);
    this.logger.log(`Processing job reconcile scheduled every ${intervalMs}ms`);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async reconcileStaleJobs(): Promise<void> {
    const ttlMs = this.configService.get<number>('PROCESSING_JOB_TTL_MS') ?? 1_800_000;
    const cutoff = new Date(Date.now() - ttlMs);

    const stale = await this.prisma.queueJob.findMany({
      where: {
        status: QueueJobStatus.ANALYZING,
        engineJobId: { not: null },
        dispatchedAt: { lt: cutoff },
      },
      take: 50,
    });

    for (const job of stale) {
      if (!job.engineJobId || !job.mediaAssetId) continue;

      try {
        const engineJob = await this.engineClient.getJob(job.engineJobId);
        if (['SUCCEEDED', 'FAILED', 'CANCELED'].includes(engineJob.status)) {
          this.logger.log(
            `Reconciling stale job queueJobId=${job.id} engineStatus=${engineJob.status}`,
          );
          await this.callbacksService.applyEngineTerminalState(
            job.id,
            engineJob,
            job.tenantId,
            job.mediaAssetId,
          );
        }
      } catch (err) {
        this.logger.warn(`Reconcile failed for queueJobId=${job.id}: ${String(err)}`);
        await this.prisma.queueJob.update({
          where: { id: job.id },
          data: {
            status: QueueJobStatus.FAILED_RETRYABLE,
            lastError: 'Reconcile: engine job not found or unreachable',
          },
        });
      }
    }
  }
}
