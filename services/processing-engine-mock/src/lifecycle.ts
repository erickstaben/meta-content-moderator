import { HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { Config } from './config.js';
import { nextQueuedJobForTenant } from './queue-order.js';
import type { JobStore } from './store.js';
import type { EngineJob, Severity, Verdict } from './types.js';
import { WebhookDispatcher } from './webhook.js';

export class LifecycleScheduler {
  private readonly runningTimers = new Map<string, NodeJS.Timeout>();
  private s3Client: S3Client | null = null;
  private readonly webhook: WebhookDispatcher;

  constructor(
    private readonly config: Config,
    private readonly store: JobStore,
  ) {
    this.webhook = new WebhookDispatcher(config);
    if (config.s3) {
      this.s3Client = new S3Client({
        region: config.s3.region,
        endpoint: config.s3.endpoint,
        forcePathStyle: true,
        credentials: {
          accessKeyId: config.s3.accessKey,
          secretAccessKey: config.s3.secretKey,
        },
      });
    }
  }

  /** Enqueue only — dispatcher picks jobs per tenant when capacity allows. */
  schedule(_job: EngineJob): void {
    this.tryDispatch();
  }

  cancelTimers(engineJobId: string): void {
    const timer = this.runningTimers.get(engineJobId);
    if (timer) {
      clearTimeout(timer);
      this.runningTimers.delete(engineJobId);
    }
  }

  async forceOutcome(
    engineJobId: string,
    outcome: 'succeeded' | 'failed' | 'canceled',
    opts?: { verdict?: Verdict; severity?: Severity; failCode?: string },
  ): Promise<EngineJob | undefined> {
    this.cancelTimers(engineJobId);
    const job = this.store.getByEngineId(engineJobId);
    if (!job || job.status === 'SUCCEEDED' || job.status === 'FAILED' || job.status === 'CANCELED') {
      return job;
    }

    if (outcome === 'canceled') {
      const updated = await this.markCanceled(job);
      this.tryDispatch();
      return updated;
    }

    if (!job.startedAt) {
      job.status = 'RUNNING';
      job.startedAt = new Date().toISOString();
      job.attempts = 1;
    }

    let updated: EngineJob;
    if (outcome === 'failed') {
      updated = await this.markFailed(job, opts?.failCode ?? 'PROCESSING_ERROR', 'Forced failure (mock admin)');
    } else {
      const verdict = opts?.verdict ?? this.config.defaultVerdict;
      updated = await this.markSucceeded(job, verdict, opts?.severity ?? 'HIGH');
    }
    this.tryDispatch();
    return updated;
  }

  private tryDispatch(): void {
    const allJobs = this.store.listAll();
    const globalRunning = allJobs.filter((j) => j.status === 'RUNNING').length;
    let slots = this.config.capacitySlots - globalRunning;
    if (slots <= 0) return;

    const tenantIds = [...new Set(allJobs.filter((j) => j.status === 'QUEUED').map((j) => j.tenantId))];

    for (const tenantId of tenantIds) {
      if (slots <= 0) break;

      const tenantRunning = allJobs.filter((j) => j.tenantId === tenantId && j.status === 'RUNNING').length;
      if (tenantRunning >= this.config.tenantMaxConcurrentJobs) continue;

      const next = nextQueuedJobForTenant(allJobs, tenantId);
      if (!next || this.runningTimers.has(next.engineJobId)) continue;

      this.startJob(next);
      slots--;
    }
  }

  private startJob(job: EngineJob): void {
    job.status = 'RUNNING';
    job.startedAt = new Date().toISOString();
    job.attempts = 1;

    const delayMs = job.mock.delayMs ?? this.config.jobDelayMs;
    const timer = setTimeout(() => void this.transitionToTerminal(job.engineJobId), delayMs);
    this.runningTimers.set(job.engineJobId, timer);
  }

  private async transitionToTerminal(engineJobId: string): Promise<void> {
    this.runningTimers.delete(engineJobId);
    const job = this.store.getByEngineId(engineJobId);
    if (!job || job.status !== 'RUNNING') return;

    if (job.mock.failS3Check) {
      await this.markFailed(job, 'MEDIA_DOWNLOAD_FAILED', 'S3 check failed (mock override)');
      this.tryDispatch();
      return;
    }

    if (this.config.s3 && !job.mock.failS3Check) {
      const ok = await this.validateS3(job);
      if (!ok) {
        await this.markFailed(job, 'MEDIA_DOWNLOAD_FAILED', 'Não foi possível ler a mídia no S3.');
        this.tryDispatch();
        return;
      }
    }

    if (Math.random() < this.config.failRate) {
      await this.markFailed(job, 'PROCESSING_ERROR', 'Random mock failure');
      this.tryDispatch();
      return;
    }

    const verdict = job.mock.verdict ?? this.config.defaultVerdict;
    const severity = job.mock.severity ?? 'HIGH';
    await this.markSucceeded(job, verdict, severity);
    this.tryDispatch();
  }

  private async validateS3(job: EngineJob): Promise<boolean> {
    if (!this.s3Client || !this.config.s3) return true;

    const media = job.payload.media;
    const keys: string[] = [];
    if (media.storageKey) keys.push(media.storageKey);
    if (media.storageKeys) keys.push(...media.storageKeys);

    if (keys.length === 0) return true;

    for (const key of keys) {
      try {
        await this.s3Client.send(
          new HeadObjectCommand({ Bucket: media.bucket || this.config.s3.bucket, Key: key }),
        );
      } catch {
        return false;
      }
    }
    return true;
  }

  private async markSucceeded(job: EngineJob, verdict: Verdict, severity: Severity): Promise<EngineJob> {
    job.status = 'SUCCEEDED';
    job.finishedAt = new Date().toISOString();
    await this.webhook.sendSucceeded(job, verdict, severity);
    return job;
  }

  private async markFailed(job: EngineJob, code: string, message: string): Promise<EngineJob> {
    job.status = 'FAILED';
    job.finishedAt = new Date().toISOString();
    job.error = { code, message, retryable: false };
    await this.webhook.sendFailed(job, code, message, false);
    return job;
  }

  private async markCanceled(job: EngineJob): Promise<EngineJob> {
    job.status = 'CANCELED';
    job.canceledAt = new Date().toISOString();
    job.finishedAt = job.canceledAt;
    await this.webhook.sendCanceled(job);
    return job;
  }

  async cancelJob(job: EngineJob): Promise<EngineJob> {
    this.cancelTimers(job.engineJobId);
    if (job.status === 'QUEUED' || job.status === 'RUNNING') {
      const updated = await this.markCanceled(job);
      this.tryDispatch();
      return updated;
    }
    return job;
  }
}
