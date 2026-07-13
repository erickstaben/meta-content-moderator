import { Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { QueueJobStatus } from '@prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ProcessingEngineClient } from './processing-engine.client';
import type { EngineJobStatus, ProcessingJobView, QueueStatsResponse } from './processing.types';

@Injectable()
export class ProcessingOpsService {
  private readonly logger = new Logger(ProcessingOpsService.name);

  constructor(
    private readonly engineClient: ProcessingEngineClient,
    private readonly prisma: PrismaService,
  ) {}

  async listJobs(
    tenantId: string,
    params: {
      status?: string[];
      priorityMin?: number;
      queueJobId?: string;
      limit?: number;
    },
  ): Promise<ProcessingJobView[]> {
    if (!this.engineClient.isConfigured()) {
      return this.listJobsFromDb(tenantId, params);
    }

    try {
      const engineJobs = await this.engineClient.listJobs({
        tenantId,
        status: params.status?.join(','),
        priorityMin: params.priorityMin,
        queueJobId: params.queueJobId,
        limit: params.limit ?? 50,
      });
      return this.enrichJobs(tenantId, engineJobs);
    } catch (err) {
      if (this.isEngineUnreachable(err)) {
        this.logger.warn('Processing engine unreachable — listing jobs from DB');
        return this.listJobsFromDb(tenantId, params);
      }
      throw err;
    }
  }

  async getJob(tenantId: string, engineJobId: string): Promise<ProcessingJobView> {
    if (this.engineClient.isConfigured()) {
      const engineJob = await this.engineClient.getJob(engineJobId);
      if (engineJob.tenantId !== tenantId) {
        throw new NotFoundException('Job not found');
      }
      const enriched = await this.enrichJobs(tenantId, [engineJob]);
      return enriched[0];
    }

    const dbJob = await this.prisma.queueJob.findFirst({
      where: { tenantId, engineJobId },
      include: this.jobIncludes(),
    });
    if (!dbJob) throw new NotFoundException('Job not found');
    return this.mapDbJob(dbJob);
  }

  async updateJob(
    tenantId: string,
    engineJobId: string,
    patch: { priority?: number; deadline?: string | null },
  ) {
    if (!this.engineClient.isConfigured()) {
      throw new ServiceUnavailableException('Processing engine not configured');
    }
    try {
      const body: { priority?: number; deadline?: string | null } = {};
      if (patch.priority != null) body.priority = patch.priority;
      if (patch.deadline !== undefined) body.deadline = patch.deadline;

      const job = await this.engineClient.updateJob(engineJobId, body);
      if (job.tenantId !== tenantId) throw new NotFoundException('Job not found');

      await this.prisma.queueJob.updateMany({
        where: { tenantId, engineJobId },
        data: {
          ...(patch.priority != null ? { priority: patch.priority } : {}),
          ...(patch.deadline !== undefined
            ? { deadline: patch.deadline ? new Date(patch.deadline) : null }
            : {}),
        },
      });
      const enriched = await this.enrichJobs(tenantId, [job]);
      return enriched[0];
    } catch (err) {
      if (this.isEngineUnreachable(err)) {
        throw new ServiceUnavailableException('Processing engine is not running (port 4000)');
      }
      throw err;
    }
  }

  async cancelJob(tenantId: string, engineJobId: string) {
    if (!this.engineClient.isConfigured()) {
      throw new ServiceUnavailableException('Processing engine not configured');
    }
    try {
      const job = await this.engineClient.cancelJob(engineJobId);
      if (job.tenantId !== tenantId) throw new NotFoundException('Job not found');
      const enriched = await this.enrichJobs(tenantId, [job]);
      return enriched[0];
    } catch (err) {
      if (this.isEngineUnreachable(err)) {
        throw new ServiceUnavailableException('Processing engine is not running (port 4000)');
      }
      throw err;
    }
  }

  async getStats(tenantId: string) {
    if (!this.engineClient.isConfigured()) {
      return this.getStatsFromDb(tenantId);
    }

    try {
      const raw = await this.engineClient.getStats(tenantId);
      return this.normalizeStats(tenantId, raw);
    } catch (err) {
      if (this.isEngineUnreachable(err)) {
        this.logger.warn('Processing engine unreachable — returning DB stats');
        return this.getStatsFromDb(tenantId);
      }
      throw err;
    }
  }

  private normalizeStats(tenantId: string, raw: QueueStatsResponse): QueueStatsResponse {
    const tenant =
      raw.tenant ??
      raw.perTenant.find((t) => t.tenantId === tenantId) ?? {
        tenantId,
        queued: 0,
        running: 0,
      };
    return { ...raw, tenant };
  }

  private getStatsFromDb(tenantId: string) {
    return this.prisma.queueJob
      .groupBy({
        by: ['status'],
        where: { tenantId },
        _count: true,
      })
      .then((groups) => {
        const count = (status: QueueJobStatus) =>
          groups.find((g) => g.status === status)?._count ?? 0;
        const queued =
          count(QueueJobStatus.READY_FOR_ANALYSIS) + count(QueueJobStatus.RECEIVED);
        const running = count(QueueJobStatus.ANALYZING) + count(QueueJobStatus.PREPARING);

        return {
          global: { queued, running, capacitySlots: 0 },
          perTenant: [{ tenantId, queued, running }],
          tenant: { tenantId, queued, running },
          updatedAt: new Date().toISOString(),
        };
      });
  }

  private isEngineUnreachable(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;
    const code = (err as { code?: string }).code;
    return code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'ETIMEDOUT';
  }

  private async enrichJobs(
    tenantId: string,
    engineJobs: Array<{
      engineJobId: string;
      queueJobId: string;
      tenantId: string;
      status: EngineJobStatus;
      priority: number;
      deadline: string | null;
      enqueuedAt: string;
      startedAt: string | null;
      finishedAt: string | null;
      canceledAt?: string | null;
      attempts: number;
      queuePosition: number | null;
      error: { code: string; message: string; retryable: boolean } | null;
    }>,
  ): Promise<ProcessingJobView[]> {
    const queueIds = engineJobs.map((j) => j.queueJobId);
    const dbJobs = await this.prisma.queueJob.findMany({
      where: { tenantId, id: { in: queueIds } },
      include: this.jobIncludes(),
    });
    const byQueueId = new Map(dbJobs.map((j) => [j.id, j]));

    return engineJobs.map((ej) => {
      const db = byQueueId.get(ej.queueJobId);
      return {
        ...ej,
        licensedProfileId: db?.licensedProfileId ?? '',
        licensedProfileName: db?.licensedProfile?.displayName ?? '—',
        mediaAssetId: db?.mediaAssetId ?? '',
        externalMediaId: db?.mediaAsset?.externalMediaId ?? '—',
        platform: this.resolvePlatform(db?.licensedProfile?.socialConnections),
        mediaType: db?.mediaAsset?.mediaType ?? 'VIDEO',
      };
    });
  }

  private async listJobsFromDb(
    tenantId: string,
    params: {
      status?: string[];
      priorityMin?: number;
      queueJobId?: string;
      limit?: number;
    },
  ): Promise<ProcessingJobView[]> {
    const dbStatusMap: Record<string, QueueJobStatus[]> = {
      QUEUED: [QueueJobStatus.READY_FOR_ANALYSIS],
      RUNNING: [QueueJobStatus.ANALYZING],
      SUCCEEDED: [QueueJobStatus.COMPLETED],
      FAILED: [QueueJobStatus.FAILED_FINAL, QueueJobStatus.FAILED_RETRYABLE],
      CANCELED: [QueueJobStatus.CANCELED],
    };

    let statuses: QueueJobStatus[] | undefined;
    if (params.status?.length) {
      statuses = params.status.flatMap((s) => dbStatusMap[s] ?? []);
    }

    const jobs = await this.prisma.queueJob.findMany({
      where: {
        tenantId,
        ...(statuses?.length ? { status: { in: statuses } } : {}),
        ...(params.priorityMin != null ? { priority: { gte: params.priorityMin } } : {}),
      },
      include: this.jobIncludes(),
      orderBy: { createdAt: 'desc' },
      take: params.limit ?? 50,
    });

    const filtered = params.queueJobId
      ? jobs.filter(
          (j) =>
            j.id.includes(params.queueJobId!) ||
            (j.engineJobId?.includes(params.queueJobId!) ?? false),
        )
      : jobs;

    const positionMap = this.buildQueuePositionMap(filtered);

    return filtered.map((j) => this.mapDbJob(j, positionMap.get(j.id) ?? null));
  }

  private buildQueuePositionMap(
    jobs: Array<{
      id: string;
      status: QueueJobStatus;
      priority: number | null;
      deadline: Date | null;
      createdAt: Date;
    }>,
  ): Map<string, number> {
    const queued = jobs
      .filter((j) => j.status === QueueJobStatus.READY_FOR_ANALYSIS)
      .sort((a, b) => {
        const pa = a.priority ?? 50;
        const pb = b.priority ?? 50;
        if (pb !== pa) return pb - pa;
        const da = a.deadline?.getTime() ?? Number.POSITIVE_INFINITY;
        const db = b.deadline?.getTime() ?? Number.POSITIVE_INFINITY;
        if (da !== db) return da - db;
        return a.createdAt.getTime() - b.createdAt.getTime();
      });

    return new Map(queued.map((j, index) => [j.id, index + 1]));
  }

  private mapDbJob(
    job: {
      id: string;
      tenantId: string;
      licensedProfileId: string;
      mediaAssetId: string | null;
      engineJobId: string | null;
      status: QueueJobStatus;
      priority: number | null;
      deadline: Date | null;
      dispatchedAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
      attempts: number;
      lastError: string | null;
      licensedProfile?: {
        displayName: string | null;
        socialConnections: Array<{ platform: string }>;
      } | null;
      mediaAsset?: { externalMediaId: string; mediaType: string | null } | null;
    },
    queuePosition: number | null = null,
  ): ProcessingJobView {
    const status = this.mapDbStatusToEngine(job.status);
    return {
      engineJobId: job.engineJobId ?? `local-${job.id}`,
      queueJobId: job.id,
      tenantId: job.tenantId,
      status,
      priority: job.priority ?? 50,
      deadline: job.deadline?.toISOString() ?? null,
      enqueuedAt: (job.dispatchedAt ?? job.createdAt).toISOString(),
      startedAt: job.dispatchedAt?.toISOString() ?? null,
      finishedAt:
        job.status === QueueJobStatus.COMPLETED || job.status === QueueJobStatus.CANCELED
          ? job.updatedAt.toISOString()
          : null,
      canceledAt: job.status === QueueJobStatus.CANCELED ? job.updatedAt.toISOString() : null,
      attempts: job.attempts,
      queuePosition: status === 'QUEUED' ? queuePosition : null,
      error: job.lastError
        ? { code: 'PROCESSING_ERROR', message: job.lastError, retryable: false }
        : null,
      licensedProfileId: job.licensedProfileId,
      licensedProfileName: job.licensedProfile?.displayName ?? '—',
      mediaAssetId: job.mediaAssetId ?? '',
      externalMediaId: job.mediaAsset?.externalMediaId ?? '—',
      platform: this.resolvePlatform(job.licensedProfile?.socialConnections),
      mediaType: job.mediaAsset?.mediaType ?? 'VIDEO',
    };
  }

  private mapDbStatusToEngine(status: QueueJobStatus): EngineJobStatus {
    switch (status) {
      case QueueJobStatus.READY_FOR_ANALYSIS:
        return 'QUEUED';
      case QueueJobStatus.ANALYZING:
        return 'RUNNING';
      case QueueJobStatus.COMPLETED:
        return 'SUCCEEDED';
      case QueueJobStatus.CANCELED:
        return 'CANCELED';
      case QueueJobStatus.FAILED_FINAL:
      case QueueJobStatus.FAILED_RETRYABLE:
        return 'FAILED';
      default:
        return 'QUEUED';
    }
  }

  private jobIncludes() {
    return {
      licensedProfile: {
        select: {
          displayName: true,
          socialConnections: { select: { platform: true }, take: 1 },
        },
      },
      mediaAsset: { select: { externalMediaId: true, mediaType: true } },
    };
  }

  private resolvePlatform(connections?: Array<{ platform: string }>): string {
    const platform = connections?.[0]?.platform ?? 'instagram';
    return platform.toUpperCase();
  }
}
