import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { QueueJobStatus } from '@prisma/client';
import { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

export type MediaPreparationJobData = {
  queueJobId: string;
};

@Processor(QUEUE_NAMES.MEDIA_PREPARATION)
export class MediaPreparationProcessor extends WorkerHost {
  private readonly logger = new Logger(MediaPreparationProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<MediaPreparationJobData>): Promise<{ status: string }> {
    const queueJob = await this.prisma.queueJob.findUnique({
      where: { id: job.data.queueJobId },
      include: { ingestionEvent: true },
    });

    if (!queueJob) {
      return { status: 'missing' };
    }

    try {
      await this.prisma.queueJob.update({
        where: { id: queueJob.id },
        data: { status: QueueJobStatus.PREPARING, attempts: { increment: 1 } },
      });

      // Next phase: download media, upload MinIO, enqueue analysis-dispatch.
      this.logger.log(
        `Media preparation placeholder for job ${queueJob.id} (event ${queueJob.ingestionEventId})`,
      );

      await this.prisma.queueJob.update({
        where: { id: queueJob.id },
        data: { status: QueueJobStatus.READY_FOR_ANALYSIS },
      });

      return { status: QueueJobStatus.READY_FOR_ANALYSIS };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Media preparation failed';
      await this.prisma.queueJob.update({
        where: { id: queueJob.id },
        data: {
          status: QueueJobStatus.FAILED_RETRYABLE,
          lastError: message,
          attempts: { increment: 1 },
        },
      });
      throw error;
    }
  }
}
