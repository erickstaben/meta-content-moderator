import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { IngestionService } from './ingestion.service';
import { INGESTION_JOB_NAMES, IngestionJobData } from './ingestion-queue.types';

@Processor(QUEUE_NAMES.INGESTION)
export class IngestionProcessor extends WorkerHost {
  private readonly logger = new Logger(IngestionProcessor.name);

  constructor(private readonly ingestionService: IngestionService) {
    super();
  }

  async process(job: Job<IngestionJobData>): Promise<unknown> {
    switch (job.data.name) {
      case INGESTION_JOB_NAMES.PROCESS_EVENT:
        await this.ingestionService.processIngestionEvent(job.data.ingestionEventId);
        return { ok: true };
      case INGESTION_JOB_NAMES.SYNC_CONNECTION:
        return this.ingestionService.syncConnection(job.data.socialConnectionId);
      case INGESTION_JOB_NAMES.SYNC_ALL:
        return this.ingestionService.syncAllActiveConnections();
      default:
        this.logger.warn(`Unknown ingestion job: ${JSON.stringify(job.data)}`);
        return { skipped: true };
    }
  }
}
