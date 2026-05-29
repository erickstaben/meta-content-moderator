import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { QueueJobStatus } from '@prisma/client';
import { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { AnalysisDispatchMessageV1 } from './types/analysis-dispatch-message';

/**
 * Consumes analysis-dispatch jobs until the external analyzer service exists.
 * Marks queue jobs READY_FOR_ANALYSIS after handoff.
 */
@Processor(QUEUE_NAMES.ANALYSIS_DISPATCH)
export class AnalysisDispatchProcessor extends WorkerHost {
  private readonly logger = new Logger(AnalysisDispatchProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<AnalysisDispatchMessageV1>): Promise<{ handedOff: boolean }> {
    const payload = job.data;
    this.logger.log(
      `Analysis dispatch v${payload.version} tenant=${payload.tenantId} media=${payload.externalMediaId} key=${payload.storageKey}`,
    );

    await this.prisma.queueJob.update({
      where: { id: payload.queueJobId },
      data: { status: QueueJobStatus.READY_FOR_ANALYSIS },
    });

    return { handedOff: true };
  }
}
