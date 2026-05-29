import {
  Body,
  Controller,
  Post,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { createReadStream } from 'fs';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { DownloadVideoDto } from './dto/download-video.dto';
import { VideosService } from './videos.service';

@Controller('api/videos')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
export class VideosController {
  constructor(private readonly videosService: VideosService) {}

  @Post('download')
  async downloadVideo(@Body() dto: DownloadVideoDto) {
    const filePath = await this.videosService.downloadVideo(dto);
    return { filePath };
  }

  @Post('download-stream')
  async downloadVideoStream(@Body() dto: DownloadVideoDto) {
    const filePath = await this.videosService.downloadVideo(dto);
    const file = createReadStream(filePath);
    return new StreamableFile(file, {
      type: 'video/mp4',
      disposition: `attachment; filename="video_${dto.videoId}.mp4"`,
    });
  }
}
