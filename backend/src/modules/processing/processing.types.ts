export type EngineJobStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELED';

export type SubmitJobPayload = {
  queueJobId: string;
  tenantId: string;
  licensedProfileId: string;
  mediaAssetId: string;
  priority?: number;
  deadline?: string;
  media: {
    externalMediaId: string;
    mediaType: string;
    bucket: string;
    storageKey?: string;
    storageKeys?: string[];
    prefix?: string;
    mimeType?: string;
    caption?: string | null;
    permalink?: string | null;
    publishedAt: string;
  };
  analysis?: {
    model?: string;
    ruleSet?: {
      id: string;
      version: number;
      rules: Array<{ code: string; description: string; severity: string }>;
    };
  };
  callbackUrl?: string;
  metadata?: Record<string, unknown>;
};

export type EngineJobResponse = {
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
};

export type QueueStatsResponse = {
  global: { queued: number; running: number; capacitySlots: number };
  perTenant: Array<{ tenantId: string; queued: number; running: number }>;
  tenant?: { tenantId: string; queued: number; running: number };
  updatedAt: string;
};

export type ProcessingCallbackEnvelope = {
  eventId: string;
  event: 'job.succeeded' | 'job.failed' | 'job.canceled';
  occurredAt: string;
  engineJobId: string;
  queueJobId: string;
  tenantId: string;
  mediaAssetId: string;
  attempts: number;
  timings?: Record<string, unknown>;
  data: Record<string, unknown>;
};

export type ProcessingJobView = EngineJobResponse & {
  licensedProfileId: string;
  licensedProfileName: string;
  mediaAssetId: string;
  externalMediaId: string;
  platform: string;
  mediaType: string;
};
