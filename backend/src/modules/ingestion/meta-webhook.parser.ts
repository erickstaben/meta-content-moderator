import { Prisma } from '@prisma/client';

export type MetaWebhookEntry = {
  externalUserId: string;
  externalEventId: string;
  externalMediaId: string;
  field: string;
  rawPayload: Prisma.InputJsonValue;
};

type MetaWebhookBody = {
  object?: string;
  entry?: Array<{
    id?: string;
    time?: number;
    changes?: Array<{
      field?: string;
      value?: Record<string, unknown>;
    }>;
  }>;
};

function extractMediaId(value: Record<string, unknown> | undefined): string | null {
  if (!value) return null;

  const media = value.media;
  if (media && typeof media === 'object' && 'id' in media) {
    return String((media as { id: unknown }).id);
  }

  if (value.media_id != null) return String(value.media_id);
  if (value.object_id != null) return String(value.object_id);
  if (value.id != null && value.verb !== 'comment') return String(value.id);

  return null;
}

export function parseMetaWebhookPayload(payload: unknown): MetaWebhookEntry[] {
  if (!payload || typeof payload !== 'object') {
    return [];
  }

  const body = payload as MetaWebhookBody;
  const results: MetaWebhookEntry[] = [];

  for (const entry of body.entry ?? []) {
    const externalUserId = String(entry.id ?? '');
    if (!externalUserId) continue;

    for (const change of entry.changes ?? []) {
      const field = change.field ?? 'unknown';
      const mediaId = extractMediaId(change.value);
      if (!mediaId) continue;

      const externalEventId = `${externalUserId}:${mediaId}:${field}:${entry.time ?? Date.now()}`;
      results.push({
        externalUserId,
        externalEventId,
        externalMediaId: mediaId,
        field,
        rawPayload: change as unknown as Prisma.InputJsonValue,
      });
    }
  }

  return results;
}
