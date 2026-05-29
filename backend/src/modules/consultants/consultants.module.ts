import { Module } from '@nestjs/common';
import { AuthJwtModule } from '../auth/auth-jwt.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { InstagramModule } from '../instagram/instagram.module';
import { ConsultantsController } from './consultants.controller';
import { ConsultantsService } from './consultants.service';

@Module({
  imports: [AuthJwtModule, InstagramModule],
  controllers: [ConsultantsController],
  providers: [ConsultantsService, RolesGuard],
  exports: [ConsultantsService],
})
export class ConsultantsModule {}
