import { Injectable } from '@nestjs/common';
import { InstagramMedia } from '../instagram/types/instagram.types';
import { NormalizedSocialEvent } from './types/normalized-social-event';

@Injectable()
export class IngestionNormalizerService {
  fromInstagramMedia(
    media: InstagramMedia,
    externalUserId: string,
  ): NormalizedSocialEvent {
    return {
      platform: 'instagram',
      externalMediaId: media.id,
      externalUserId,
      mediaType: media.media_type,
      caption: media.caption ?? null,
      permalink: media.permalink ?? null,
      sourceUrl: media.media_url ?? null,
      publishedAt: media.timestamp,
    };
  }

  buildIdempotencyKey(tenantId: string, platform: string, externalEventId: string): string {
    return `${tenantId}:${platform}:${externalEventId}`;
  }
}
