# Deploy Guide

Arquitetura de deploy do Meta Content Moderator. O alvo inicial é
**Railway** (backend + Postgres + Redis) + **Vercel** (frontend), mas
tudo foi mantido **portável para AWS** (ou qualquer host de containers):

- Backend e frontend são containerizados (`Dockerfile` em cada pasta).
- Configuração 100% via variáveis de ambiente (12-factor).
- Migrations rodam no boot do container (`prisma migrate deploy`).
- Storage é **S3-compatível** (MinIO local, AWS S3 / Cloudflare R2 em prod).

## Componentes

| Serviço | Local (docker-compose) | Railway | AWS (futuro) |
|---------|------------------------|---------|--------------|
| API (NestJS) | container/`npm run start:dev` | serviço Docker | ECS/Fargate ou App Runner |
| Frontend (React) | `npm run dev` | — | S3+CloudFront ou ECS+nginx |
| PostgreSQL | container | plugin Postgres | RDS |
| Redis (BullMQ) | container | plugin Redis | ElastiCache |
| Object storage | MinIO | AWS S3 / R2 | S3 |

> Railway não tem storage S3 gerenciado. Use um bucket S3-compatível
> externo (AWS S3, Cloudflare R2) e aponte `S3_*` para ele. Isso já deixa
> a migração para AWS trivial.

---

## 1. Backend no Railway

1. **New Project → Deploy from GitHub repo**, selecione este repositório.
2. No serviço da API, defina **Root Directory = `backend`**. O Railway
   detecta `backend/railway.json` e faz build via `Dockerfile`.
3. Adicione os plugins **PostgreSQL** e **Redis** ao projeto.
4. Configure as variáveis (ver `backend/.env.production.example`):
   - `DATABASE_URL=${{ Postgres.DATABASE_URL }}`
   - `REDIS_URL=${{ Redis.REDIS_URL }}`
   - `JWT_SECRET`, `INSTAGRAM_CLIENT_ID/SECRET`, `INSTAGRAM_REDIRECT_URI`,
     `META_WEBHOOK_VERIFY_TOKEN`, `ANALYZER_API_KEY`
   - `FRONTEND_URL` e `CORS_ORIGIN` = URL do Vercel
   - `S3_ENDPOINT/BUCKET/ACCESS_KEY/SECRET_KEY/REGION` do bucket externo
   - `MOCK_ANALYZER_ENABLED=false` quando o analisador real existir
   - **Não** setar `PORT` (o Railway injeta).
5. Deploy. O entrypoint roda `prisma migrate deploy` automaticamente.
6. Healthcheck: `GET /health` (já configurado no `railway.json`).
7. (Opcional) Rode o seed uma vez: `railway run npm run prisma:seed`.

## 2. Frontend no Vercel

1. **Add New Project** apontando para a pasta `frontend` (Root Directory).
2. Framework: Vite (auto). `frontend/vercel.json` já define build/output e
   o rewrite de SPA para o react-router.
3. Variáveis de ambiente (ver `frontend/.env.production.example`):
   - `VITE_API_URL` = URL pública da API no Railway
   - `VITE_INSTAGRAM_CLIENT_ID`, `VITE_INSTAGRAM_REDIRECT_URI`
4. Deploy.

## 3. Meta / Instagram

Atualize no painel Meta os **Valid OAuth Redirect URIs** e domínios com as
URLs de produção (`https://api..../auth/instagram/callback`) e o
webhook (`https://api.../webhooks/meta/instagram`) usando o
`META_WEBHOOK_VERIFY_TOKEN`.

---

## 4. Portabilidade para AWS (quando escalar)

Nada precisa mudar no código, apenas o destino de deploy:

- **API**: publique a imagem `backend/Dockerfile` no ECR e rode em
  ECS/Fargate (ou App Runner). Migrations continuam no entrypoint.
- **Frontend**: duas opções:
  - `frontend/Dockerfile` (nginx) no ECS; ou
  - `npm run build` → sincronizar `dist/` para **S3 + CloudFront**
    (recomendado para SPA estática).
- **Postgres** → RDS · **Redis** → ElastiCache · **Storage** → S3
  (já é o default do SDK; basta ajustar `S3_ENDPOINT`/credenciais).
- Segredos via **AWS Secrets Manager / SSM**, injetados como env.

## 5. Build local das imagens (validação)

```bash
docker build -t meta-backend ./backend
docker build -t meta-frontend \
  --build-arg VITE_API_URL=http://localhost:3000 \
  --build-arg VITE_INSTAGRAM_CLIENT_ID=xxx \
  ./frontend
```

O pipeline de CI (`.github/workflows/ci.yml`) já builda ambas as imagens
e roda lint/build/test a cada push e PR.
