import { Module } from '@nestjs/common';
import { TenantsModule } from '../tenants/tenants.module';
import { InstagramModule } from '../instagram/instagram.module';
import { ConsultantsController } from './consultants.controller';
import { ConsultantsService } from './consultants.service';

@Module({
  imports: [TenantsModule, InstagramModule],
  controllers: [ConsultantsController],
  providers: [ConsultantsService],
  exports: [ConsultantsService],
})
export class ConsultantsModule {}
