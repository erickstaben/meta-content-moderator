import { Module } from '@nestjs/common';
import { TenantsModule } from '../tenants/tenants.module';
import { ConsultantsModule } from '../consultants/consultants.module';
import { InstagramModule } from '../instagram/instagram.module';
import { VideosController } from './videos.controller';
import { VideosService } from './videos.service';

@Module({
  imports: [TenantsModule, ConsultantsModule, InstagramModule],
  controllers: [VideosController],
  providers: [VideosService],
  exports: [VideosService],
})
export class VideosModule {}
