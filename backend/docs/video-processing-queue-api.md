# Contrato de API — Fila de Processamento de Vídeo

**Versão:** 1.2
**Status:** em revisão (segmentação por tenant — v1.2)
**Última atualização:** 2026-07-12

---

## 1. Contexto e escopo

O sistema é dividido em dois serviços:

- **Moderator (control plane)** — este repositório. Dono da verdade sobre tenants,
  perfis licenciados, conteúdos, regras, resultados, alertas e billing. **Não**
  executa processamento pesado. Ele **aciona e gere (CRUD) a fila** do motor e
  **expõe um webhook** para receber o resultado quando um job termina.
- **Processing Engine (data plane)** — serviço do outro time. Dono da **fila
  interna** e dos workers (GPU) que processam o conteúdo. Escalonamento,
  concorrência, fairness entre tenants, batches e retries internos são
  responsabilidade dele. Ele **expõe a API de gestão da fila** descrita aqui e
  **chama o webhook** do Moderator ao concluir cada job.

Este documento especifica **o contrato entre os dois serviços**:

1. Os **endpoints que o Processing Engine deve expor** (seções 7).
2. O **webhook que o Moderator expõe** e que o Engine deve chamar (seção 8).

> A gestão da fila, prioridade e fairness vivem **no Engine**. O Moderator apenas
> submete jobs, consulta/atualiza/cancela via API, e reage aos callbacks.

---

## 2. Papéis e responsabilidades

| Responsabilidade | Moderator | Processing Engine |
|------------------|:---------:|:-----------------:|
| Ingestão de conteúdo (Instagram) e storage (S3/MinIO) | ✅ | — |
| Submeter jobs para a fila | ✅ (chama) | ✅ (expõe endpoint) |
| Fila, escalonamento, concorrência, fairness por tenant | — | ✅ |
| Batching e otimização de GPU | — | ✅ |
| Retries/backoff internos do processamento | — | ✅ |
| Consultar/listar/atualizar/cancelar jobs | ✅ (chama) | ✅ (expõe endpoints) |
| Notificar conclusão de job | — | ✅ (chama webhook) |
| Receber resultado, gravar `AnalysisResult`, gerar alertas, billing | ✅ (expõe webhook) | — |
| Regras de conduta (fonte da verdade) | ✅ | recebe embutido no job |

```mermaid
flowchart LR
  MOD[Moderator<br/>control plane] -->|1. POST /v1/jobs enfileira| ENG[(Processing Engine<br/>fila + workers GPU)]
  MOD -->|CRUD: GET/PATCH/cancel| ENG
  ENG -->|2. webhook job.succeeded/failed| MOD
  MOD -->|grava resultado, alerta, billing| DB[(DB do Moderator)]
```

---

## 3. Fluxo end-to-end

```mermaid
sequenceDiagram
  participant M as Moderator
  participant E as Processing Engine
  participant S as S3/MinIO

  M->>S: media já disponível (bucket + key/keys/prefix)
  M->>E: POST /v1/jobs {queueJobId, media.bucket, media.storageKey|storageKeys|prefix, ...}
  E-->>M: 202 {engineJobId, status: QUEUED}
  Note over M: marca QueueJob = ANALYZING (dispatched)
  E->>S: GetObject / ListObjects (IAM role do Engine)
  Note over E: processa (na sua vez, respeitando fila/fairness/batch)
  E->>M: POST webhook {event: job.succeeded, verdict, evidence, ...}
  M-->>E: 200 {received:true}
  Note over M: grava AnalysisResult, alerta se FAIL, usage ledger
```

---

## 4. Convenções gerais

| Item | Definição |
|------|-----------|
| **Base URL do Engine** | Configurável no Moderator via env `PROCESSING_ENGINE_BASE_URL` (ex.: `https://engine.internal`). Todos os paths abaixo são relativos a `{BASE_URL}`. |
| **Versionamento** | Prefixo de path `/v1`. Mudanças incompatíveis → `/v2`. |
| **Formato** | `Content-Type: application/json; charset=utf-8` em requests e responses com corpo. |
| **Timestamps** | ISO 8601 em UTC (ex.: `2026-07-12T13:40:00.000Z`). |
| **Identificadores** | UUID v4 em string. Dois IDs correlacionados: `queueJobId` (id do Moderator, idempotência) e `engineJobId` (id interno do Engine). |
| **Idempotência** | `queueJobId` é a chave de idempotência de submissão. Reenvio do mesmo `queueJobId` **não** cria job novo (ver 9). |
| **Paginação** | Baseada em cursor: query `limit` (default 50, máx 200) e `cursor`; resposta traz `nextCursor` (null quando acabou). |
| **Correlação/tracing** | Header `X-Request-Id` (UUID) enviado em toda request; o Engine deve ecoá-lo em logs e na resposta. |

---

## 5. Autenticação e segurança

Autenticação **service-to-service** (sem usuário final). São dois sentidos, com
segredos distintos, trocados fora de banda entre os times (cofre/secret manager):

### 5.1 Moderator → Engine (chamadas à API da fila)

- Header obrigatório: `Authorization: Bearer <PROCESSING_ENGINE_API_KEY>`.
- O Engine valida a chave; inválida/ausente → `401`.
- Transporte **HTTPS obrigatório** com Bearer token.

```http
POST /v1/jobs HTTP/1.1
Host: engine.internal
Authorization: Bearer eng_live_9f2c…
Content-Type: application/json
X-Request-Id: 6f1d2f7a-1a2b-4c3d-9e8f-0a1b2c3d4e5f
```

### 5.2 Engine → Moderator (webhook de callback)

O Engine autentica-se ao chamar o webhook do Moderator com **três camadas**:

1. `Authorization: Bearer <MODERATOR_CALLBACK_TOKEN>` — segredo compartilhado.
2. `X-Signature: sha256=<hex>` — HMAC-SHA256 do **corpo bruto** (raw body) usando
   o segredo `WEBHOOK_SIGNING_SECRET`. Garante integridade e origem.
3. `X-Webhook-Timestamp` — epoch em ms no momento do envio. O Moderator rejeita
   (`401`) se o skew for maior que **5 minutos** (proteção contra replay).

Além disso, `X-Idempotency-Key` (UUID do evento) para deduplicação (ver 9).

Cálculo da assinatura (referência):

```
signature = HMAC_SHA256(key = WEBHOOK_SIGNING_SECRET,
                        msg = X-Webhook-Timestamp + "." + raw_body)
header    = "sha256=" + hex(signature)
```

### 5.3 Acesso à mídia (S3)

Acesso via **IAM role**, sem URL pré-assinada e sem credenciais no payload.

Ambos os serviços rodam na AWS (mesma conta ou contas distintas com trust
cross-account). O Engine usa a **role da sua task/instance** (ou assume uma role
compartilhada) com permissão de leitura no bucket do Moderator
(`s3:GetObject`; e `s3:ListBucket` quando o job aponta para um prefixo/pasta).

O Moderator envia no job apenas a **referência S3** (`bucket` + localização). A
localização é **exatamente um** dos formatos abaixo:

| Campo | Uso |
|-------|-----|
| `storageKey` | Um único objeto (caso comum: 1 vídeo / 1 imagem). |
| `storageKeys` | Lista de objetos no mesmo bucket (lote / carrossel / vários arquivos). |
| `prefix` | Prefixo/pasta no bucket; o Engine lista os objetos sob o prefixo e processa o lote. |

Exemplos de referência:

```text
bucket=meta-media  storageKey=c9f0…/a1b2…/17895….mp4
bucket=meta-media  storageKeys=["…/01.jpg", "…/02.jpg", "…/03.jpg"]
bucket=meta-media  prefix=c9f0…/a1b2…/carousel-17895/
```

> Não há TTL de URL: o acesso vale enquanto a policy IAM permitir. O Moderator
> garante que o objeto (ou o prefixo) já está no bucket antes de enfileirar.

---

## 6. Modelos de dados e enums

### 6.1 Status do job (no Engine)

| Valor | Significado |
|-------|-------------|
| `QUEUED` | Aceito e aguardando na fila |
| `RUNNING` | Em processamento por um worker |
| `SUCCEEDED` | Concluído com resultado de análise |
| `FAILED` | Falhou após esgotar retries internos |
| `CANCELED` | Cancelado a pedido do Moderator |

### 6.2 Veredito da análise (`verdict`)

`PASS` · `FAIL` · `INCONCLUSIVE`

### 6.3 Severidade (`severity`) — quando `verdict = FAIL`

`CRITICAL` · `HIGH` · `MEDIUM` · `LOW`

### 6.4 Tipo de mídia (`mediaType`)

`VIDEO` · `IMAGE` · `CAROUSEL`

### 6.5 Prioridade e ordenação da fila

Inteiro `1..100`, **maior = mais prioritário**, default `50`. Opcionalmente
acompanhado de `deadline` (ISO 8601).

**Segmentação por tenant (v1.2):** cada tenant possui uma fila isolada. Não há
ordenação global entre tenants — o escalonamento é **por tenant**, com pool de GPU
compartilhado.

**Ordem dentro do tenant** (jobs `QUEUED`):

1. `priority` DESC (maior primeiro)
2. `deadline` ASC, **NULLS LAST** (deadline mais próximo primeiro; sem deadline por último)
3. `enqueuedAt` ASC (FIFO entre jobs equivalentes)

`queuePosition` é **derivado** (não persistido): posição 1-based do job na fila do
seu tenant segundo a ordenação acima. Retornado em respostas quando o job está
`QUEUED`; `null` nos demais estados.

`PATCH /v1/jobs/{id}` altera `priority` e/ou `deadline` apenas entre jobs `QUEUED`
**do mesmo tenant** — reordena dentro da fila do tenant.

**Dispatcher (interno ao Engine):** um dispatcher por tenant seleciona o próximo job
conforme a ordenação acima, respeitando:

- `capacitySlots` — limite global de jobs `RUNNING` (pool GPU)
- `TENANT_MAX_CONCURRENT_JOBS` — limite opcional de jobs `RUNNING` por tenant (env)

---

## 7. API do Processing Engine (gestão da fila)

Todos os endpoints exigem `Authorization: Bearer <PROCESSING_ENGINE_API_KEY>`.

### 7.1 `POST /v1/jobs` — Enfileirar um job

Enfileira um conteúdo para análise.

**Request body**

```json
{
  "queueJobId": "3b1a…",          // UUID (id do Moderator) — chave de idempotência
  "tenantId": "c9f0…",            // UUID
  "licensedProfileId": "a1b2…",   // UUID
  "mediaAssetId": "d4e5…",        // UUID
  "priority": 50,                  // 1..100 (opcional, default 50)
  "deadline": "2026-07-12T16:00:00.000Z",  // opcional
  "media": {
    "externalMediaId": "17895…",
    "mediaType": "VIDEO",
    "bucket": "meta-media",
    // exatamente um de: storageKey | storageKeys | prefix
    "storageKey": "c9f0…/a1b2…/17895….mp4",
    // "storageKeys": ["c9f0…/a1b2…/01.jpg", "c9f0…/a1b2…/02.jpg"],
    // "prefix": "c9f0…/a1b2…/carousel-17895/",
    "mimeType": "video/mp4",         // opcional se conhecido
    "sizeBytes": 10485760,           // opcional
    "durationMs": 30000,             // opcional
    "caption": "texto do post",      // opcional
    "permalink": "https://instagram.com/p/…",  // opcional
    "publishedAt": "2026-07-11T10:00:00.000Z"
  },
  "analysis": {
    "model": "default",              // opcional; identificador de modelo/pipeline
    "ruleSet": {                      // regras vigentes do tenant (fonte: Moderator)
      "id": "rs_01…",
      "version": 3,
      "rules": [
        { "code": "NO_ALCOHOL", "description": "Sem bebidas alcoólicas", "severity": "HIGH" },
        { "code": "NO_OFFENSIVE", "description": "Sem linguagem ofensiva", "severity": "CRITICAL" }
      ]
    }
  },
  "callbackUrl": "https://api.moderator…/api/v1/processing/callbacks",  // opcional; ver 8
  "metadata": {}                    // opcional; objeto livre ecoado no callback
}
```

**Campos obrigatórios:** `queueJobId`, `tenantId`, `mediaAssetId`,
`media.bucket`, `media.mediaType`, e **exatamente um** de
`media.storageKey` | `media.storageKeys` | `media.prefix`.

> Lotes de arquivos: usar `storageKeys` (lista explícita) ou `prefix` (pasta
> inteira). Para enfileirar vários jobs independentes numa chamada, usar
> `POST /v1/jobs/batch` (7.2).

**Response `202 Accepted`**

```json
{
  "engineJobId": "eng_7f3c…",
  "queueJobId": "3b1a…",
  "status": "QUEUED",
  "priority": 50,
  "enqueuedAt": "2026-07-12T13:40:00.000Z",
  "queuePosition": 3         // derivado por tenant; null se não QUEUED
}
```

**Status codes**

| Código | Situação |
|--------|----------|
| `202` | Enfileirado (ou já existia — idempotente; ver 9) |
| `400` | Body inválido / campo obrigatório ausente |
| `401` | Autenticação inválida |
| `409` | `queueJobId` já existe com estado incompatível (ver 9.1) |
| `422` | `mediaType` não suportado / objeto S3 inacessível / localização inválida |
| `429` | Rate limit (ver 12) |

---

### 7.2 `POST /v1/jobs/batch` — Enfileirar em lote

Submissão de vários jobs numa chamada (otimização de rede; o **batching de GPU**
em si é decisão interna do Engine).

**Request body**

```json
{ "jobs": [ { /* mesmo schema de 7.1 */ }, { /* … */ } ] }
```

Cada item de `jobs` usa o mesmo schema de mídia de 7.1 (`storageKey`,
`storageKeys` ou `prefix`).

**Quando usar o quê**

| Cenário | Como enviar |
|---------|-------------|
| Vários jobs independentes (conteúdos distintos) | `POST /v1/jobs/batch` com N jobs, cada um com seu `storageKey` |
| Um conteúdo com vários arquivos (ex.: carrossel) | Um job com `storageKeys` |
| Pasta/lote já materializado no S3 | Um job com `prefix` — o Engine lista e processa os objetos sob o prefixo |

**Response `207 Multi-Status`**

```json
{
  "accepted": [
    { "queueJobId": "3b1a…", "engineJobId": "eng_7f3c…", "status": "QUEUED" }
  ],
  "rejected": [
    { "queueJobId": "9c2d…", "error": { "code": "INVALID_MEDIA_TYPE", "message": "…" } }
  ]
}
```

Limite: **até 100 jobs** por request.

---

### 7.3 `GET /v1/jobs/{engineJobId}` — Consultar um job

**Response `200`**

```json
{
  "engineJobId": "eng_7f3c…",
  "queueJobId": "3b1a…",
  "tenantId": "c9f0…",
  "status": "RUNNING",
  "priority": 70,
  "deadline": "2026-07-12T16:00:00.000Z",
  "enqueuedAt": "2026-07-12T13:40:00.000Z",
  "startedAt": "2026-07-12T13:45:10.000Z",
  "finishedAt": null,
  "attempts": 1,
  "queuePosition": null,
  "error": null
}
```

`404` se o `engineJobId` não existir.

> Também deve aceitar consulta pelo id do Moderator via
> `GET /v1/jobs?queueJobId={queueJobId}` (ver 7.4).

---

### 7.4 `GET /v1/jobs` — Listar jobs

**Query params**

| Param | Tipo | Descrição |
|-------|------|-----------|
| `tenantId` | UUID | Filtra por tenant |
| `queueJobId` | UUID | Busca direta pelo id do Moderator |
| `status` | enum | Um ou mais (CSV): `QUEUED,RUNNING,…` |
| `priorityMin` / `priorityMax` | int | Faixa de prioridade |
| `enqueuedAfter` / `enqueuedBefore` | ISO | Janela temporal |
| `limit` | int | default 50, máx 200 |
| `cursor` | string | Paginação |

**Response `200`**

```json
{
  "data": [ { /* mesmo schema de 7.3 */ } ],
  "nextCursor": "eyJvZmZzZXQiOjUwfQ==",
  "count": 50
}
```

---

### 7.5 `PATCH /v1/jobs/{engineJobId}` — Re-priorizar / atualizar

Permite ao Moderator **re-priorizar** ou ajustar o deadline de um job que ainda
não terminou. Só tem efeito enquanto `status = QUEUED`.

**Request body** (campos opcionais, ao menos um)

```json
{ "priority": 90, "deadline": "2026-07-12T14:30:00.000Z" }
```

**Response `200`** — job atualizado (schema de 7.3).

| Código | Situação |
|--------|----------|
| `200` | Atualizado |
| `409` | Job já em `RUNNING`/terminal — não re-priorizável |
| `404` | Não encontrado |

---

### 7.6 `POST /v1/jobs/{engineJobId}/cancel` — Cancelar

Cancela um job. Idealmente aplicável em `QUEUED`; em `RUNNING` o cancelamento é
**best-effort** — o Engine decide se interrompe o worker.

**Response `200`**

```json
{ "engineJobId": "eng_7f3c…", "queueJobId": "3b1a…", "status": "CANCELED", "canceledAt": "2026-07-12T13:50:00.000Z" }
```

| Código | Situação |
|--------|----------|
| `200` | Cancelado (ou marcado para cancelar) |
| `409` | Já em estado terminal (`SUCCEEDED`/`FAILED`/`CANCELED`) |
| `404` | Não encontrado |

> Após cancelar, o Engine **não deve** enviar `job.succeeded`. Pode enviar
> `job.canceled` como confirmação (ver 8).

---

### 7.7 `GET /v1/queue/stats` — Métricas da fila

Para os dashboards de operação do Moderator (páginas Fila/Ingestão).

**Query params (opcionais):** `tenantId`.

**Query params (opcionais):** `tenantId` — quando informado, a resposta inclui
`tenant` com métricas daquele tenant (além de `global` e `perTenant`).

**Response `200`**

```json
{
  "global": { "queued": 128, "running": 8, "capacitySlots": 8 },
  "perTenant": [
    { "tenantId": "c9f0…", "queued": 40, "running": 3 }
  ],
  "tenant": { "tenantId": "c9f0…", "queued": 40, "running": 3 },
  "updatedAt": "2026-07-12T13:40:00.000Z"
}
```

> `global` reflete **todos os tenants** (soma do engine). Dashboards do tenant admin
> no Moderator devem usar `tenant` (ou `perTenant` filtrado), não `global.queued`.

---

### 7.8 `GET /v1/health` — Health check

Sem autenticação. **Response `200`**

```json
{ "status": "ok", "version": "1.4.2", "time": "2026-07-12T13:40:00.000Z" }
```

---

## 8. Webhook de callback (exposto pelo Moderator)

Quando um job atinge um estado terminal (`SUCCEEDED`, `FAILED` ou `CANCELED`),
o Engine faz `POST` no webhook do Moderator. **Endpoint (no Moderator):**

```
POST {MODERATOR_BASE_URL}/api/v1/processing/callbacks
```

- A URL efetiva pode vir no campo `callbackUrl` do job (7.1); se ausente, usar a
  URL default configurada entre os times.
- Autenticação: ver 5.2 (Bearer + HMAC + timestamp).
- O corpo é um **envelope de evento**. Campo `event` indica o tipo.

### 8.1 Envelope comum

```json
{
  "eventId": "ev_5a1b…",           // UUID único do evento (idempotência)
  "event": "job.succeeded",         // ver 8.2
  "occurredAt": "2026-07-12T13:59:00.000Z",
  "engineJobId": "eng_7f3c…",
  "queueJobId": "3b1a…",
  "tenantId": "c9f0…",
  "mediaAssetId": "d4e5…",
  "attempts": 1,
  "timings": {
    "enqueuedAt": "2026-07-12T13:40:00.000Z",
    "startedAt": "2026-07-12T13:45:10.000Z",
    "finishedAt": "2026-07-12T13:59:00.000Z",
    "durationMs": 830000
  },
  "data": { /* específico do evento — ver 8.3+ */ }
}
```

### 8.2 Tipos de evento

| `event` | Quando | `data` |
|---------|--------|--------|
| `job.succeeded` | Análise concluída | veredito + evidências (8.3) |
| `job.failed` | Falhou após retries | erro (8.4) |
| `job.canceled` | Confirmação de cancelamento | vazio |

### 8.3 `job.succeeded` — `data`

Contém tudo o que o Moderator precisa para gravar o `AnalysisResult` e disparar
alerta em caso de `FAIL`.

```json
"data": {
  "verdict": "FAIL",                 // PASS | FAIL | INCONCLUSIVE
  "severity": "HIGH",                // obrigatório se verdict=FAIL; senão null
  "summary": "Detectado consumo de álcool aos 00:12.",
  "evidence": {                       // objeto livre (JSON) — armazenado como está
    "matchedRules": ["NO_ALCOHOL"],
    "detections": [
      { "rule": "NO_ALCOHOL", "confidence": 0.94, "timestampMs": 12000, "bbox": [0.1,0.2,0.3,0.4] }
    ],
    "model": "default",
    "modelVersion": "2026.07.01"
  }
}
```

Mapeamento direto para o DTO interno do Moderator
(`queueJobId`, `mediaAssetId`, `verdict`, `severity`, `summary`, `evidence`).

### 8.4 `job.failed` — `data`

```json
"data": {
  "error": {
    "code": "MEDIA_DOWNLOAD_FAILED",   // ver tabela em 10.2
    "message": "Não foi possível ler a mídia no S3 (AccessDenied / NoSuchKey).",
    "retryable": false
  }
}
```

### 8.5 Resposta esperada do Moderator

- `200 OK` com `{ "received": true }` quando processado (ou já visto — idempotente).
- Qualquer não-2xx faz o Engine **reentregar** com backoff (ver 9.2).

---

## 9. Idempotência, retries e timeouts

### 9.1 Submissão (Moderator → Engine)

- `queueJobId` é a **chave de idempotência**. Reenvio do mesmo `queueJobId`
  **não** cria job duplicado: o Engine retorna `202` com o job existente
  (mesmo `engineJobId`). Isso torna o retry de rede do Moderator seguro.
- O Moderator pode reenviar em caso de timeout sem medo de duplicar.

### 9.2 Callback (Engine → Moderator)

- `eventId` (e/ou `X-Idempotency-Key`) é a chave de deduplicação. O Moderator
  ignora eventos repetidos e responde `200`.
- Em não-2xx ou timeout, o Engine **reentrega** com backoff exponencial
  (5s, 30s, 2m, 10m, 30m … por até **24h**), depois dead-letter +
  alerta operacional.
- Ordenação não é garantida: o Moderator trata estados de forma idempotente
  (ex.: evento duplicado ou fora de ordem é descartado).

### 9.3 Timeouts

- Chamadas do Moderator ao Engine: timeout de **10s** (submissão/CRUD).
- Callback: o Moderator responde em até **5s**; processamento pesado é feito de
  forma assíncrona do lado do Moderator.
- **Visibility timeout / job perdido:** se o Engine aceitou um job mas nenhum
  callback terminal chega em `PROCESSING_JOB_TTL` (default **30 min**), o
  Moderator reconcilia via cron (consulta `GET /v1/jobs/{id}` e/ou reenvia).

---

## 10. Erros

### 10.1 Formato padrão

Todas as respostas de erro (4xx/5xx) usam:

```json
{
  "error": {
    "code": "INVALID_MEDIA_TYPE",
    "message": "Descrição legível.",
    "details": { "field": "media.mediaType" },   // opcional
    "requestId": "6f1d2f7a-…"
  }
}
```

### 10.2 Códigos de erro sugeridos

| `code` | HTTP | Significado |
|--------|------|-------------|
| `UNAUTHORIZED` | 401 | Chave/assinatura inválida |
| `VALIDATION_ERROR` | 400 | Body malformado / campo faltando |
| `INVALID_MEDIA_TYPE` | 422 | `mediaType` não suportado |
| `MEDIA_DOWNLOAD_FAILED` | 422 (submit) / callback | Não conseguiu ler a mídia no S3 (IAM/objeto) |
| `INVALID_MEDIA_LOCATION` | 400 / 422 | Mais de um (ou nenhum) entre `storageKey`/`storageKeys`/`prefix` |
| `JOB_NOT_FOUND` | 404 | `engineJobId` inexistente |
| `JOB_NOT_MUTABLE` | 409 | Re-priorizar/cancelar job em estado incompatível |
| `DUPLICATE_JOB` | 409 | `queueJobId` já existe (quando não-idempotente) |
| `RATE_LIMITED` | 429 | Excedeu limite (ver 12) |
| `PROCESSING_ERROR` | callback | Falha genérica no processamento |
| `INTERNAL_ERROR` | 500 | Erro inesperado |

---

## 11. Observabilidade

- `X-Request-Id` propagado em todas as chamadas Moderator→Engine; o Engine ecoa
  em logs e no header de resposta.
- Recomenda-se logar sempre o par `queueJobId` + `engineJobId` para correlação
  ponta a ponta.
- Métricas úteis a expor (Prometheus/health): profundidade da fila, jobs em
  execução, latência de fila, taxa de falha, por tenant.

---

## 12. Limites e rate limiting

- O Moderator respeita `429` do Engine com backoff (Retry-After, se enviado).
- Limites:
  - Batch: até **100 jobs** por request.
  - Rate de submissão: a calibrar em produção conforme carga.
- Payload máximo do body: **256 KB** (metadados; a mídia é lida direto do S3 pelo Engine).

---

## 13. Checklist de implementação (para o time do Engine)

- [ ] Expor `POST /v1/jobs`, `POST /v1/jobs/batch`, `GET /v1/jobs/{id}`,
      `GET /v1/jobs`, `PATCH /v1/jobs/{id}`, `POST /v1/jobs/{id}/cancel`,
      `GET /v1/queue/stats`, `GET /v1/health`.
- [ ] Validar `Authorization: Bearer` em todos os endpoints (exceto `/v1/health`).
- [ ] Idempotência por `queueJobId` na submissão.
- [ ] Ler mídia do S3 via IAM role (`GetObject`; `ListObjects` se `prefix`), sem URL pré-assinada.
- [ ] Aceitar `storageKey` | `storageKeys` | `prefix` (exatamente um) no payload de mídia.
- [ ] Escalonamento com prioridade/deadline + fairness por tenant + batches (interno).
- [ ] Chamar o webhook do Moderator com Bearer + HMAC (`X-Signature`) + timestamp.
- [ ] Reentrega do webhook com backoff e `eventId` estável para idempotência.
- [ ] Não emitir `job.succeeded` após cancelamento.
- [ ] Expor métricas/health.

## 14. Decisões acordadas (v1.1)

Resumo executivo das decisões fechadas entre os times:

| # | Tópico | Decisão |
|---|--------|---------|
| 1 | **Veredito da análise** | Decidido no Processing Engine. O motor recebe as regras e devolve `verdict`, `severity` e `evidence` no callback. |
| 2 | **Regras de conduta (`ruleSet`)** | Enviadas **embutidas** no job (`analysis.ruleSet`). O Engine permanece stateless sobre o domínio do Moderator. |
| 3 | **Tipos de mídia** | `VIDEO`, `IMAGE` e `CAROUSEL`. |
| 4 | **Transporte e autenticação** | HTTPS público com `Authorization: Bearer` (service-to-service). |
| 5 | **Acesso à mídia** | **IAM role** (mesma conta AWS ou cross-account). Payload traz `bucket` + `storageKey` \| `storageKeys` \| `prefix` — sem URL pré-assinada. |
| 6 | **Lotes de arquivos** | Lista explícita (`storageKeys`) ou pasta (`prefix`). Jobs independentes em lote via `POST /v1/jobs/batch`. |
| 7 | **Cancelamento em `RUNNING`** | Best-effort: o Engine decide se interrompe o worker. |
| 8 | **Retry do webhook** | Backoff exponencial (5s, 30s, 2m, 10m, 30m …) por até 24h; depois dead-letter + alerta operacional. |
| 9 | **Jobs perdidos** | Reconciliação via cron do Moderator; `PROCESSING_JOB_TTL` = 30 min. |
| 10 | **Evento `job.running`** | Não utilizado. Apenas eventos terminais: `job.succeeded`, `job.failed`, `job.canceled`. O status `RUNNING` continua disponível via `GET /v1/jobs`. |
| 11 | **Limites de batch** | Até 100 jobs por request. Rate de submissão a calibrar em produção. |
| 12 | **Segmentação por tenant (v1.2)** | Filas isoladas por tenant; ordenação `priority DESC → deadline ASC NULLS LAST → enqueuedAt ASC`; `queuePosition` derivado; dispatcher por tenant com pool GPU compartilhado e `TENANT_MAX_CONCURRENT_JOBS` opcional. |

## 15. Decisões acordadas (v1.2)

| # | Tópico | Decisão |
|---|--------|---------|
| 1 | **Filas por tenant** | Sem ordenação global entre tenants. Cada tenant tem fila própria. |
| 2 | **Ordenação** | `priority DESC`, `deadline ASC NULLS LAST`, `enqueuedAt ASC`. |
| 3 | **queuePosition** | Campo derivado (não armazenado); 1-based na fila do tenant. |
| 4 | **Stats** | `global` = engine inteiro; `tenant` / `perTenant` = por tenant. |
| 5 | **Concorrência** | Pool GPU global (`capacitySlots`) + limite por tenant (`TENANT_MAX_CONCURRENT_JOBS`). |

---

### Anexo A — Variáveis de ambiente (lado Moderator)

| Env | Uso |
|-----|-----|
| `PROCESSING_ENGINE_BASE_URL` | Base URL do Engine |
| `PROCESSING_ENGINE_API_KEY` | Bearer enviado ao Engine |
| `MODERATOR_CALLBACK_TOKEN` | Bearer que o Engine deve enviar no webhook |
| `WEBHOOK_SIGNING_SECRET` | Segredo HMAC do webhook |
| `PROCESSING_JOB_TTL_MS` | Visibility timeout / reconciliação (default: `1800000` = 30 min) |

> A role IAM do Engine (ARN) e a bucket policy correspondente são combinadas
> fora de banda / IaC entre os times — não trafegam no contrato da API.
