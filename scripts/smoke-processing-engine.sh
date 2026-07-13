#!/usr/bin/env bash
# Smoke test: Processing Engine mock health + job submit idempotency
set -euo pipefail

ENGINE_URL="${ENGINE_URL:-http://localhost:4000}"
API_KEY="${PROCESSING_ENGINE_API_KEY:-dev-engine-key}"

echo "==> Health"
curl -sf "${ENGINE_URL}/v1/health" | grep -q '"status":"ok"'

QUEUE_JOB_ID="$(uuidgen 2>/dev/null || cat /proc/sys/kernel/random/uuid)"
TENANT_ID="c9f0a1b2-0000-4000-8000-000000000001"
MEDIA_ID="d4e5f6a7-0000-4000-8000-000000000001"

PAYLOAD=$(cat <<EOF
{
  "queueJobId": "${QUEUE_JOB_ID}",
  "tenantId": "${TENANT_ID}",
  "mediaAssetId": "${MEDIA_ID}",
  "media": {
    "mediaType": "VIDEO",
    "bucket": "meta-media",
    "storageKey": "smoke/test.mp4"
  },
  "metadata": {
    "mock": { "delayMs": 100, "verdict": "PASS" }
  }
}
EOF
)

echo "==> Submit job"
RESP1=$(curl -sf -X POST "${ENGINE_URL}/v1/jobs" \
  -H "Authorization: Bearer ${API_KEY}" \
  -H "Content-Type: application/json" \
  -d "${PAYLOAD}")
ENGINE_JOB_ID=$(echo "$RESP1" | grep -o '"engineJobId":"[^"]*"' | head -1 | cut -d'"' -f4)
test -n "$ENGINE_JOB_ID"

echo "==> Idempotent resubmit"
RESP2=$(curl -sf -X POST "${ENGINE_URL}/v1/jobs" \
  -H "Authorization: Bearer ${API_KEY}" \
  -H "Content-Type: application/json" \
  -d "${PAYLOAD}")
ENGINE_JOB_ID2=$(echo "$RESP2" | grep -o '"engineJobId":"[^"]*"' | head -1 | cut -d'"' -f4)
test "$ENGINE_JOB_ID" = "$ENGINE_JOB_ID2"

echo "==> Get job"
curl -sf "${ENGINE_URL}/v1/jobs/${ENGINE_JOB_ID}" \
  -H "Authorization: Bearer ${API_KEY}" | grep -q "${QUEUE_JOB_ID}"

echo "OK smoke passed (engineJobId=${ENGINE_JOB_ID})"
