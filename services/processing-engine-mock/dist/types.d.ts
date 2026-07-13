export type JobStatus = 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';
export type MediaType = 'VIDEO' | 'IMAGE' | 'CAROUSEL';
export type Verdict = 'PASS' | 'FAIL' | 'INCONCLUSIVE';
export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type MockOverrides = {
    delayMs?: number;
    verdict?: Verdict;
    severity?: Severity;
    failCode?: string;
    skipWebhook?: boolean;
    failS3Check?: boolean;
};
export type SubmitJobBody = {
    queueJobId: string;
    tenantId: string;
    licensedProfileId?: string;
    mediaAssetId: string;
    priority?: number;
    deadline?: string;
    media: {
        externalMediaId?: string;
        mediaType: MediaType;
        bucket: string;
        storageKey?: string;
        storageKeys?: string[];
        prefix?: string;
        mimeType?: string;
        sizeBytes?: number;
        durationMs?: number;
        caption?: string;
        permalink?: string;
        publishedAt?: string;
    };
    analysis?: {
        model?: string;
        ruleSet?: {
            id: string;
            version: number;
            rules: Array<{
                code: string;
                description: string;
                severity: Severity;
            }>;
        };
    };
    callbackUrl?: string;
    metadata?: Record<string, unknown> & {
        mock?: MockOverrides;
    };
};
export type EngineJob = {
    engineJobId: string;
    queueJobId: string;
    tenantId: string;
    licensedProfileId: string | null;
    mediaAssetId: string;
    status: JobStatus;
    priority: number;
    deadline: string | null;
    enqueuedAt: string;
    startedAt: string | null;
    finishedAt: string | null;
    canceledAt: string | null;
    attempts: number;
    error: {
        code: string;
        message: string;
        retryable: boolean;
    } | null;
    payload: SubmitJobBody;
    callbackUrl: string;
    mock: MockOverrides;
};
export type ApiError = {
    error: {
        code: string;
        message: string;
        details?: Record<string, unknown>;
        requestId?: string;
    };
};
