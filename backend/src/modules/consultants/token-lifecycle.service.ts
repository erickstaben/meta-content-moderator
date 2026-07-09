import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SocialConnectionStatus } from '@prisma/client';
import { Queue } from 'bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ConsultantsService } from './consultants.service';

export const TOKEN_REFRESH_JOB = 'refresh-all-tokens';

@Injectable()
export class TokenLifecycleService implements OnModuleInit {
  private readonly logger = new Logger(TokenLifecycleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly consultantsService: ConsultantsService,
    private readonly configService: ConfigService,
    @InjectQueue(QUEUE_NAMES.WEBHOOK_DELIVERY) private readonly queue: Queue,
  ) {}

  async onModuleInit(): Promise<void> {
    const enabled =
      this.configService.get<string>('TOKEN_REFRESH_ENABLED', 'true') === 'true';
    if (!enabled) {
      return;
    }

    await this.queue.add(
      TOKEN_REFRESH_JOB,
      { job: TOKEN_REFRESH_JOB },
      {
        repeat: { every: 24 * 60 * 60 * 1000 },
        jobId: TOKEN_REFRESH_JOB,
        removeOnComplete: true,
      },
    );
    this.logger.log('Scheduled daily Instagram token refresh check');
  }

  async refreshExpiringTokens(): Promise<{ refreshed: number; failed: number }> {
    const connections = await this.prisma.socialConnection.findMany({
      where: { platform: 'instagram', status: SocialConnectionStatus.ACTIVE },
    });

    let refreshed = 0;
    let failed = 0;

    for (const connection of connections) {
      try {
        const before = connection.expiresAt?.getTime() ?? 0;
        const after = await this.consultantsService.ensureInstagramTokenFresh(connection);
        if (after.expiresAt && after.expiresAt.getTime() > before) {
          refreshed += 1;
        }
      } catch {
        failed += 1;
      }
    }

    return { refreshed, failed };
  }
}
