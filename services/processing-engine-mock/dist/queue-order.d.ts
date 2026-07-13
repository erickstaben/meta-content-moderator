import type { EngineJob } from './types.js';
/** Contract 6.5: priority DESC → deadline ASC NULLS LAST → enqueuedAt ASC */
export declare function compareQueueOrder(a: EngineJob, b: EngineJob): number;
export declare function sortTenantQueue(jobs: EngineJob[]): EngineJob[];
export declare function computeQueuePosition(job: EngineJob, allJobs: EngineJob[]): number | null;
export declare function nextQueuedJobForTenant(allJobs: EngineJob[], tenantId: string): EngineJob | undefined;
