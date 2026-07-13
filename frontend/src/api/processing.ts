import { api } from '@/lib/api';

export type ProcessingJobsQuery = {
  status?: string;
  priorityMin?: number;
  queueJobId?: string;
  limit?: number;
};

export function fetchProcessingStats() {
  return api.get('/api/processing/stats').then((r) => r.data);
}

export function fetchProcessingJobs(params: ProcessingJobsQuery = {}) {
  return api.get('/api/processing/jobs', { params }).then((r) => r.data);
}

export function fetchProcessingJob(engineJobId: string) {
  return api.get(`/api/processing/jobs/${engineJobId}`).then((r) => r.data);
}

export function updateProcessingJob(
  engineJobId: string,
  patch: { priority?: number; deadline?: string | null },
) {
  return api.patch(`/api/processing/jobs/${engineJobId}`, patch).then((r) => r.data);
}

export function cancelProcessingJob(engineJobId: string) {
  return api.post(`/api/processing/jobs/${engineJobId}/cancel`).then((r) => r.data);
}
