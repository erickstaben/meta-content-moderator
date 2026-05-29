import { Module } from '@nestjs/common';
import { AuthJwtModule } from '../auth/auth-jwt.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ConsultantsModule } from '../consultants/consultants.module';
import { InstagramModule } from '../instagram/instagram.module';
import { VideosController } from './videos.controller';
import { VideosService } from './videos.service';

@Module({
  imports: [AuthJwtModule, ConsultantsModule, InstagramModule],
  controllers: [VideosController],
  providers: [VideosService, RolesGuard],
  exports: [VideosService],
})
export class VideosModule {}
