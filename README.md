# Meta Content Moderator

MVP para autenticar consultores no Instagram, listar publicacoes e baixar videos em MP4.

## Estrutura

- `backend`: API NestJS + PostgreSQL
- `frontend`: Aplicacao React (Vite)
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

## Qualidade minima

- Validacao global de entrada no backend.
- Tokens e secrets fora do repositorio.
- Testes unitarios para servicos criticos.
- Contratos de API claros e documentados.
