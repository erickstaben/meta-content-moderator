import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import axios from 'axios';
import * as fs from 'fs';
import { promises as fsPromises } from 'fs';
import * as path from 'path';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ConsultantsService } from '../consultants/consultants.service';
import { InstagramService } from '../instagram/instagram.service';
import { DownloadVideoDto } from './dto/download-video.dto';

export interface VideoRecord {
  id: string;
  consultant_id: string;
  instagram_media_id: string;
  title: string | null;
  url: string | null;
  local_file_path: string | null;
  downloaded_at: Date | null;
  created_at: Date;
}

@Injectable()
export class VideosService {
  private readonly logger = new Logger(VideosService.name);
  private readonly uploadDir = path.join(process.cwd(), 'uploads');

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContextService: TenantContextService,
    private readonly consultantsService: ConsultantsService,
    private readonly instagramService: InstagramService,
  ) {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  async downloadVideo(downloadVideoDto: DownloadVideoDto): Promise<string> {
    const { consultantId, videoId } = downloadVideoDto;
    await this.consultantsService.findOne(consultantId);
    const tenantId = this.tenantContextService.getTenantId();
    const connection = await this.consultantsService.getInstagramConnection(
      consultantId,
      tenantId,
    );
    if (!connection) {
      throw new BadRequestException('Instagram connection not found');
    }
    const fresh = await this.consultantsService.ensureInstagramTokenFresh(connection);

    const mediaDetails = await this.instagramService.getMediaDetails(
      videoId,
      fresh.accessToken,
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

      await this.prisma.mediaAsset.create({
        data: {
          tenantId,
          licensedProfileId: consultantId,
          externalMediaId: videoId,
          title: mediaDetails.caption ?? 'Video',
          sourceUrl: mediaDetails.media_url,
          localFilePath: targetPath,
          downloadedAt: new Date(),
        },
      });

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

  async findByConsultant(consultantId: string): Promise<VideoRecord[]> {
    const tenantId = this.tenantContextService.getTenantId();
    const assets = await this.prisma.mediaAsset.findMany({
      where: {
        tenantId,
        licensedProfileId: consultantId,
      },
      orderBy: { createdAt: 'desc' },
    });

    return assets.map((asset) => ({
      id: asset.id,
      consultant_id: asset.licensedProfileId,
      instagram_media_id: asset.externalMediaId,
      title: asset.title,
      url: asset.sourceUrl,
      local_file_path: asset.localFilePath,
      downloaded_at: asset.downloadedAt,
      created_at: asset.createdAt,
    }));
  }
}
