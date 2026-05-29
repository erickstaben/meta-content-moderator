export const INGESTION_JOB_NAMES = {
  PROCESS_EVENT: 'process-event',
  SYNC_CONNECTION: 'sync-connection',
  SYNC_ALL: 'sync-all',
} as const;

export type ProcessIngestionEventJob = {
  name: typeof INGESTION_JOB_NAMES.PROCESS_EVENT;
  ingestionEventId: string;
};

export type SyncConnectionJob = {
  name: typeof INGESTION_JOB_NAMES.SYNC_CONNECTION;
  socialConnectionId: string;
};

export type SyncAllJob = {
  name: typeof INGESTION_JOB_NAMES.SYNC_ALL;
};

export type IngestionJobData =
  | ProcessIngestionEventJob
  | SyncConnectionJob
  | SyncAllJob;
