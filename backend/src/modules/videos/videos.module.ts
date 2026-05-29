import { Module } from '@nestjs/common';
import { ConsultantsModule } from '../consultants/consultants.module';
import { InstagramModule } from '../instagram/instagram.module';
import { VideosController } from './videos.controller';
import { VideosService } from './videos.service';

@Module({
  imports: [ConsultantsModule, InstagramModule],
  controllers: [VideosController],
  providers: [VideosService],
  exports: [VideosService],
})
export class VideosModule {}
