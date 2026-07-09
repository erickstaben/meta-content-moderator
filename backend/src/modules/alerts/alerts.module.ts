import { Module } from '@nestjs/common';
import { AnalysisModule } from '../analysis/analysis.module';
import { AuthJwtModule } from '../auth/auth-jwt.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AlertsController } from './alerts.controller';

@Module({
  imports: [AnalysisModule, AuthJwtModule],
  controllers: [AlertsController],
  providers: [RolesGuard],
})
export class AlertsModule {}
