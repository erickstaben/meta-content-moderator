# Design System — Monitoria

**Versão:** 0.1 (fundação)
**Stack alvo:** Vite + React 19 + TypeScript + Tailwind CSS + shadcn/ui
**Status:** fundação aplicada (v0.2) — Tailwind + shadcn, Shell, Login e Fila migrados

---

## 1. Produto (norte)

**Monitoria** é o control plane de marcas que monitoram conteúdo publicado por
terceiros licenciados (consultores, influenciadores, parceiros) em redes sociais.

- Hoje: Instagram / Meta
- Depois: TikTok, YouTube, LinkedIn, etc. — a UI **não** deve amarrar copy nem
  estrutura a uma única rede

O usuário principal do dashboard é **ops / tenant admin**: ver o que entrou,
o que está na fila, o que falhou na análise e o que violou regra.

O onboarding do licenciado (OAuth) é **público, curto e bem feito** — não é o
centro do produto.

---

## 2. Identidade

### 2.1 Nome e voz

| | |
|--|--|
| Nome | **Monitoria** |
| Tom | Calmo, preciso, operacional. Sem hype de “AI”. |
| Copy | pt-BR. Preferir “conteúdo”, “fila”, “alerta”, “licenciado”, “rede”. |
| Evitar | “Downloader”, “consultores” (legado), jargão de marketing |

### 2.2 Logo

Arquivos em [`src/assets/brand/`](../src/assets/brand/):

| Arquivo | Uso |
|---------|-----|
| `mark.svg` | Ícone (favicon, app icon) — `currentColor` |
| `mark-on-dark.svg` | Ícone na sidebar escura |
| `logo.svg` | Wordmark + mark (login, docs) |

**Conceito do mark:** frame de conteúdo (mídia publicada) + arcos laterais
(radar/vigilância) + ponto central (sinal detectado). Simples, legível em 16px.

**Regras**

- Não distorcer; manter padding mínimo de ~1/8 da altura
- Em fundo claro: mark em ink (`#0B1F1A`), ponto em teal (`#0F766E`)
- Em fundo escuro: mark em `#F4F7F6`, ponto em teal claro (`#2DD4BF`)
- Não usar o logo com glow, sombra colorida ou sobre foto busy

### 2.3 Tipografia

| Papel | Família | Por quê |
|-------|---------|---------|
| UI / body | **DM Sans** | Geométrica, legível em densidades de ops |
| Display (opcional) | **DM Sans** semibold | Um só família evita ruído; escala tipográfica faz o hero |

Fallbacks: `system-ui, Segoe UI, sans-serif`.

Escala sugerida (Tailwind):

| Token | Size / line | Uso |
|-------|-------------|-----|
| `text-xs` | 12 / 16 | Meta, badges |
| `text-sm` | 14 / 20 | Tabelas, forms |
| `text-base` | 16 / 24 | Body |
| `text-lg` | 18 / 28 | Subtítulos |
| `text-xl` | 20 / 28 | Page titles |
| `text-2xl` | 24 / 32 | Hero login / métricas grandes |

### 2.4 Paleta

Direção: **ink + teal de vigilância + âmbar de atenção**. Longe do azul
genérico SaaS e do “AI purple”.

| Token | Hex | Papel |
|-------|-----|-------|
| `ink` | `#0B1F1A` | Texto forte, sidebar, logo |
| `ink-muted` | `#3D524C` | Texto secundário |
| `ink-subtle` | `#6B7F79` | Placeholders, meta |
| `canvas` | `#F3F6F5` | Fundo da app |
| `surface` | `#FFFFFF` | Cards, painéis |
| `surface-muted` | `#E8EEEC` | Rows hover, chips neutros |
| `border` | `#D5DEDB` | Divisores |
| `teal` | `#0F766E` | Primary / ações / “sistema ativo” |
| `teal-hover` | `#0D9488` | Hover |
| `teal-soft` | `#CCFBF1` | Soft bg primary |
| `teal-signal` | `#2DD4BF` | Accent em dark / foco |
| `amber` | `#B45309` | Warning / prioridade alta |
| `amber-soft` | `#FEF3C7` | Soft warning |
| `danger` | `#C2410C` | FAIL / erro (coral-terra, não neon) |
| `danger-soft` | `#FFEDD5` | Soft danger |
| `success` | `#047857` | PASS / ok |
| `success-soft` | `#D1FAE5` | Soft success |

**Tokens de domínio** (obrigatórios no DS):

| Token | Uso |
|-------|-----|
| `verdict-pass` | `success` |
| `verdict-fail` | `danger` |
| `verdict-inconclusive` | `ink-subtle` |
| `severity-critical` | `#9F1239` |
| `severity-high` | `danger` |
| `severity-medium` | `amber` |
| `severity-low` | `ink-muted` |
| `job-queued` | `ink-subtle` |
| `job-running` | `teal` |
| `job-succeeded` | `success` |
| `job-failed` | `danger` |
| `job-canceled` | `ink-muted` |
| `platform-instagram` | `#E1306C` (só no badge da rede) |
| `platform-generic` | `ink-muted` (placeholder até cada rede) |

### 2.5 Atmosfera

- Fundo `canvas` com **gradiente radial muito suave** no canto superior (teal 4–6% opacity) — presença sem “dashboard flat”
- Sidebar `ink` sólida; conteúdo light
- Sem cards empilhados no hero; cards só onde há interação/agrupamento real
- Motion: 150–200ms ease em hover/focus; skeleton pulse na fila

### 2.6 Do / Don't

| Do | Don't |
|----|-------|
| Status coloridos só em badges/métricas | Colorir tabelas inteiras |
| Uma ação primária teal por viewport | Vários CTAs primary competindo |
| Platform badge discreto | Assumir Instagram no título da página |
| Empty states com uma ação | Empty states decorativos sem path |
| Densidade alta na Fila | Cards gigantes para cada job |

---

## 3. Componentes (alvo)

### 3.1 Primitivas (shadcn + tokens)

Button, Input, Textarea, Select, Checkbox, Label, Dialog, DropdownMenu,
Tabs, Toast, Tooltip, Badge, Table, Skeleton, Pagination, Separator.

### 3.2 Produto (nossos)

| Componente | Responsabilidade |
|------------|------------------|
| `BrandMark` / `BrandLogo` | Logo SVG |
| `AppShell` | Sidebar + topbar + tenant slug |
| `PageHeader` | Título + descrição + actions |
| `MetricStrip` | 3–5 KPIs numa faixa (não grid de cards soltos) |
| `StatusBadge` | Tom genérico |
| `VerdictBadge` | PASS / FAIL / INCONCLUSIVE |
| `SeverityBadge` | CRITICAL…LOW |
| `JobStatusBadge` | QUEUED…CANCELED (contrato Engine) |
| `PlatformBadge` | Rede social (extensível) |
| `MediaThumb` | Preview VIDEO/IMAGE/CAROUSEL |
| `QueueToolbar` | Filtros + ações da fila |
| `EmptyState` | Título + 1 frase + CTA |

---

## 4. Acessibilidade e i18n

- Foco visível teal; contraste WCAG AA em texto
- `lang="pt-BR"` no `index.html`
- Ícones Lucide com `aria-hidden` quando há label

---

## 5. Migração técnica

| Fase | Estado |
|------|--------|
| Stack (TS + Tailwind + shadcn) | Concluído |
| Tokens Monitoria + DM Sans | Concluído |
| Shell + Login | Concluído |
| Fila (via `/api/processing` BFF → Engine) | Concluído |
| Conteúdos, Alertas, Licenciados, Connect | Pendente |

Stack: Vite + React 19 + TypeScript (`allowJs`) + Tailwind 3 + shadcn/ui (componentes em `src/components/ui/`).

Próximo: migrar Conteúdos e Alertas usando `VerdictBadge`, `SeverityBadge`, `PageHeader`, `MetricStrip`.

Detalhe de módulos: [`FRONTEND_MODULES.md`](./FRONTEND_MODULES.md).
