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

export function loadConfig(): Config {
  const failRate = Number(process.env.MOCK_FAIL_RATE ?? '0');
  const verdict = (process.env.MOCK_DEFAULT_VERDICT ?? 'PASS').toUpperCase();

  const config: Config = {
    port: Number(process.env.PORT ?? '4000'),
    apiKey: process.env.PROCESSING_ENGINE_API_KEY ?? 'dev-engine-key',
    callbackUrl:
      process.env.MODERATOR_CALLBACK_URL ??
      'http://localhost:3000/api/v1/processing/callbacks',
    callbackToken: process.env.MODERATOR_CALLBACK_TOKEN ?? 'dev-callback-token',
    webhookSecret: process.env.WEBHOOK_SIGNING_SECRET ?? 'dev-webhook-secret',
    jobDelayMs: Number(process.env.MOCK_JOB_DELAY_MS ?? '3000'),
    defaultVerdict:
      verdict === 'FAIL' || verdict === 'INCONCLUSIVE' ? verdict : 'PASS',
    failRate: Number.isFinite(failRate) ? Math.min(1, Math.max(0, failRate)) : 0,
    seed: process.env.MOCK_SEED === 'true',
    webhookMaxRetries: Number(process.env.MOCK_WEBHOOK_MAX_RETRIES ?? '5'),
    capacitySlots: Number(process.env.MOCK_CAPACITY_SLOTS ?? '8'),
    tenantMaxConcurrentJobs: Number(process.env.TENANT_MAX_CONCURRENT_JOBS ?? '2'),
  };

  if (process.env.MOCK_S3_ENDPOINT) {
    config.s3 = {
      endpoint: process.env.MOCK_S3_ENDPOINT,
      bucket: process.env.MOCK_S3_BUCKET ?? 'meta-media',
      accessKey: process.env.MOCK_S3_ACCESS_KEY ?? 'minioadmin',
      secretKey: process.env.MOCK_S3_SECRET_KEY ?? 'minioadmin',
      region: process.env.MOCK_S3_REGION ?? 'us-east-1',
    };
  }

  return config;
}
