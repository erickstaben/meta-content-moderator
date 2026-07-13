# Processing Engine Mock

HTTP mock that implements the Processing Engine API contract v1.1 for local development and E2E testing.

## Quick start

```bash
cd services/processing-engine-mock
cp .env.example .env
npm install
npm run dev
```

Health check:

```bash
curl http://localhost:4000/v1/health
```

## Features

- Full `/v1/jobs` CRUD (submit, batch, list, get, patch, cancel)
- `GET /v1/queue/stats` and `GET /v1/health`
- Job lifecycle: QUEUED → RUNNING → terminal with configurable delay
- Webhooks to Moderator with Bearer + HMAC (`X-Signature`, `X-Webhook-Timestamp`)
- Scenario overrides via `metadata.mock` on job submit
- Admin force endpoint: `POST /v1/_mock/jobs/{engineJobId}/force`
- Optional S3/MinIO validation when `MOCK_S3_*` env vars are set

## Scenario overrides

Pass in job `metadata.mock`:

```json
{
  "delayMs": 500,
  "verdict": "FAIL",
  "severity": "HIGH",
  "failCode": "MEDIA_DOWNLOAD_FAILED",
  "skipWebhook": true,
  "failS3Check": true
}
```

## Docker

Included in root `docker-compose.yml` as `processing-engine-mock` on port 4000.

## Tests

```bash
npm test
```
