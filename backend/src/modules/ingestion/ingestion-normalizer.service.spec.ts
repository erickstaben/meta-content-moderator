import { IngestionNormalizerService } from './ingestion-normalizer.service';

describe('IngestionNormalizerService', () => {
  const service = new IngestionNormalizerService();

  it('builds stable idempotency keys', () => {
    expect(service.buildIdempotencyKey('tenant-1', 'instagram', 'media-99')).toBe(
      'tenant-1:instagram:media-99',
    );
  });

  it('normalizes instagram media payloads', () => {
    const normalized = service.fromInstagramMedia(
      {
        id: 'media-1',
        caption: 'hello',
        timestamp: '2026-05-29T12:00:00+0000',
        media_type: 'VIDEO',
        media_url: 'https://cdn.example/video.mp4',
        permalink: 'https://instagram.com/p/1',
      },
      'ig-user',
    );

    expect(normalized.externalMediaId).toBe('media-1');
    expect(normalized.externalUserId).toBe('ig-user');
    expect(normalized.mediaType).toBe('VIDEO');
  });
});
