import { Module } from '@nestjs/common';
import { AnalysisModule } from '../analysis/analysis.module';
import { AuthJwtModule } from '../auth/auth-jwt.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ProcessingCallbacksController } from './processing-callbacks.controller';
import { ProcessingCallbacksService } from './processing-callbacks.service';
import { ProcessingEngineClient } from './processing-engine.client';
import { ProcessingOpsController } from './processing-ops.controller';
import { ProcessingOpsService } from './processing-ops.service';
import { ProcessingReconcileService } from './processing-reconcile.service';
import { ProcessingWebhookGuard } from './guards/processing-webhook.guard';

@Module({
  imports: [AnalysisModule, AuthJwtModule],
  controllers: [ProcessingCallbacksController, ProcessingOpsController],
  providers: [
    ProcessingEngineClient,
    ProcessingCallbacksService,
    ProcessingOpsService,
    ProcessingReconcileService,
    ProcessingWebhookGuard,
    RolesGuard,
  ],
  exports: [ProcessingEngineClient, ProcessingCallbacksService],
})
export class ProcessingModule {}
