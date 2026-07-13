# Monitoria Homolog — Custos e como desligar

Região: **us-east-1** · VPC: **default** (sem NAT Gateway)

## Tabela de custos estimados

| Recurso | Custo/mês (rodando) | Dá para desligar? | Como |
|---|---|---|---|
| VPC / Security Groups | **$0** | — | — |
| ECS Cluster | **$0** | — | Cluster vazio é grátis |
| ECS Fargate (backend+frontend) | **~$15–30** | ✅ Sim | `desired-count = 0` |
| ECR (imagens) | **~$0.10** | ✅ Parcial | Apagar imagens antigas |
| S3 (mídia) | **~$0.05+** | ✅ Parcial | Esvaziar bucket |
| CloudWatch Logs (7d retenção) | **~$0.50** | ✅ Sim | Retenção já em 7 dias |
| Secrets Manager | **~$0.40/secret** | ✅ Sim | Deletar secret |
| **RDS PostgreSQL** (`db.t4g.micro`) | **~$13** | ✅ Sim | `stop-db-instance` (max 7 dias) |
| **ALB** | **~$16+** | ❌ Não para | Deletar quando não usar |
| **ECS Fargate** (0 tasks agora) | **$0** | ✅ Sim | Já em `desired-count 0` |

> **NAT Gateway:** não estamos usando (economia ~$32/mês).

## Comandos para desligar homolog

```bash
export AWS_PROFILE=datapeer
export AWS_DEFAULT_REGION=us-east-1

# 1. Parar apps (principal economia)
aws ecs update-service --cluster monitoria --service monitoria-homolog-backend --desired-count 0
aws ecs update-service --cluster monitoria --service monitoria-homolog-frontend --desired-count 0

# 2. Parar RDS (volta sozinho após 7 dias — re-parar se precisar)
aws rds stop-db-instance --db-instance-identifier monitoria-homolog-db

# 3. Religar quando for testar
aws rds start-db-instance --db-instance-identifier monitoria-homolog-db
# aguardar status "available", depois:
aws ecs update-service --cluster monitoria --service monitoria-homolog-backend --desired-count 1
aws ecs update-service --cluster monitoria --service monitoria-homolog-frontend --desired-count 1
```

## Estratégia adotada para homolog barato

- **Redis no ECS** (container sidecar) — para junto com o backend (`desired-count 0`), sem ElastiCache fixo.
- **VPC default + subnets públicas** — sem NAT.
- **RDS `db.t4g.micro`** — parável manualmente.

## Próximos recursos (avisar antes de criar)

1. **RDS** ~$13/mês — criar quando confirmares
2. **ALB** ~$16/mês — criar quando DNS/HTTPS for necessário
3. **Secrets Manager** ~$0.40/mês — criar com o backend
