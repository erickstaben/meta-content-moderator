"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LifecycleScheduler = void 0;
const client_s3_1 = require("@aws-sdk/client-s3");
const queue_order_js_1 = require("./queue-order.js");
const webhook_js_1 = require("./webhook.js");
class LifecycleScheduler {
    config;
    store;
    runningTimers = new Map();
    s3Client = null;
    webhook;
    constructor(config, store) {
        this.config = config;
        this.store = store;
        this.webhook = new webhook_js_1.WebhookDispatcher(config);
        if (config.s3) {
            this.s3Client = new client_s3_1.S3Client({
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
    schedule(_job) {
        this.tryDispatch();
    }
    cancelTimers(engineJobId) {
        const timer = this.runningTimers.get(engineJobId);
        if (timer) {
            clearTimeout(timer);
            this.runningTimers.delete(engineJobId);
        }
    }
    async forceOutcome(engineJobId, outcome, opts) {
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
        let updated;
        if (outcome === 'failed') {
            updated = await this.markFailed(job, opts?.failCode ?? 'PROCESSING_ERROR', 'Forced failure (mock admin)');
        }
        else {
            const verdict = opts?.verdict ?? this.config.defaultVerdict;
            updated = await this.markSucceeded(job, verdict, opts?.severity ?? 'HIGH');
        }
        this.tryDispatch();
        return updated;
    }
    tryDispatch() {
        const allJobs = this.store.listAll();
        const globalRunning = allJobs.filter((j) => j.status === 'RUNNING').length;
        let slots = this.config.capacitySlots - globalRunning;
        if (slots <= 0)
            return;
        const tenantIds = [...new Set(allJobs.filter((j) => j.status === 'QUEUED').map((j) => j.tenantId))];
        for (const tenantId of tenantIds) {
            if (slots <= 0)
                break;
            const tenantRunning = allJobs.filter((j) => j.tenantId === tenantId && j.status === 'RUNNING').length;
            if (tenantRunning >= this.config.tenantMaxConcurrentJobs)
                continue;
            const next = (0, queue_order_js_1.nextQueuedJobForTenant)(allJobs, tenantId);
            if (!next || this.runningTimers.has(next.engineJobId))
                continue;
            this.startJob(next);
            slots--;
        }
    }
    startJob(job) {
        job.status = 'RUNNING';
        job.startedAt = new Date().toISOString();
        job.attempts = 1;
        const delayMs = job.mock.delayMs ?? this.config.jobDelayMs;
        const timer = setTimeout(() => void this.transitionToTerminal(job.engineJobId), delayMs);
        this.runningTimers.set(job.engineJobId, timer);
    }
    async transitionToTerminal(engineJobId) {
        this.runningTimers.delete(engineJobId);
        const job = this.store.getByEngineId(engineJobId);
        if (!job || job.status !== 'RUNNING')
            return;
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
    async validateS3(job) {
        if (!this.s3Client || !this.config.s3)
            return true;
        const media = job.payload.media;
        const keys = [];
        if (media.storageKey)
            keys.push(media.storageKey);
        if (media.storageKeys)
            keys.push(...media.storageKeys);
        if (keys.length === 0)
            return true;
        for (const key of keys) {
            try {
                await this.s3Client.send(new client_s3_1.HeadObjectCommand({ Bucket: media.bucket || this.config.s3.bucket, Key: key }));
            }
            catch {
                return false;
            }
        }
        return true;
    }
    async markSucceeded(job, verdict, severity) {
        job.status = 'SUCCEEDED';
        job.finishedAt = new Date().toISOString();
        await this.webhook.sendSucceeded(job, verdict, severity);
        return job;
    }
    async markFailed(job, code, message) {
        job.status = 'FAILED';
        job.finishedAt = new Date().toISOString();
        job.error = { code, message, retryable: false };
        await this.webhook.sendFailed(job, code, message, false);
        return job;
    }
    async markCanceled(job) {
        job.status = 'CANCELED';
        job.canceledAt = new Date().toISOString();
        job.finishedAt = job.canceledAt;
        await this.webhook.sendCanceled(job);
        return job;
    }
    async cancelJob(job) {
        this.cancelTimers(job.engineJobId);
        if (job.status === 'QUEUED' || job.status === 'RUNNING') {
            const updated = await this.markCanceled(job);
            this.tryDispatch();
            return updated;
        }
        return job;
    }
}
exports.LifecycleScheduler = LifecycleScheduler;
