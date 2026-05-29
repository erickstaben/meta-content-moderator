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
3. **Fila `media-preparation`** — download da URL Instagram → upload MinIO (`storageKey`) → publica em `analysis-dispatch`
4. **Fila `analysis-dispatch`** — contrato `AnalysisDispatchMessageV1` (consumidor externo ou stub interno até o serviço de análise existir)

## Object storage

Chave S3: `{tenantId}/{licensedProfileId}/{externalMediaId}.{ext}`

Campos em `media_assets`: `storageKey`, `mediaType`, `downloadedAt`

## Sync periódico

Com `INGESTION_SYNC_ENABLED=true` (default), job BullMQ repete a cada **15 min** para todas as `SocialConnection` ACTIVE.

## Env

- `META_WEBHOOK_VERIFY_TOKEN` — token do painel Meta (opcional em dev)
- `INGESTION_SYNC_ENABLED` — `true` | `false`
