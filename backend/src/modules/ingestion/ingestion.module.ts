import { Module } from '@nestjs/common';
import { QueueModule } from '../../infrastructure/queue/queue.module';
import { StorageModule } from '../../infrastructure/storage/storage.module';
import { AuthJwtModule } from '../auth/auth-jwt.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ConsultantsModule } from '../consultants/consultants.module';
import { InstagramModule } from '../instagram/instagram.module';
import { AnalysisModule } from '../analysis/analysis.module';
import { ProcessingModule } from '../processing/processing.module';
import { RulesModule } from '../rules/rules.module';
import { AnalysisDispatchProcessor } from './analysis-dispatch.processor';
import { IngestionOpsService } from './ingestion-ops.service';
import { IngestionBootstrapService } from './ingestion-bootstrap.service';
import { IngestionController } from './ingestion.controller';
import { IngestionNormalizerService } from './ingestion-normalizer.service';
import { IngestionProcessor } from './ingestion.processor';
import { IngestionService } from './ingestion.service';
import { MediaPreparationProcessor } from './media-preparation.processor';
import { MediaPreparationService } from './media-preparation.service';
import { MetaWebhookController } from './meta-webhook.controller';
import { MetaWebhookGuard } from './guards/meta-webhook.guard';

@Module({
  imports: [
    QueueModule,
    StorageModule,
    InstagramModule,
    ConsultantsModule,
    AuthJwtModule,
    AnalysisModule,
    ProcessingModule,
    RulesModule,
  ],
  controllers: [MetaWebhookController, IngestionController],
  providers: [
    IngestionService,
    IngestionOpsService,
    IngestionNormalizerService,
    IngestionProcessor,
    MediaPreparationService,
    MediaPreparationProcessor,
    AnalysisDispatchProcessor,
    IngestionBootstrapService,
    RolesGuard,
    MetaWebhookGuard,
  ],
  exports: [IngestionService],
})
export class IngestionModule {}
