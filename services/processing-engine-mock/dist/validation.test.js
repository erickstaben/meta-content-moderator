"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const webhook_js_1 = require("../src/webhook.js");
const validation_js_1 = require("../src/validation.js");
const store_js_1 = require("../src/store.js");
const config_js_1 = require("../src/config.js");
(0, vitest_1.describe)('validateSubmitBody', () => {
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
    (0, vitest_1.it)('accepts valid body', () => {
        const result = (0, validation_js_1.validateSubmitBody)(validBody);
        (0, vitest_1.expect)(result.ok).toBe(true);
    });
    (0, vitest_1.it)('rejects missing storage location', () => {
        const result = (0, validation_js_1.validateSubmitBody)({
            ...validBody,
            media: { mediaType: 'VIDEO', bucket: 'meta-media' },
        });
        (0, vitest_1.expect)(result.ok).toBe(false);
        if (!result.ok) {
            (0, vitest_1.expect)(result.error.error.code).toBe('INVALID_MEDIA_LOCATION');
        }
    });
    (0, vitest_1.it)('rejects multiple storage locations', () => {
        const result = (0, validation_js_1.validateSubmitBody)({
            ...validBody,
            media: {
                mediaType: 'VIDEO',
                bucket: 'meta-media',
                storageKey: 'a.mp4',
                prefix: 'folder/',
            },
        });
        (0, vitest_1.expect)(result.ok).toBe(false);
    });
});
(0, vitest_1.describe)('JobStore idempotency', () => {
    (0, vitest_1.it)('returns same job for duplicate queueJobId', () => {
        const config = (0, config_js_1.loadConfig)();
        const store = new store_js_1.JobStore(config);
        const body = {
            queueJobId: '3b1a0001-0000-4000-8000-000000000001',
            tenantId: 'c9f0a1b2-0000-4000-8000-000000000001',
            mediaAssetId: 'd4e5f6a7-0000-4000-8000-000000000001',
            media: { mediaType: 'VIDEO', bucket: 'meta-media', storageKey: 'a.mp4' },
        };
        const first = store.create(body, 'http://localhost/callback');
        const second = store.create(body, 'http://localhost/callback');
        (0, vitest_1.expect)(first.engineJobId).toBe(second.engineJobId);
    });
});
(0, vitest_1.describe)('signWebhook', () => {
    (0, vitest_1.it)('produces deterministic HMAC signature', () => {
        const sig = (0, webhook_js_1.signWebhook)('secret', '1234567890', '{"event":"job.succeeded"}');
        (0, vitest_1.expect)(sig).toMatch(/^sha256=[a-f0-9]{64}$/);
        (0, vitest_1.expect)(sig).toBe((0, webhook_js_1.signWebhook)('secret', '1234567890', '{"event":"job.succeeded"}'));
    });
});
