# Backend - Instagram Downloader API


## Local infrastructure (Docker)

From repository root:

```bash
docker compose up -d
```

Services: Postgres (`5434`), Redis (`6379`), MinIO API (`9000`) and console (`9001`).

## Run locally

```bash
cp .env.example .env.local
npm install
npm run start:dev
```

Health check:

```bash
curl http://localhost:3000/health
```

Swagger:

- [http://localhost:3000/api/docs](http://localhost:3000/api/docs)

## Main endpoints

- `GET /auth/instagram/callback?code=...`
- `GET /api/consultants`
- `GET /api/consultants/:id`
- `GET /api/consultants/:id/posts`
- `POST /api/videos/download`
- `POST /api/videos/download-stream`

## Environment variables

- `DATABASE_URL`
- `PORT`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `INSTAGRAM_CLIENT_ID`
- `INSTAGRAM_CLIENT_SECRET`
- `INSTAGRAM_REDIRECT_URI`
- `FRONTEND_URL`
- `CORS_ORIGIN`
- `DEFAULT_TENANT_SLUG`
- `REDIS_URL`
- `S3_ENDPOINT`
- `S3_BUCKET`
- `S3_ACCESS_KEY`
- `S3_SECRET_KEY`
- `S3_REGION`


## Database (Prisma)

```bash
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

For production:

```bash
npx prisma migrate deploy
```

## Test workflow

```bash
npm test
npm run build
```
