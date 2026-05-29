import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QUEUE_NAMES } from './queue.constants';

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          url: configService.getOrThrow<string>('REDIS_URL'),
        },
      }),
    }),
    BullModule.registerQueue(
      { name: QUEUE_NAMES.INGESTION },
      { name: QUEUE_NAMES.MEDIA_PREPARATION },
      { name: QUEUE_NAMES.ANALYSIS_DISPATCH },
      { name: QUEUE_NAMES.WEBHOOK_DELIVERY },
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}
