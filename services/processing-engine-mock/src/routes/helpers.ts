import type { FastifyInstance } from 'fastify';
import type { EngineJob } from '../types.js';
import { compareQueueOrder, computeQueuePosition } from '../queue-order.js';

export function toJobResponse(job: EngineJob, allJobs: EngineJob[]) {
  return {
    engineJobId: job.engineJobId,
    queueJobId: job.queueJobId,
    tenantId: job.tenantId,
    status: job.status,
    priority: job.priority,
    deadline: job.deadline,
    enqueuedAt: job.enqueuedAt,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    canceledAt: job.canceledAt,
    attempts: job.attempts,
    queuePosition: computeQueuePosition(job, allJobs),
    error: job.error,
  };
}

export function encodeCursor(offset: number): string {
  return Buffer.from(JSON.stringify({ offset })).toString('base64url');
}

export function decodeCursor(cursor: string): number {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { offset?: number };
    return typeof parsed.offset === 'number' ? parsed.offset : 0;
  } catch {
    return 0;
  }
}

export function filterJobs(jobs: EngineJob[], query: Record<string, string | undefined>): EngineJob[] {
  let result = [...jobs];

  if (query.tenantId) {
    result = result.filter((j) => j.tenantId === query.tenantId);
  }
  if (query.queueJobId) {
    result = result.filter((j) => j.queueJobId === query.queueJobId);
  }
  if (query.status) {
    const statuses = new Set(query.status.split(',').map((s) => s.trim()));
    result = result.filter((j) => statuses.has(j.status));
  }
  if (query.priorityMin) {
    const min = Number(query.priorityMin);
    if (Number.isFinite(min)) result = result.filter((j) => j.priority >= min);
  }
  if (query.priorityMax) {
    const max = Number(query.priorityMax);
    if (Number.isFinite(max)) result = result.filter((j) => j.priority <= max);
  }
  if (query.enqueuedAfter) {
    const after = new Date(query.enqueuedAfter).getTime();
    result = result.filter((j) => new Date(j.enqueuedAt).getTime() >= after);
  }
  if (query.enqueuedBefore) {
    const before = new Date(query.enqueuedBefore).getTime();
    result = result.filter((j) => new Date(j.enqueuedAt).getTime() <= before);
  }

  return result.sort(compareQueueOrder);
}

export function registerHealthRoutes(app: FastifyInstance): void {
  app.get('/v1/health', async () => ({
    status: 'ok',
    version: 'mock-1.0.0',
    time: new Date().toISOString(),
  }));
}
