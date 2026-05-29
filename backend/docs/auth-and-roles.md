# Autenticação e papéis (modelo B)

## Negócio

Somos o **provider** de monitoria automatizada de posts de pessoas associadas a uma marca.

| Ator | Papel na plataforma | O que faz |
|------|---------------------|-----------|
| **Nós (provider)** | `SUPER_ADMIN` | Operação cross-tenant: tenants, limites, suporte |
| **Cliente (marca/franquia)** | `TENANT_ADMIN` | Gere o tenant: perfis licenciados, convites, análises, estatísticas |
| **Terceiro (influenciador/consultor)** | `INSTAGRAM_USER` (opcional) | Autoriza o Instagram **uma vez** via convite; não gere a plataforma |

O **login da plataforma** (email/senha → JWT) é só para `SUPER_ADMIN` e `TENANT_ADMIN`.

O **OAuth Instagram** não é login da plataforma: é o passo em que o terceiro **liga** a conta ao `LicensedProfile` criado pelo tenant admin.

## Entidades

- **Tenant** — cliente (marca)
- **User** — conta na plataforma (`role` + `tenantId` opcional)
- **LicensedProfile** — terceiro cadastrado para monitoria (antes “consultant” no código legado)
- **ProfileInvite** — link único para o terceiro autorizar o Instagram
- **SocialConnection** — token Instagram long-lived ligado ao perfil

## Fluxos

### 1. Tenant admin entra na plataforma

```
POST /auth/login { email, password }
  → JWT { userId, role: TENANT_ADMIN, tenantId, email }

GET /auth/session
  → dados do utilizador + tenant (sem “needsInstagramAuth” no admin)
```

### 2. Tenant admin cadastra terceiro e envia convite

```
POST /api/licensed-profiles { displayName, inviteeEmail? }
  → LicensedProfile + ProfileInvite (token)

Resposta inclui inviteUrl para enviar ao terceiro (email, WhatsApp, etc.)
```

### 3. Terceiro autoriza Instagram (sem login na plataforma)

```
GET /connect?invite=<token>   (frontend)
  → redireciona para Meta OAuth com state=<token>

GET /auth/instagram/callback?code=...&state=<token>   (backend)
  → valida convite, grava SocialConnection, marca convite COMPLETED
  → redireciona para /connect/success (sem JWT de plataforma)
```

### 4. Super admin

- `tenantId` null no JWT
- Escolhe tenant via `X-Tenant-Slug` ou UI de impersonação (futuro)

## O que não fazer

- Usar OAuth Instagram como login do tenant admin
- Emitir JWT de plataforma no callback Instagram para terceiros (salvo login explícito futuro)
- Misturar `consultantId` no JWT com identidade de `User`

## Código legado

Módulos `consultants/*` mapeiam `LicensedProfile` + `SocialConnection`. Renomeação para `licensed-profiles` está prevista; o contrato de negócio acima é a fonte de verdade.
