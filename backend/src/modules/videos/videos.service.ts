import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import axios from 'axios';
import * as fs from 'fs';
import { promises as fsPromises } from 'fs';
import * as path from 'path';
import { Repository } from 'typeorm';
import { ConsultantsService } from '../consultants/consultants.service';
import { InstagramService } from '../instagram/instagram.service';
import { DownloadVideoDto } from './dto/download-video.dto';
import { Video } from './entities/video.entity';

@Injectable()
export class VideosService {
  private readonly logger = new Logger(VideosService.name);
  private readonly uploadDir = path.join(process.cwd(), 'uploads');

  constructor(
    @InjectRepository(Video)
    private readonly videoRepository: Repository<Video>,
    private readonly consultantsService: ConsultantsService,
    private readonly instagramService: InstagramService,
  ) {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  async downloadVideo(downloadVideoDto: DownloadVideoDto): Promise<string> {
    const { consultantId, videoId } = downloadVideoDto;
    const consultant = await this.consultantsService.findOne(consultantId);

    const mediaDetails = await this.instagramService.getMediaDetails(
      videoId,
      consultant.access_token,
    );
    if (mediaDetails.media_type !== 'VIDEO') {
      throw new BadRequestException('Selected media is not a video');
    }
    if (!mediaDetails.media_url) {
      throw new BadGatewayException('Instagram did not return a downloadable URL');
    }

    const targetPath = path.join(
      this.uploadDir,
      `video_${videoId}_${Date.now().toString()}.mp4`,
    );

    try {
      const response = await axios.get(mediaDetails.media_url, {
        responseType: 'stream',
        timeout: 300_000,
      });
      const writer = fs.createWriteStream(targetPath);
      response.data.pipe(writer);
      await new Promise<void>((resolve, reject) => {
        writer.on('finish', () => resolve());
        writer.on('error', reject);
        response.data.on('error', reject);
      });

      const video = this.videoRepository.create({
        consultant_id: consultantId,
        instagram_media_id: videoId,
        title: mediaDetails.caption ?? 'Video',
        url: mediaDetails.media_url,
        local_file_path: targetPath,
        downloaded_at: new Date(),
      });
      await this.videoRepository.save(video);
      this.logger.log(`Video downloaded to ${targetPath}`);
      return targetPath;
    } catch (error) {
      if (fs.existsSync(targetPath)) {
        await fsPromises.unlink(targetPath);
      }
      this.logger.error('Video download failed', error);
      throw new BadGatewayException('Failed to download video');
    }
  }

  async findByConsultant(consultantId: string): Promise<Video[]> {
    return this.videoRepository.find({
      where: { consultant_id: consultantId },
      order: { created_at: 'DESC' },
    });
  }
}
