import { describe, expect, it } from 'vitest';
import { signWebhook } from '../src/webhook.js';
import { validateSubmitBody } from '../src/validation.js';
import { JobStore } from '../src/store.js';
import { loadConfig } from '../src/config.js';

describe('validateSubmitBody', () => {
  const validBody = {
    queueJobId: '3b1a0001-0000-4000-8000-000000000001',
    tenantId: 'c9f0a1b2-0000-4000-8000-000000000001',
    mediaAssetId: 'd4e5f6a7-0000-4000-8000-000000000001',
    media: {
      mediaType: 'VIDEO',
      bucket: 'meta-media',
      storageKey: 'tenant/profile/video.mp4',
    },
  };

  it('accepts valid body', () => {
    const result = validateSubmitBody(validBody);
    expect(result.ok).toBe(true);
  });

  it('rejects missing storage location', () => {
    const result = validateSubmitBody({
      ...validBody,
      media: { mediaType: 'VIDEO', bucket: 'meta-media' },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.error.code).toBe('INVALID_MEDIA_LOCATION');
    }
  });

  it('rejects multiple storage locations', () => {
    const result = validateSubmitBody({
      ...validBody,
      media: {
        mediaType: 'VIDEO',
        bucket: 'meta-media',
        storageKey: 'a.mp4',
        prefix: 'folder/',
      },
    });
    expect(result.ok).toBe(false);
  });
});

describe('JobStore idempotency', () => {
  it('returns same job for duplicate queueJobId', () => {
    const config = loadConfig();
    const store = new JobStore(config);
    const body = {
      queueJobId: '3b1a0001-0000-4000-8000-000000000001',
      tenantId: 'c9f0a1b2-0000-4000-8000-000000000001',
      mediaAssetId: 'd4e5f6a7-0000-4000-8000-000000000001',
      media: { mediaType: 'VIDEO' as const, bucket: 'meta-media', storageKey: 'a.mp4' },
    };
    const first = store.create(body, 'http://localhost/callback');
    const second = store.create(body, 'http://localhost/callback');
    expect(first.engineJobId).toBe(second.engineJobId);
  });
});

describe('signWebhook', () => {
  it('produces deterministic HMAC signature', () => {
    const sig = signWebhook('secret', '1234567890', '{"event":"job.succeeded"}');
    expect(sig).toMatch(/^sha256=[a-f0-9]{64}$/);
    expect(sig).toBe(signWebhook('secret', '1234567890', '{"event":"job.succeeded"}'));
  });
});
