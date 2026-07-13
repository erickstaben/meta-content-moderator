#!/usr/bin/env bash
# Sincroniza .env_hml → AWS Secrets Manager (monitoria/homolog/backend)
set -euo pipefail

ENV_FILE="${1:-.env_hml}"
SECRET_ID="monitoria/homolog/backend"
AWS_REGION="${AWS_REGION:-us-east-1}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Arquivo não encontrado: $ENV_FILE"
  echo "Copie o template: cp infra/homolog/.env_hml.example .env_hml"
  exit 1
fi

if ! command -v python3 >/dev/null; then
  echo "python3 é obrigatório"
  exit 1
fi

export AWS_PROFILE="${AWS_PROFILE:-datapeer}"

SECRET_JSON=$(python3 - "$ENV_FILE" <<'PY'
import json, re, sys

path = sys.argv[1]
data = {}
with open(path) as f:
    for line in f:
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        m = re.match(r"^([A-Z0-9_]+)=(.*)$", line)
        if not m:
            continue
        key, value = m.group(1), m.group(2)
        if value == "":
            print(f"Valor vazio para {key} em {path}", file=sys.stderr)
            sys.exit(1)
        data[key] = value

required = {
    "DATABASE_URL",
    "JWT_SECRET",
    "INSTAGRAM_CLIENT_ID",
    "INSTAGRAM_CLIENT_SECRET",
    "META_WEBHOOK_VERIFY_TOKEN",
}
missing = required - data.keys()
if missing:
    print(f"Chaves obrigatórias ausentes: {', '.join(sorted(missing))}", file=sys.stderr)
    sys.exit(1)

print(json.dumps(data))
PY
)

echo "Atualizando secret $SECRET_ID (região $AWS_REGION)..."
aws secretsmanager put-secret-value \
  --region "$AWS_REGION" \
  --secret-id "$SECRET_ID" \
  --secret-string "$SECRET_JSON" \
  --output text

echo "OK — secret atualizado."
