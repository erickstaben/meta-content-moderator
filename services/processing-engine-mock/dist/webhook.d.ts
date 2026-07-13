import type { Config } from './config.js';
import type { EngineJob, Severity, Verdict } from './types.js';
export declare function signWebhook(secret: string, timestamp: string, rawBody: string): string;
export declare class WebhookDispatcher {
    private readonly config;
    constructor(config: Config);
    sendSucceeded(job: EngineJob, verdict: Verdict, severity: Severity | null): Promise<void>;
    sendFailed(job: EngineJob, code: string, message: string, retryable: boolean): Promise<void>;
    sendCanceled(job: EngineJob): Promise<void>;
    private deliver;
}
