# Recursos AWS — Homolog (us-east-1)

Conta: `210452151028` · Profile CLI: `datapeer`

## Criados

| Recurso | ID / valor |
|---|---|
| VPC (default) | `vpc-04dfb733bccb0fb7f` |
| ECS Cluster | `monitoria` |
| ECS service backend | `monitoria-homolog-backend` (**desired: 0**) |
| ECS service frontend | `monitoria-homolog-frontend` (**desired: 0**) |
| Task def backend | `monitoria-homolog-backend:1` (backend + redis sidecar) |
| Task def frontend | `monitoria-homolog-frontend:1` |
| ECR backend | `210452151028.dkr.ecr.us-east-1.amazonaws.com/monitoria/backend` |
| ECR frontend | `210452151028.dkr.ecr.us-east-1.amazonaws.com/monitoria/frontend` |
| S3 bucket | `monitoria-homolog-media-210452151028` |
| RDS PostgreSQL | `monitoria-homolog-db.cy76kgooijtv.us-east-1.rds.amazonaws.com` |
| Secret | `monitoria/homolog/backend` |
| ALB DNS | `monitoria-homolog-alb-870896930.us-east-1.elb.amazonaws.com` |
| ACM cert | `arn:aws:acm:us-east-1:210452151028:certificate/650b8cef-601d-4d32-80a6-0e960c6acd80` |

## DNS — adicionar no provedor de `datapeer.com.br`

### App e API (CNAME → ALB)
```
homolog.monitoria.datapeer.com.br      CNAME  monitoria-homolog-alb-870896930.us-east-1.elb.amazonaws.com
api.homolog.monitoria.datapeer.com.br  CNAME  monitoria-homolog-alb-870896930.us-east-1.elb.amazonaws.com
```

### Validação HTTPS (ACM) — obrigatório para certificado
```
_3e3983e1f8e1b0a327af91c57b99d799.homolog.monitoria.datapeer.com.br.      CNAME  _23393c79c43bff64ea885029a6e907ef.jkddzztszm.acm-validations.aws.
_f4c3fb9497459c3e2c9ea69481e9aebd.api.homolog.monitoria.datapeer.com.br.  CNAME  _7d668ed44ab9020f1c0dcd119e8ddc2f.jkddzztszm.acm-validations.aws.
```

Após validar o cert, avisar para criarmos o listener HTTPS (443).

## Secrets — atualizar manualmente

No console AWS → Secrets Manager → `monitoria/homolog/backend`:
- `INSTAGRAM_CLIENT_ID` → trocar `CHANGE_ME`
- `INSTAGRAM_CLIENT_SECRET` → trocar `CHANGE_ME`

## Ligar homolog (quando tiver imagens no ECR)

```bash
aws ecs update-service --cluster monitoria --service monitoria-homolog-backend --desired-count 1
aws ecs update-service --cluster monitoria --service monitoria-homolog-frontend --desired-count 1
aws rds start-db-instance --db-instance-identifier monitoria-homolog-db  # se estiver parado
```

## Desligar (economizar)

Ver [COSTS.md](./COSTS.md).
