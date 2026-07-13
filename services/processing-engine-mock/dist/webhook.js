"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebhookDispatcher = void 0;
exports.signWebhook = signWebhook;
const node_crypto_1 = require("node:crypto");
const WEBHOOK_BACKOFF_MS = [5_000, 30_000, 120_000, 600_000, 1_800_000];
function signWebhook(secret, timestamp, rawBody) {
    const hmac = (0, node_crypto_1.createHmac)('sha256', secret);
    hmac.update(`${timestamp}.${rawBody}`);
    return `sha256=${hmac.digest('hex')}`;
}
class WebhookDispatcher {
    config;
    constructor(config) {
        this.config = config;
    }
    async sendSucceeded(job, verdict, severity) {
        if (job.mock.skipWebhook)
            return;
        const eventId = (0, node_crypto_1.randomUUID)();
        const envelope = {
            eventId,
            event: 'job.succeeded',
            occurredAt: new Date().toISOString(),
            engineJobId: job.engineJobId,
            queueJobId: job.queueJobId,
            tenantId: job.tenantId,
            mediaAssetId: job.mediaAssetId,
            attempts: job.attempts,
            timings: buildTimings(job),
            data: {
                verdict,
                severity: verdict === 'FAIL' ? severity ?? 'MEDIUM' : null,
                summary: buildSummary(verdict, job),
                evidence: {
                    matchedRules: verdict === 'FAIL' ? ['NO_ALCOHOL'] : [],
                    detections: [],
                    model: job.payload.analysis?.model ?? 'default',
                    modelVersion: 'mock-1.0.0',
                },
            },
        };
        await this.deliver(job.callbackUrl, envelope);
    }
    async sendFailed(job, code, message, retryable) {
        if (job.mock.skipWebhook)
            return;
        const eventId = (0, node_crypto_1.randomUUID)();
        const envelope = {
            eventId,
            event: 'job.failed',
            occurredAt: new Date().toISOString(),
            engineJobId: job.engineJobId,
            queueJobId: job.queueJobId,
            tenantId: job.tenantId,
            mediaAssetId: job.mediaAssetId,
            attempts: job.attempts,
            timings: buildTimings(job),
            data: {
                error: { code, message, retryable },
            },
        };
        await this.deliver(job.callbackUrl, envelope);
    }
    async sendCanceled(job) {
        if (job.mock.skipWebhook)
            return;
        const eventId = (0, node_crypto_1.randomUUID)();
        const envelope = {
            eventId,
            event: 'job.canceled',
            occurredAt: new Date().toISOString(),
            engineJobId: job.engineJobId,
            queueJobId: job.queueJobId,
            tenantId: job.tenantId,
            mediaAssetId: job.mediaAssetId,
            attempts: job.attempts,
            timings: buildTimings(job),
            data: {},
        };
        await this.deliver(job.callbackUrl, envelope);
    }
    async deliver(callbackUrl, envelope) {
        const rawBody = JSON.stringify(envelope);
        const maxRetries = this.config.webhookMaxRetries;
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            const timestamp = String(Date.now());
            const signature = signWebhook(this.config.webhookSecret, timestamp, rawBody);
            try {
                const res = await fetch(callbackUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${this.config.callbackToken}`,
                        'X-Signature': signature,
                        'X-Webhook-Timestamp': timestamp,
                        'X-Idempotency-Key': String(envelope.eventId),
                    },
                    body: rawBody,
                    signal: AbortSignal.timeout(10_000),
                });
                if (res.ok) {
                    return;
                }
                console.warn(`[webhook] attempt ${attempt + 1} failed: HTTP ${res.status}`);
            }
            catch (err) {
                console.warn(`[webhook] attempt ${attempt + 1} error:`, err);
            }
            if (attempt < maxRetries - 1) {
                await sleep(WEBHOOK_BACKOFF_MS[Math.min(attempt, WEBHOOK_BACKOFF_MS.length - 1)]);
            }
        }
        console.error(`[webhook] dead-letter eventId=${envelope.eventId} queueJobId=${envelope.queueJobId}`);
    }
}
exports.WebhookDispatcher = WebhookDispatcher;
function buildTimings(job) {
    const finishedAt = job.finishedAt ?? job.canceledAt ?? new Date().toISOString();
    const startedAt = job.startedAt ?? job.enqueuedAt;
    const durationMs = new Date(finishedAt).getTime() - new Date(startedAt).getTime();
    return {
        enqueuedAt: job.enqueuedAt,
        startedAt: job.startedAt,
        finishedAt: job.finishedAt ?? job.canceledAt,
        durationMs: Math.max(0, durationMs),
    };
}
function buildSummary(verdict, job) {
    if (verdict === 'PASS')
        return 'Mock analyzer: conteúdo aprovado.';
    if (verdict === 'INCONCLUSIVE')
        return 'Mock analyzer: resultado inconclusivo.';
    return `Mock analyzer: violação detectada em ${job.payload.media.externalMediaId ?? job.mediaAssetId}.`;
}
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
