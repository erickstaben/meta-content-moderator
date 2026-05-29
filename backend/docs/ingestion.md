# Ingestão Meta (webhook + sync)

## Endpoints

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/webhooks/meta/instagram` | verify token | Challenge Meta webhook |
| POST | `/webhooks/meta/instagram` | — | Recebe eventos Meta |
| GET | `/api/ingestion/events` | JWT tenant admin | Lista eventos recentes |
| POST | `/api/ingestion/sync` | JWT tenant admin | Sync manual de todas conexões ACTIVE |

## Pipeline

1. **Evento** (`IngestionEvent`) — idempotência por `tenantId:platform:externalEventId`
2. **Fila `ingestion`** — normaliza, upsert `MediaAsset`, cria `QueueJob`
3. **Fila `media-preparation`** — placeholder (próxima fase: download + MinIO + `analysis-dispatch`)

## Sync periódico

Com `INGESTION_SYNC_ENABLED=true` (default), job BullMQ repete a cada **15 min** para todas as `SocialConnection` ACTIVE.

## Env

- `META_WEBHOOK_VERIFY_TOKEN` — token do painel Meta (opcional em dev)
- `INGESTION_SYNC_ENABLED` — `true` | `false`
