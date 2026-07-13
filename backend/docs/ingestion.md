# Ingestão Meta (webhook + sync)

## Limitação importante (Meta)

A API do Instagram **não envia webhook quando o usuário publica um post novo**.
Os webhooks disponíveis são para interações (comentários, menções, mensagens,
`story_insights`, etc.) — ver
[documentação Meta](https://developers.facebook.com/docs/instagram-platform/webhooks/).

Para detectar **novos posts** em tempo quase real, o Moderator usa:

1. **Sync incremental por conexão** (polling configurável, default 2 min)
2. **Sync imediato** após OAuth connect
3. **Follow-up sync** quando chega um webhook Meta (ex.: comentário em mídia)

## Endpoints

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/webhooks/meta/instagram` | verify token | Challenge Meta webhook |
| POST | `/webhooks/meta/instagram` | `X-Hub-Signature-256` | Recebe eventos Meta |
| GET | `/api/ingestion/events` | JWT tenant admin | Lista eventos recentes |
| POST | `/api/ingestion/sync` | JWT tenant admin | Sync manual de todas conexões ACTIVE |

## Pipeline

1. **Evento** (`IngestionEvent`) — idempotência por `tenantId:platform:externalEventId`
2. **Fila `ingestion`** — normaliza (Graph API se webhook), upsert `MediaAsset`, cria `QueueJob`
3. **Fila `media-preparation`** — download da URL Instagram → upload MinIO (`storageKey`) → publica em `analysis-dispatch`
4. **Fila `analysis-dispatch`** — submete job ao Processing Engine (`POST /v1/jobs`) ou usa `MOCK_ANALYZER_ENABLED` em dev sem Engine configurado. O Engine devolve resultado via webhook `POST /api/v1/processing/callbacks`.

## Object storage

Chave S3: `{tenantId}/{licensedProfileId}/{externalMediaId}.{ext}`

Campos em `media_assets`: `storageKey`, `mediaType`, `downloadedAt`

## Sync por conexão

Com `INGESTION_SYNC_ENABLED=true` (default), cada `SocialConnection` ACTIVE recebe um job BullMQ repetível a cada `INGESTION_SYNC_INTERVAL_MS` (default **120000** = 2 min).

O sync é **incremental**: só ingere mídia com `timestamp` posterior a `lastSyncedAt`.

Após OAuth connect, o backend dispara sync imediato + agenda o job repetível + tenta inscrever webhooks Meta (se `META_WEBHOOK_FIELDS` estiver configurado).

## Configurar webhooks no Meta App Dashboard

1. **Products → Webhooks** → Callback URL: `https://<seu-dominio>/webhooks/meta/instagram`
2. Verify Token = `META_WEBHOOK_VERIFY_TOKEN`
3. Object: **Instagram** → subscribe aos fields desejados (ex.: `comments`)
4. App em modo **Live** + Advanced Access para `comments`
5. Scopes OAuth necessários para `comments`: `instagram_business_basic` + `instagram_business_manage_comments`

Após connect OAuth, o Moderator chama `POST /{ig-user-id}/subscribed_apps` quando `META_WEBHOOK_FIELDS` está definido.

## Env

- `META_WEBHOOK_VERIFY_TOKEN` — token do painel Meta (opcional em dev)
- `META_WEBHOOK_SIGNATURE_REQUIRED` — validar `X-Hub-Signature-256` (use `false` em dev local sem túnel)
- `META_WEBHOOK_SUBSCRIBE_ENABLED` — `true` | `false` (chamar subscribed_apps após OAuth)
- `META_WEBHOOK_FIELDS` — campos separados por vírgula (ex.: `comments`)
- `INGESTION_SYNC_ENABLED` — `true` | `false`
- `INGESTION_SYNC_INTERVAL_MS` — intervalo do polling por conexão (ms)
- `PROCESSING_ENGINE_BASE_URL` — URL do Processing Engine (ex.: `http://localhost:4000`)
- `PROCESSING_ENGINE_API_KEY` — Bearer para chamadas ao Engine
- `MODERATOR_CALLBACK_TOKEN` / `WEBHOOK_SIGNING_SECRET` — auth do webhook Engine→Moderator
- `MOCK_ANALYZER_ENABLED` — fallback legado quando Engine URL não está configurada
