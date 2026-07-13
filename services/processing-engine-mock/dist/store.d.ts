import type { Config } from './config.js';
import type { EngineJob, JobStatus, SubmitJobBody } from './types.js';
export declare class JobStore {
    private readonly config;
    private readonly byEngineId;
    private readonly byQueueId;
    constructor(config: Config);
    getByEngineId(engineJobId: string): EngineJob | undefined;
    getByQueueId(queueJobId: string): EngineJob | undefined;
    listAll(): EngineJob[];
    create(body: SubmitJobBody, callbackUrl: string): EngineJob;
    update(engineJobId: string, patch: Partial<EngineJob>): EngineJob | undefined;
    countByStatus(status: JobStatus): number;
    seedDemoJobs(): void;
}
