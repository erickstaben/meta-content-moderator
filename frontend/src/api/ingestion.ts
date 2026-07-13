import { api } from '@/lib/api';

export function fetchIngestionEvents() {
  return api.get('/api/ingestion/events').then((r) => r.data);
}

export function fetchIngestionStats() {
  return api.get('/api/ingestion/stats').then((r) => r.data);
}

export function fetchIngestionJobs() {
  return api.get('/api/ingestion/jobs').then((r) => r.data);
}

export function triggerSync(licensedProfileId?: string) {
  return api
    .post('/api/ingestion/sync', licensedProfileId ? { licensedProfileId } : {})
    .then((r) => r.data);
}

export function retryJob(jobId: string) {
  return api.post(`/api/ingestion/jobs/${jobId}/retry`).then((r) => r.data);
}
