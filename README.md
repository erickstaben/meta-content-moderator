# Meta Content Moderator

MVP para autenticar consultores no Instagram, listar publicacoes e baixar videos em MP4.

## Estrutura

- `backend`: API NestJS + PostgreSQL
- `frontend`: Aplicacao React (Vite)
- `services/processing-engine-mock`: Mock HTTP do Processing Engine (contrato v1.1)
- `01_IMPLEMENTATION_PLAN.md`: plano tecnico original
- `02_SETUP_GUIDE.md`: guia de setup e credenciais

## Fluxo de Git obrigatorio

- Nao commitar em `main`.
- Sempre criar branch sequencial no formato: `{nnn}-{tipo}/{descricao-curta-kebab}`.
- Exemplos:
  - `001-feat/project-bootstrap`
  - `002-feat/backend-config-and-health`
  - `003-fix/oauth-callback-error-handling`
- Commits pequenos com Conventional Commits:
  - `feat(auth): implement instagram oauth callback`
  - `fix(videos): clean temp file on download failure`
  - `docs(readme): add local run instructions`
- Abrir PR por unidade logica de entrega e incluir:
  - escopo da mudanca
  - como testar
  - risco/rollback

## Como rodar localmente

### Backend

```bash
cd backend
cp .env.example .env.local
npm install
npm run start:dev
```

### Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

### Processing Engine Mock (dev)

```bash
cd services/processing-engine-mock
cp .env.example .env
npm install
npm run dev
```

Ou via Docker Compose (porta 4000):

```bash
docker compose up processing-engine-mock -d
```

Configure no `backend/.env`:

```
PROCESSING_ENGINE_BASE_URL=http://localhost:4000
PROCESSING_ENGINE_API_KEY=dev-engine-key
MODERATOR_CALLBACK_TOKEN=dev-callback-token
WEBHOOK_SIGNING_SECRET=dev-webhook-secret
MODERATOR_PUBLIC_BASE_URL=http://localhost:3000
```

Smoke test: `bash scripts/smoke-processing-engine.sh`

## Qualidade minima

- Validacao global de entrada no backend.
- Tokens e secrets fora do repositorio.
- Testes unitarios para servicos criticos.
- Contratos de API claros e documentados.
