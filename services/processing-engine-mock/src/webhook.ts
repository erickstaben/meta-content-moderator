import { createHmac, randomUUID } from 'node:crypto';
import type { Config } from './config.js';
import type { EngineJob, Severity, Verdict } from './types.js';

const WEBHOOK_BACKOFF_MS = [5_000, 30_000, 120_000, 600_000, 1_800_000];

export function signWebhook(secret: string, timestamp: string, rawBody: string): string {
  const hmac = createHmac('sha256', secret);
  hmac.update(`${timestamp}.${rawBody}`);
  return `sha256=${hmac.digest('hex')}`;
}

export class WebhookDispatcher {
  constructor(private readonly config: Config) {}

  async sendSucceeded(job: EngineJob, verdict: Verdict, severity: Severity | null): Promise<void> {
    if (job.mock.skipWebhook) return;

    const eventId = randomUUID();
    const envelope = {
      eventId,
      event: 'job.succeeded' as const,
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

  async sendFailed(job: EngineJob, code: string, message: string, retryable: boolean): Promise<void> {
    if (job.mock.skipWebhook) return;

    const eventId = randomUUID();
    const envelope = {
      eventId,
      event: 'job.failed' as const,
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

  async sendCanceled(job: EngineJob): Promise<void> {
    if (job.mock.skipWebhook) return;

    const eventId = randomUUID();
    const envelope = {
      eventId,
      event: 'job.canceled' as const,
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

  private async deliver(callbackUrl: string, envelope: Record<string, unknown>): Promise<void> {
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
      } catch (err) {
        console.warn(`[webhook] attempt ${attempt + 1} error:`, err);
      }

      if (attempt < maxRetries - 1) {
        await sleep(WEBHOOK_BACKOFF_MS[Math.min(attempt, WEBHOOK_BACKOFF_MS.length - 1)]);
      }
    }

    console.error(`[webhook] dead-letter eventId=${envelope.eventId} queueJobId=${envelope.queueJobId}`);
  }
}

function buildTimings(job: EngineJob) {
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

function buildSummary(verdict: Verdict, job: EngineJob): string {
  if (verdict === 'PASS') return 'Mock analyzer: conteúdo aprovado.';
  if (verdict === 'INCONCLUSIVE') return 'Mock analyzer: resultado inconclusivo.';
  return `Mock analyzer: violação detectada em ${job.payload.media.externalMediaId ?? job.mediaAssetId}.`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
