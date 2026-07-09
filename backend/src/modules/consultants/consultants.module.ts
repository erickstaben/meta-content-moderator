import { Module } from '@nestjs/common';
import { AuthJwtModule } from '../auth/auth-jwt.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { QueueModule } from '../../infrastructure/queue/queue.module';
import { InstagramModule } from '../instagram/instagram.module';
import { ConsultantsController } from './consultants.controller';
import { ConsultantsService } from './consultants.service';
import { TokenLifecycleProcessor } from './token-lifecycle.processor';
import { TokenLifecycleService } from './token-lifecycle.service';

@Module({
  imports: [AuthJwtModule, InstagramModule, QueueModule],
  controllers: [ConsultantsController],
  providers: [ConsultantsService, RolesGuard, TokenLifecycleService, TokenLifecycleProcessor],
  exports: [ConsultantsService],
})
export class ConsultantsModule {}
