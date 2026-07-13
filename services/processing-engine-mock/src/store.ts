import { randomUUID } from 'node:crypto';
import type { Config } from './config.js';
import type { EngineJob, JobStatus, SubmitJobBody } from './types.js';

export class JobStore {
  private readonly byEngineId = new Map<string, EngineJob>();
  private readonly byQueueId = new Map<string, string>();

  constructor(private readonly config: Config) {}

  getByEngineId(engineJobId: string): EngineJob | undefined {
    return this.byEngineId.get(engineJobId);
  }

  getByQueueId(queueJobId: string): EngineJob | undefined {
    const engineJobId = this.byQueueId.get(queueJobId);
    return engineJobId ? this.byEngineId.get(engineJobId) : undefined;
  }

  listAll(): EngineJob[] {
    return [...this.byEngineId.values()];
  }

  create(body: SubmitJobBody, callbackUrl: string): EngineJob {
    const existing = this.getByQueueId(body.queueJobId);
    if (existing) {
      return existing;
    }

    const engineJobId = `eng_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const mock = (body.metadata?.mock as EngineJob['mock']) ?? {};
    const priority = clampPriority(body.priority ?? 50);
    const now = new Date().toISOString();

    const job: EngineJob = {
      engineJobId,
      queueJobId: body.queueJobId,
      tenantId: body.tenantId,
      licensedProfileId: body.licensedProfileId ?? null,
      mediaAssetId: body.mediaAssetId,
      status: 'QUEUED',
      priority,
      deadline: body.deadline ?? null,
      enqueuedAt: now,
      startedAt: null,
      finishedAt: null,
      canceledAt: null,
      attempts: 0,
      error: null,
      payload: body,
      callbackUrl,
      mock,
    };

    this.byEngineId.set(engineJobId, job);
    this.byQueueId.set(body.queueJobId, engineJobId);
    return job;
  }

  update(engineJobId: string, patch: Partial<EngineJob>): EngineJob | undefined {
    const job = this.byEngineId.get(engineJobId);
    if (!job) return undefined;
    Object.assign(job, patch);
    return job;
  }

  countByStatus(status: JobStatus): number {
    return [...this.byEngineId.values()].filter((j) => j.status === status).length;
  }

  seedDemoJobs(): void {
    const now = Date.now();
    const demos: Array<
      SubmitJobBody & { status: JobStatus; engineJobId: string; startedAt?: string; finishedAt?: string; error?: EngineJob['error'] }
    > = [
      {
        engineJobId: 'eng_001',
        queueJobId: '3b1a0001-0000-4000-8000-000000000001',
        tenantId: '00000000-0000-4000-8000-000000000001',
        licensedProfileId: '00000000-0000-4000-8000-000000000101',
        mediaAssetId: '00000000-0000-4000-8000-000000000201',
        priority: 50,
        status: 'QUEUED',
        media: {
          externalMediaId: '178956001',
          mediaType: 'VIDEO',
          bucket: 'meta-media',
          storageKey: 'demo/178956001.mp4',
        },
      },
      {
        engineJobId: 'eng_002',
        queueJobId: '3b1a0002-0000-4000-8000-000000000002',
        tenantId: '00000000-0000-4000-8000-000000000001',
        licensedProfileId: '00000000-0000-4000-8000-000000000102',
        mediaAssetId: '00000000-0000-4000-8000-000000000202',
        priority: 70,
        status: 'RUNNING',
        media: {
          externalMediaId: '178956002',
          mediaType: 'IMAGE',
          bucket: 'meta-media',
          storageKey: 'demo/178956002.jpg',
        },
      },
      {
        engineJobId: 'eng_003',
        queueJobId: '3b1a0003-0000-4000-8000-000000000003',
        tenantId: '00000000-0000-4000-8000-000000000001',
        licensedProfileId: '00000000-0000-4000-8000-000000000101',
        mediaAssetId: '00000000-0000-4000-8000-000000000203',
        priority: 50,
        status: 'FAILED',
        media: {
          externalMediaId: '178956003',
          mediaType: 'CAROUSEL',
          bucket: 'meta-media',
          storageKeys: ['demo/01.jpg', 'demo/02.jpg'],
        },
      },
      {
        engineJobId: 'eng_004',
        queueJobId: '3b1a0004-0000-4000-8000-000000000004',
        tenantId: '00000000-0000-4000-8000-000000000001',
        licensedProfileId: '00000000-0000-4000-8000-000000000103',
        mediaAssetId: '00000000-0000-4000-8000-000000000204',
        priority: 40,
        status: 'SUCCEEDED',
        media: {
          externalMediaId: '178956004',
          mediaType: 'VIDEO',
          bucket: 'meta-media',
          storageKey: 'demo/178956004.mp4',
        },
      },
    ];

    for (const demo of demos) {
      const enqueuedAt = new Date(now - 3600_000).toISOString();
      const job: EngineJob = {
        engineJobId: demo.engineJobId,
        queueJobId: demo.queueJobId,
        tenantId: demo.tenantId,
        licensedProfileId: demo.licensedProfileId ?? null,
        mediaAssetId: demo.mediaAssetId,
        status: demo.status,
        priority: demo.priority ?? 50,
        deadline: null,
        enqueuedAt,
        startedAt: demo.startedAt ?? null,
        finishedAt: demo.finishedAt ?? null,
        canceledAt: null,
        attempts: demo.status === 'QUEUED' ? 0 : 1,
        error: demo.error ?? null,
        payload: demo,
        callbackUrl: this.config.callbackUrl,
        mock: {},
      };

      if (demo.status === 'RUNNING' || demo.status === 'SUCCEEDED' || demo.status === 'FAILED') {
        job.startedAt = demo.startedAt ?? new Date(now - 300_000).toISOString();
        job.attempts = 1;
      }
      if (demo.status === 'SUCCEEDED') {
        job.finishedAt = demo.finishedAt ?? new Date(now - 60_000).toISOString();
      }
      if (demo.status === 'FAILED') {
        job.finishedAt = demo.finishedAt ?? new Date(now - 60_000).toISOString();
        job.error = demo.error ?? {
          code: 'MEDIA_DOWNLOAD_FAILED',
          message: 'Não foi possível ler a mídia no S3 (AccessDenied / NoSuchKey).',
          retryable: false,
        };
      }

      this.byEngineId.set(job.engineJobId, job);
      this.byQueueId.set(job.queueJobId, job.engineJobId);
    }
  }
}

function clampPriority(p: number): number {
  return Math.min(100, Math.max(1, Math.round(p)));
}
