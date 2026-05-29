import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IngestionService } from './ingestion.service';

@Injectable()
export class IngestionBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(IngestionBootstrapService.name);

  constructor(
    private readonly ingestionService: IngestionService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const enabled =
      this.configService.get<string>('INGESTION_SYNC_ENABLED', 'true') === 'true';
    if (!enabled) {
      this.logger.log('Periodic Instagram sync disabled (INGESTION_SYNC_ENABLED=false)');
      return;
    }

    await this.ingestionService.schedulePeriodicSync();
  }
}
