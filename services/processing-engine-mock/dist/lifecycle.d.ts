import type { Config } from './config.js';
import type { JobStore } from './store.js';
import type { EngineJob, Severity, Verdict } from './types.js';
export declare class LifecycleScheduler {
    private readonly config;
    private readonly store;
    private readonly runningTimers;
    private s3Client;
    private readonly webhook;
    constructor(config: Config, store: JobStore);
    /** Enqueue only — dispatcher picks jobs per tenant when capacity allows. */
    schedule(_job: EngineJob): void;
    cancelTimers(engineJobId: string): void;
    forceOutcome(engineJobId: string, outcome: 'succeeded' | 'failed' | 'canceled', opts?: {
        verdict?: Verdict;
        severity?: Severity;
        failCode?: string;
    }): Promise<EngineJob | undefined>;
    private tryDispatch;
    private startJob;
    private transitionToTerminal;
    private validateS3;
    private markSucceeded;
    private markFailed;
    private markCanceled;
    cancelJob(job: EngineJob): Promise<EngineJob>;
}
