import axios from 'axios';
import type { JobStatus } from '@/components/domain/JobStatusBadge';
import type { Platform } from '@/components/domain/PlatformBadge';

export type MediaType = 'VIDEO' | 'IMAGE' | 'CAROUSEL';

export type ProcessingJob = {
  engineJobId: string;
  queueJobId: string;
  tenantId: string;
  licensedProfileId: string;
  licensedProfileName: string;
  mediaAssetId: string;
  externalMediaId: string;
  platform: Platform;
  mediaType: MediaType;
  status: JobStatus;
  priority: number;
  deadline: string | null;
  enqueuedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  attempts: number;
  queuePosition: number | null;
  error: { code: string; message: string; retryable: boolean } | null;
};

export type QueueStats = {
  global: { queued: number; running: number; capacitySlots: number };
  perTenant: Array<{ tenantId: string; queued: number; running: number }>;
  updatedAt: string;
};

export type ListJobsParams = {
  status?: JobStatus[];
  priorityMin?: number;
  queueJobId?: string;
  limit?: number;
};

const BASE_URL = import.meta.env.VITE_PROCESSING_ENGINE_BASE_URL;
const API_KEY = import.meta.env.VITE_PROCESSING_ENGINE_API_KEY;

function useRealApi() {
  return Boolean(BASE_URL);
}

function engineClient() {
  return axios.create({
    baseURL: BASE_URL,
    headers: {
      Authorization: `Bearer ${API_KEY ?? ''}`,
      'Content-Type': 'application/json',
    },
    timeout: 10_000,
  });
}

// --- In-memory mock (when Engine URL is not configured) ---

const now = Date.now();
const mockJobs: ProcessingJob[] = [
  {
    engineJobId: 'eng_001',
    queueJobId: '3b1a0001-0000-4000-8000-000000000001',
    tenantId: 'tenant-default',
    licensedProfileId: 'prof-1',
    licensedProfileName: 'Ana Consultora',
    mediaAssetId: 'media-1',
    externalMediaId: '178956001',
    platform: 'INSTAGRAM',
    mediaType: 'VIDEO',
    status: 'QUEUED',
    priority: 50,
    deadline: null,
    enqueuedAt: new Date(now - 3600_000).toISOString(),
    startedAt: null,
    finishedAt: null,
    attempts: 0,
    queuePosition: 3,
    error: null,
  },
  {
    engineJobId: 'eng_002',
    queueJobId: '3b1a0002-0000-4000-8000-000000000002',
    tenantId: 'tenant-default',
    licensedProfileId: 'prof-2',
    licensedProfileName: 'Bruno Influencer',
    mediaAssetId: 'media-2',
    externalMediaId: '178956002',
    platform: 'INSTAGRAM',
    mediaType: 'IMAGE',
    status: 'RUNNING',
    priority: 70,
    deadline: new Date(now + 7200_000).toISOString(),
    enqueuedAt: new Date(now - 1800_000).toISOString(),
    startedAt: new Date(now - 300_000).toISOString(),
    finishedAt: null,
    attempts: 1,
    queuePosition: null,
    error: null,
  },
  {
    engineJobId: 'eng_003',
    queueJobId: '3b1a0003-0000-4000-8000-000000000003',
    tenantId: 'tenant-default',
    licensedProfileId: 'prof-1',
    licensedProfileName: 'Ana Consultora',
    mediaAssetId: 'media-3',
    externalMediaId: '178956003',
    platform: 'INSTAGRAM',
    mediaType: 'CAROUSEL',
    status: 'FAILED',
    priority: 50,
    deadline: null,
    enqueuedAt: new Date(now - 86_400_000).toISOString(),
    startedAt: new Date(now - 86_000_000).toISOString(),
    finishedAt: new Date(now - 85_900_000).toISOString(),
    attempts: 3,
    queuePosition: null,
    error: {
      code: 'MEDIA_DOWNLOAD_FAILED',
      message: 'URL pré-assinada expirada (403).',
      retryable: false,
    },
  },
  {
    engineJobId: 'eng_004',
    queueJobId: '3b1a0004-0000-4000-8000-000000000004',
    tenantId: 'tenant-default',
    licensedProfileId: 'prof-3',
    licensedProfileName: 'Carla Parceira',
    mediaAssetId: 'media-4',
    externalMediaId: '178956004',
    platform: 'INSTAGRAM',
    mediaType: 'VIDEO',
    status: 'SUCCEEDED',
    priority: 40,
    deadline: null,
    enqueuedAt: new Date(now - 172_800_000).toISOString(),
    startedAt: new Date(now - 172_500_000).toISOString(),
    finishedAt: new Date(now - 172_200_000).toISOString(),
    attempts: 1,
    queuePosition: null,
    error: null,
  },
];

function mockStats(): QueueStats {
  const queued = mockJobs.filter((j) => j.status === 'QUEUED').length;
  const running = mockJobs.filter((j) => j.status === 'RUNNING').length;
  return {
    global: { queued, running, capacitySlots: 8 },
    perTenant: [{ tenantId: 'tenant-default', queued, running }],
    updatedAt: new Date().toISOString(),
  };
}

function filterMockJobs(params: ListJobsParams): ProcessingJob[] {
  let result = [...mockJobs];
  if (params.status?.length) {
    result = result.filter((j) => params.status!.includes(j.status));
  }
  if (params.priorityMin != null) {
    result = result.filter((j) => j.priority >= params.priorityMin!);
  }
  if (params.queueJobId) {
    const q = params.queueJobId.toLowerCase();
    result = result.filter(
      (j) => j.queueJobId.toLowerCase().includes(q) || j.engineJobId.toLowerCase().includes(q),
    );
  }
  return result.sort((a, b) => new Date(b.enqueuedAt).getTime() - new Date(a.enqueuedAt).getTime());
}

export async function listJobs(params: ListJobsParams = {}): Promise<ProcessingJob[]> {
  if (useRealApi()) {
    const client = engineClient();
    const { data } = await client.get<{ data: ProcessingJob[] }>('/v1/jobs', {
      params: {
        status: params.status?.join(','),
        priorityMin: params.priorityMin,
        queueJobId: params.queueJobId,
        limit: params.limit ?? 50,
      },
    });
    return data.data;
  }
  await new Promise((r) => setTimeout(r, 200));
  return filterMockJobs(params).slice(0, params.limit ?? 50);
}

export async function getJob(engineJobId: string): Promise<ProcessingJob> {
  if (useRealApi()) {
    const { data } = await engineClient().get<ProcessingJob>(`/v1/jobs/${engineJobId}`);
    return data;
  }
  const job = mockJobs.find((j) => j.engineJobId === engineJobId);
  if (!job) throw new Error('JOB_NOT_FOUND');
  return { ...job };
}

export async function getQueueStats(): Promise<QueueStats> {
  if (useRealApi()) {
    const { data } = await engineClient().get<QueueStats>('/v1/queue/stats');
    return data;
  }
  await new Promise((r) => setTimeout(r, 150));
  return mockStats();
}

export async function updateJobPriority(
  engineJobId: string,
  priority: number,
): Promise<ProcessingJob> {
  if (useRealApi()) {
    const { data } = await engineClient().patch<ProcessingJob>(`/v1/jobs/${engineJobId}`, {
      priority,
    });
    return data;
  }
  const job = mockJobs.find((j) => j.engineJobId === engineJobId);
  if (!job) throw new Error('JOB_NOT_FOUND');
  if (job.status !== 'QUEUED') throw new Error('JOB_NOT_MUTABLE');
  job.priority = priority;
  return { ...job };
}

export async function cancelJob(engineJobId: string): Promise<ProcessingJob> {
  if (useRealApi()) {
    const { data } = await engineClient().post<ProcessingJob>(`/v1/jobs/${engineJobId}/cancel`);
    return data;
  }
  const job = mockJobs.find((j) => j.engineJobId === engineJobId);
  if (!job) throw new Error('JOB_NOT_FOUND');
  if (['SUCCEEDED', 'FAILED', 'CANCELED'].includes(job.status)) {
    throw new Error('JOB_NOT_MUTABLE');
  }
  job.status = 'CANCELED';
  job.finishedAt = new Date().toISOString();
  return { ...job };
}
