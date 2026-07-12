# Frontend — Arquitetura de informação e esboço dos módulos

**Versão:** 0.1  
**Companheiro:** [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md)  
**Contrato de fila:** [`../../backend/docs/video-processing-queue-api.md`](../../backend/docs/video-processing-queue-api.md)

Objetivo: cada módulo ter **um job claro**, layout previsível e extensão
multi-rede sem “puxadinho”. Ops/Fila é o centro; onboarding de licenciado é
simples e polido.

---

## 0. Mapa da aplicação

```mermaid
flowchart TB
  subgraph public [Público]
    Login[Login]
    Connect[Connect OAuth]
  end

  subgraph shell [AppShell]
    Overview[Visão geral]
    subgraph mon [Monitorização]
      Profiles[Licenciados]
      Contents[Conteúdos]
      Alerts[Alertas]
    end
    subgraph ops [Operações]
      Ingestion[Ingestão]
      Queue[Fila]
    end
    subgraph cfg [Configuração]
      Rules[Regras]
      Usage[Utilização]
      Settings[Definições]
    end
    Admin[Consola provider]
  end

  Login --> Overview
  Connect -.-> Profiles
  Overview --> Queue
  Overview --> Alerts
  Ingestion --> Queue
  Queue --> Contents
  Contents --> Alerts
```

### Hierarquia de importância (produto)

1. **Fila** + **Alertas** + **Conteúdos** — dia a dia ops  
2. **Licenciados** — cadastro/convite (simples)  
3. **Ingestão / Regras / Utilização / Definições** — suporte  
4. **Consola provider** — SUPER_ADMIN  

### Layout padrão de página (dashboard)

```
┌─ PageHeader: título · 1 frase · ações ─────────────────────┐
│  [MetricStrip opcional — 3 a 5 KPIs numa faixa]             │
│  [Toolbar: busca / filtros / segmentação]                  │
│  [Primary surface: tabela OU detalhe em split]             │
│  [Empty / Error / Loading nos mesmos slots]                │
└────────────────────────────────────────────────────────────┘
```

Regra: **não** encher a primeira dobra com 8 cards. Métricas numa faixa;
trabalho real logo abaixo.

---

## 1. Shell

**Job:** orientar, mostrar contexto (tenant + papel), atalho Ctrl+K.

| Zona | Conteúdo |
|------|----------|
| Brand | `mark-on-dark` + “Monitoria” |
| Contexto | slug do tenant (não “Instagram”) |
| Nav | seções abaixo |
| Topbar | breadcrumb · Ctrl+K · badge de papel |
| Footer | email · sair |

**Nav alvo**

| Seção | Itens |
|-------|-------|
| — | Visão geral |
| Monitorização | Licenciados · Conteúdos · Alertas |
| Operações | Ingestão · **Fila** |
| Configuração | Regras · Utilização · Definições |
| (SUPER) | Consola provider |

**Multi-rede:** filtro global opcional no futuro (`Todas as redes` / Instagram / …)
na topbar — **não** criar um item de nav por rede.

---

## 2. Login (público)

**Job:** autenticar TENANT_ADMIN / SUPER_ADMIN.

```
┌─────────────────────────────────────────┐
│  [atmosfera canvas + mark]              │
│                                         │
│         Monitoria                       │
│         Acesso da marca                 │
│                                         │
│         Email                           │
│         Senha                           │
│         [ Entrar ]                      │
└─────────────────────────────────────────┘
```

Uma coluna, logo hero-level, zero “cards” decorativos. Sem credenciais
pré-preenchidas em produção.

---

## 3. Connect (público — onboarding licenciado)

**Job:** terceiro autoriza a rede via convite. Fluxo **linear de 3 estados**.

1. `/connect?invite=` — preview do convite (tenant + nome do perfil) + CTA
   “Autorizar [Rede]”
2. `/connect/success` — confirmação + username
3. `/connect/error` — motivo legível + “pedir novo convite”

**Simples e bem feito:** tipografia clara, PlatformBadge, sem dashboard.
Quando houver TikTok etc., o mesmo fluxo muda só o provider OAuth e o badge.

---

## 4. Visão geral

**Job:** “o que precisa da minha atenção agora?”

| Bloco | Conteúdo |
|-------|----------|
| MetricStrip | Licenciados ativos · Jobs em fila · Failures 24h · Alertas abertos |
| Atenção | Lista curta: jobs FAILED, alertas CRITICAL/HIGH (máx 5 cada) |
| Atalhos | Sincronizar ingestão · Abrir fila · Novo licenciado |

Não é um painel de 12 widgets. Se não há atenção → empty positivo
(“Nada pendente”).

---

## 5. Licenciados (simples)

**Job:** cadastrar quem será monitorado e gerar convite.

### Lista `/dashboard/profiles`

```
PageHeader: Licenciados · “Perfis autorizados a representar a marca”
[ Novo licenciado ]

Toolbar: busca · filtro status (ativo / desativado / sem conexão)

Tabela:
  Nome · Rede(s) · Estado conexão · Última sync · Alertas · ⋯
```

### Criar (modal curto)

1. Nome de exibição  
2. Email do convite (opcional)  
3. → gera link · copiar · fechar  

Sem wizard de 5 passos.

### Detalhe `/dashboard/profiles/:id`

Tabs mínimas:

| Tab | Conteúdo |
|-----|----------|
| Visão | KPIs + estado da conexão |
| Conteúdos | posts ingeridos (link para Conteúdos filtrado) |
| Convites | status · copiar · reenviar |
| Conexão | rede · username · token expiry · “sincronizar” |

**Futuro multi-rede:** tab Conexão vira lista de `SocialConnection[]` com
“Adicionar rede”.

---

## 6. Conteúdos

**Job:** inventário do que já foi ingerido + veredito.

```
Toolbar: busca · rede · veredito · tipo (VIDEO/IMAGE/CAROUSEL) · período

Tabela:
  [thumb] · Rede · Tipo · Licenciado · Veredito · Analisado em · →
```

**Drawer/detalhe:** MediaThumb · caption · VerdictBadge · summary · evidence
(lista de regras matched) · link para job na Fila · alertas ligados.

Alinhado ao callback `job.succeeded` do contrato (`verdict`, `severity`,
`summary`, `evidence`).

---

## 7. Alertas

**Job:** triage de violações.

```
MetricStrip: Abertos · CRITICAL · Não entregues (webhook)

Filtros: severity · deliveryStatus · licenciado · período

Tabela:
  Severity · Título · Licenciado · Conteúdo · Entrega · Quando · →
```

Ações: abrir conteúdo · marcar tratado _(futuro)_ · reenviar webhook _(futuro)_.

Densidade alta; cor só no SeverityBadge.

---

## 8. Ingestão

**Job:** “o que a Meta/rede mandou ou sincronizamos?” — **não** confundir com a
fila de análise.

```
[ Sincronizar agora ]

Tabela de eventos:
  Fonte (webhook/sync) · Status · Media ID · Perfil · Recebido
```

CTA principal leva para a Fila se houver backlog de preparação/análise.

---

## 9. Fila (módulo central — ops)

**Job:** operar o pipeline de análise contra o Processing Engine
(CRUD + observação). Estados do contrato: `QUEUED` · `RUNNING` · `SUCCEEDED` ·
`FAILED` · `CANCELED`.

### Layout

```
┌─ Fila de análise ──────────────────────────────────────────┐
│ Processamento de conteúdo pelo motor de análise            │
│                              [ Atualizar ] [ Stats ]       │
├─ MetricStrip ──────────────────────────────────────────────┤
│  Queued · Running · Capacidade · Failed 24h · Latência p50 │
├─ Toolbar ──────────────────────────────────────────────────┤
│  status[] · tenant(só SUPER) · prioridade · busca queueJob │
│  · “Só retryable”                                          │
├─ Tabela densa ─────────────────────────────────────────────┤
│  Status · Prioridade · Rede · Tipo · Licenciado ·          │
│  Enfileirado · Attempts · ⋯ (priorizar / cancelar / ver)    │
└────────────────────────────────────────────────────────────┘
```

### Painel lateral (seleção de linha)

| Campo | Origem |
|-------|--------|
| `engineJobId` / `queueJobId` | Engine + Moderator |
| Status + attempts | `GET /v1/jobs/{id}` |
| Timings | enqueued / started / finished |
| Erro | `job.failed` data |
| Ações | PATCH priority · cancel · abrir conteúdo |

### Ações (contrato)

| Ação UI | API Engine |
|---------|------------|
| Enfileirar (interno pós-prep) | `POST /v1/jobs` |
| Re-priorizar | `PATCH /v1/jobs/{id}` |
| Cancelar | `POST /v1/jobs/{id}/cancel` |
| Stats | `GET /v1/queue/stats` |
| Reconciliar (TTL 30min) | cron Moderator + `GET` |

### Estados vazios / erro

- Fila vazia: “Nenhum job — a ingestão alimenta esta fila”
- Engine indisponível: banner danger + retry (não tabela quebrada)
- Job FAILED: CTA “ver erro” no drawer

### O que **não** vai nesta página

- Editor de regras  
- Lista de eventos brutos de webhook (fica em Ingestão)  
- Billing  

---

## 10. Regras

**Job:** definir o ruleSet embutido no job enviado ao Engine.

```
Lista de rule sets: nome · version · #regras · Ativo?
[ Novo rule set ]

Editor (modal/página):
  Nome
  Linhas: code · description · severity
  [ Ativar ] [ Guardar ]
```

Copy: “Estas regras vão no payload de cada job de análise.”  
Só um set ativo por tenant.

---

## 11. Utilização (billing)

**Job:** transparência de custo/uso do mês.

MetricStrip: custo estimado · jobs de análise · media prep  
Tabela: resourceType · qty · unit · total  

Read-only. Sem checkout.

---

## 12. Definições

**Job:** notificações do tenant.

- Tenant name/slug (read-only)  
- Toggle alertas · webhook URL · email  

Form com primitivas do DS (não inputs soltos).

---

## 13. Consola provider (SUPER_ADMIN)

**Job:** saúde multi-tenant.

MetricStrip: tenants · users · profiles · alertas pendentes  
Tabela: slug · name · profiles · events · circuit breaker  

Futuro: seletor de tenant (impersonação) na topbar.

---

## 14. Modelo mental multi-rede

| Conceito UI | Hoje | Depois |
|-------------|------|--------|
| `PlatformBadge` | Instagram | + TikTok, YouTube… |
| Conexão | 1 por perfil | N por perfil |
| Filtros | opcional | rede em Conteúdos / Fila / Ingestão |
| Connect | OAuth Instagram | provider param |

Nunca hardcodar “Instagram” em `PageHeader` ou nav.

---

## 15. Ordem de implementação sugerida

| # | Entrega | Resultado |
|---|---------|-----------|
| 1 | Tokens + Tailwind/shadcn + BrandMark + Shell + Login | Identidade viva |
| 2 | **Fila** (layout + badges + drawer + API client stub) | Ops usável |
| 3 | Conteúdos + Alertas | Loop veredito → alerta |
| 4 | Licenciados (lista + modal convite + connect polish) | Onboarding simples |
| 5 | Ingestão · Regras · Utilização · Definições · Admin | Paridade |
| 6 | TypeScript estrito + remover kit legado | Limpeza |

---

## 16. Critérios “não parece puxadinho”

- [ ] Toda página segue PageHeader → MetricStrip? → Toolbar → Surface  
- [ ] Status só via badges de domínio  
- [ ] Fila é a página mais densa e completa  
- [ ] Connect/Login usam a mesma marca e paleta  
- [ ] Nenhuma página depende de CSS paralelo com azul `#2563eb` / `#0f7bf7`  
- [ ] Copy e filtros prontos para `platform` sem refactor de IA  
