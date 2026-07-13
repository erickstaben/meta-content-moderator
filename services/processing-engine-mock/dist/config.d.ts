export type Config = {
    port: number;
    apiKey: string;
    callbackUrl: string;
    callbackToken: string;
    webhookSecret: string;
    jobDelayMs: number;
    defaultVerdict: 'PASS' | 'FAIL' | 'INCONCLUSIVE';
    failRate: number;
    seed: boolean;
    webhookMaxRetries: number;
    capacitySlots: number;
    tenantMaxConcurrentJobs: number;
    s3?: {
        endpoint: string;
        bucket: string;
        accessKey: string;
        secretKey: string;
        region: string;
    };
};
export declare function loadConfig(): Config;
