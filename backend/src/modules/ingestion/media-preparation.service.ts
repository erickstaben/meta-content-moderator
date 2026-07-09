import { InjectQueue } from '@nestjs/bullmq';
import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  QueueJobStatus,
  SocialConnectionStatus,
} from '@prisma/client';
import axios from 'axios';
import { Queue } from 'bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { ConsultantsService } from '../consultants/consultants.service';
import { InstagramService } from '../instagram/instagram.service';
import { NormalizedSocialEvent } from './types/normalized-social-event';
import { AnalysisDispatchMessageV1 } from './types/analysis-dispatch-message';

const MAX_DOWNLOAD_BYTES = 100 * 1024 * 1024;

@Injectable()
export class MediaPreparationService {
  private readonly logger = new Logger(MediaPreparationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly instagramService: InstagramService,
    private readonly consultantsService: ConsultantsService,
    @InjectQueue(QUEUE_NAMES.ANALYSIS_DISPATCH)
    private readonly analysisDispatchQueue: Queue,
  ) {}

  async prepare(queueJobId: string): Promise<{ storageKey: string; mediaAssetId: string }> {
    const queueJob = await this.prisma.queueJob.findUnique({
      where: { id: queueJobId },
      include: { ingestionEvent: true },
    });

    if (!queueJob?.ingestionEvent) {
      throw new NotFoundException(`Queue job ${queueJobId} not found`);
    }

    const event = queueJob.ingestionEvent;
    const normalized = this.parseNormalized(event.normalizedPayload, event.rawPayload);
    const externalMediaId = normalized.externalMediaId;

    let mediaAsset = await this.prisma.mediaAsset.findUnique({
      where: {
        tenantId_externalMediaId: {
          tenantId: queueJob.tenantId,
          externalMediaId,
        },
      },
    });

    if (!mediaAsset) {
      throw new NotFoundException(`Media asset ${externalMediaId} not found`);
    }

    if (mediaAsset.storageKey) {
      await this.dispatchAnalysis(queueJob, mediaAsset.id, mediaAsset.storageKey, normalized);
      return { storageKey: mediaAsset.storageKey, mediaAssetId: mediaAsset.id };
    }

    const sourceUrl = await this.resolveSourceUrl(
      queueJob.tenantId,
      queueJob.licensedProfileId,
      externalMediaId,
      mediaAsset.sourceUrl ?? normalized.sourceUrl,
    );

    const { buffer, contentType, extension } = await this.downloadMedia(
      sourceUrl,
      normalized.mediaType,
    );

    const storageKey = `${queueJob.tenantId}/${queueJob.licensedProfileId}/${externalMediaId}.${extension}`;
    await this.storageService.putObject({
      key: storageKey,
      body: buffer,
      contentType,
    });

    mediaAsset = await this.prisma.mediaAsset.update({
      where: { id: mediaAsset.id },
      data: {
        storageKey,
        localFilePath: storageKey,
        sourceUrl,
        mediaType: normalized.mediaType,
        title: normalized.caption ?? mediaAsset.title,
        downloadedAt: new Date(),
      },
    });

    this.logger.log(`Stored media ${externalMediaId} at s3://${this.storageService.getBucket()}/${storageKey}`);

    await this.dispatchAnalysis(queueJob, mediaAsset.id, storageKey, normalized);

    return { storageKey, mediaAssetId: mediaAsset.id };
  }

  private async dispatchAnalysis(
    queueJob: { id: string; tenantId: string; licensedProfileId: string; ingestionEventId: string | null },
    mediaAssetId: string,
    storageKey: string,
    normalized: NormalizedSocialEvent,
  ): Promise<void> {
    const message: AnalysisDispatchMessageV1 = {
      version: 1,
      tenantId: queueJob.tenantId,
      licensedProfileId: queueJob.licensedProfileId,
      mediaAssetId,
      queueJobId: queueJob.id,
      ingestionEventId: queueJob.ingestionEventId,
      externalMediaId: normalized.externalMediaId,
      mediaType: normalized.mediaType,
      storageKey,
      bucket: this.storageService.getBucket(),
      caption: normalized.caption,
      permalink: normalized.permalink,
      publishedAt: normalized.publishedAt,
    };

    await this.analysisDispatchQueue.add('dispatch-analysis', message, {
      jobId: `analysis-${queueJob.id}`,
      removeOnComplete: 500,
      removeOnFail: 1000,
    });
  }

  private async resolveSourceUrl(
    tenantId: string,
    licensedProfileId: string,
    externalMediaId: string,
    existingUrl?: string | null,
  ): Promise<string> {
    if (existingUrl) {
      return existingUrl;
    }

    const connection = await this.prisma.socialConnection.findFirst({
      where: {
        tenantId,
        licensedProfileId,
        platform: 'instagram',
        status: SocialConnectionStatus.ACTIVE,
      },
    });

    if (!connection) {
      throw new BadGatewayException('No active Instagram connection for media download');
    }

    const fresh = await this.consultantsService.ensureInstagramTokenFresh(connection);
    const details = await this.instagramService.getMediaDetails(
      externalMediaId,
      fresh.accessToken,
    );

    if (!details.media_url) {
      throw new BadGatewayException('Instagram did not return a downloadable media URL');
    }

    return details.media_url;
  }

  private async downloadMedia(
    sourceUrl: string,
    mediaType: string,
  ): Promise<{ buffer: Buffer; contentType: string; extension: string }> {
    const response = await axios.get<ArrayBuffer>(sourceUrl, {
      responseType: 'arraybuffer',
      timeout: 300_000,
      maxContentLength: MAX_DOWNLOAD_BYTES,
      maxBodyLength: MAX_DOWNLOAD_BYTES,
    });

    const buffer = Buffer.from(response.data);
    const contentType =
      (response.headers['content-type'] as string | undefined) ??
      this.defaultContentType(mediaType);
    const extension = this.extensionFor(mediaType, contentType);

    return { buffer, contentType, extension };
  }

  private parseNormalized(
    normalizedPayload: Prisma.JsonValue | null,
    rawPayload: Prisma.JsonValue,
  ): NormalizedSocialEvent {
    if (normalizedPayload && typeof normalizedPayload === 'object') {
      return normalizedPayload as unknown as NormalizedSocialEvent;
    }

    const raw = rawPayload as {
      id: string;
      caption?: string;
      timestamp: string;
      media_type: string;
      media_url?: string;
      permalink?: string;
    };

    return {
      platform: 'instagram',
      externalMediaId: raw.id,
      externalUserId: 'unknown',
      mediaType: raw.media_type,
      caption: raw.caption ?? null,
      permalink: raw.permalink ?? null,
      sourceUrl: raw.media_url ?? null,
      publishedAt: raw.timestamp,
    };
  }

  private defaultContentType(mediaType: string): string {
    if (mediaType === 'VIDEO') {
      return 'video/mp4';
    }
    return 'image/jpeg';
  }

  private extensionFor(mediaType: string, contentType: string): string {
    if (contentType.includes('mp4') || mediaType === 'VIDEO') {
      return 'mp4';
    }
    if (contentType.includes('png')) {
      return 'png';
    }
    return 'jpg';
  }
}
