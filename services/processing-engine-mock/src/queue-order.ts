import type { EngineJob } from './types.js';

/** Contract 6.5: priority DESC → deadline ASC NULLS LAST → enqueuedAt ASC */
export function compareQueueOrder(a: EngineJob, b: EngineJob): number {
  if (b.priority !== a.priority) return b.priority - a.priority;

  const aDeadline = a.deadline ? new Date(a.deadline).getTime() : Number.POSITIVE_INFINITY;
  const bDeadline = b.deadline ? new Date(b.deadline).getTime() : Number.POSITIVE_INFINITY;
  if (aDeadline !== bDeadline) return aDeadline - bDeadline;

  return new Date(a.enqueuedAt).getTime() - new Date(b.enqueuedAt).getTime();
}

export function sortTenantQueue(jobs: EngineJob[]): EngineJob[] {
  return [...jobs].sort(compareQueueOrder);
}

export function computeQueuePosition(job: EngineJob, allJobs: EngineJob[]): number | null {
  if (job.status !== 'QUEUED') return null;

  const tenantQueued = sortTenantQueue(
    allJobs.filter((j) => j.tenantId === job.tenantId && j.status === 'QUEUED'),
  );
  const index = tenantQueued.findIndex((j) => j.engineJobId === job.engineJobId);
  return index >= 0 ? index + 1 : null;
}

export function nextQueuedJobForTenant(allJobs: EngineJob[], tenantId: string): EngineJob | undefined {
  return sortTenantQueue(
    allJobs.filter((j) => j.tenantId === tenantId && j.status === 'QUEUED'),
  )[0];
}
