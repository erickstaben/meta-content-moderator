# Monitoria — Infra AWS

Região: **us-east-1** · Conta: **210452151028** · CLI: `export AWS_PROFILE=datapeer`

## Estado atual

| Componente | Homolog | Produção |
|---|---|---|
| ECS services | ✅ desired **0** | ✅ desired **0** |
| RDS | ✅ `monitoria-homolog-db` (~$13/mês) | ⏸ **não criado** (economia) |
| ALB + regras host | ✅ compartilhado (~$16/mês) | ✅ regras no mesmo ALB |
| Secrets Manager | ✅ `monitoria/homolog/backend` | ✅ `monitoria/prod/backend` (placeholder) |
| S3 | ✅ homolog bucket | ✅ prod bucket |
| ACM / HTTPS | ⏸ aguardando DNS | ⏸ aguardando DNS |
| GitHub OIDC | ✅ `monitoria-github-deploy` | ✅ |
| GitHub Actions | ✅ workflows no repo | prod desabilitado (`if: false`) |

## Pontos em aberto

### 1. DNS (`datapeer.com.br`)
Ver registros em [`homolog/RESOURCES.md`](./homolog/RESOURCES.md).

### 2. GitHub — configurar no repo `erickstaben/meta-content-moderator`

**Settings → Secrets and variables → Actions → Variables:**
```
VITE_INSTAGRAM_CLIENT_ID = <seu app id Meta>
```

**Criar branch `develop`** (deploy homolog dispara nela).

OIDC já configurado — **não precisa** de AWS access keys no GitHub.

### 3. Secrets Manager — preencher manualmente

Copie o template e sincronize:

```bash
cp infra/homolog/.env_hml.example .env_hml
# edite .env_hml com valores reais
chmod +x infra/homolog/sync-secrets.sh
./infra/homolog/sync-secrets.sh
```

Secret AWS: `monitoria/homolog/backend`

### 4. Meta Developer Console
OAuth + webhook URLs por ambiente (após DNS).

### 5. Produção — quando liberar
- Criar RDS prod (~$13/mês)
- Atualizar `DATABASE_URL` no secret prod
- Remover `if: false` em `.github/workflows/deploy-production.yml`
- Adicionar CNAMEs prod no DNS + validar ACM (domínios prod no cert)

## Deploy homolog (após DNS + secrets)

```bash
git checkout develop
git merge <sua-branch>
git push origin develop
```

O workflow builda imagens, pusha ECR e sobe services para `desired-count 1`.

## Desligar para economizar

Ver [`homolog/COSTS.md`](./homolog/COSTS.md).
