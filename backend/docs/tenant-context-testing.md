# Tenant context — manual testing (branch 009)

## Prerequisites

```bash
docker compose up -d
cd backend
npx prisma migrate deploy
npx prisma db seed
npm run start:dev
```

Dev API key from seed: `dev-default-api-key`.

## Scenarios

### Health (no tenant)

```bash
curl -s http://localhost:3000/health | jq
```

### Protected route without tenant → 401

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/consultants
```

### API key only → 200

```bash
curl -s http://localhost:3000/api/consultants \
  -H "X-Api-Key: dev-default-api-key" | jq
```

### JWT + matching slug (after OAuth)

```bash
export TOKEN="<jwt>"
curl -s http://localhost:3000/api/consultants \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-Slug: default" | jq
```

Wrong slug with valid JWT → `403`.

## Unit tests

```bash
npm test
```
