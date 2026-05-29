export const QUEUE_NAMES = {
  INGESTION: 'ingestion',
  MEDIA_PREPARATION: 'media-preparation',
  ANALYSIS_DISPATCH: 'analysis-dispatch',
  WEBHOOK_DELIVERY: 'webhook-delivery',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
