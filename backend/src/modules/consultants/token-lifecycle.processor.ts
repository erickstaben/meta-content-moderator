import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { TOKEN_REFRESH_JOB, TokenLifecycleService } from './token-lifecycle.service';

@Processor(QUEUE_NAMES.WEBHOOK_DELIVERY)
export class TokenLifecycleProcessor extends WorkerHost {
  constructor(private readonly tokenLifecycle: TokenLifecycleService) {
    super();
  }

  async process(job: Job<{ job?: string }>): Promise<unknown> {
    if (job.name === TOKEN_REFRESH_JOB || job.data?.job === TOKEN_REFRESH_JOB) {
      return this.tokenLifecycle.refreshExpiringTokens();
    }
    return { skipped: true };
  }
}
