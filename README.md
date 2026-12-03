# Marido de Aluguel

Plataforma de serviços gerais construída com **TanStack Start**, **React 19** e **Supabase Cloud** (Supabase). Cada usuário recebe um workspace isolado, com itens, branding próprio e administração centralizada para super-admins.

Encontre o profissional ideal para sua casa.

> 🌎 i18n nativo em **PT-BR / EN / ES** · 🎨 Branding por tenant · 🔐 Isolamento por RLS + Edge Functions · ⚡ SSR no edge (Cloudflare Workers)

---

## Sumário

- [Visão geral](#visão-geral)
- [Arquitetura](#arquitetura)
- [Tecnologias](#tecnologias)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Fluxos principais](#fluxos-principais)
- [Como rodar localmente](#como-rodar-localmente)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Boas práticas e padrões](#boas-práticas-e-padrões)

---

## Visão geral

Workspace é um boilerplate de produto SaaS pronto para escalar:

- **Multi-tenant por design**: ao criar conta, o usuário gera um `tenant` próprio. Todo dado é fisicamente segregado por `tenant_id` no banco.
- **Zero acesso direto ao banco pelo cliente**: operações sensíveis passam **exclusivamente por Edge Functions** com verificação de JWT + checagem de tenant server-side.
- **White-label pronto**: cada tenant configura nome da empresa, logo e cor primária — aplicados em runtime via CSS variables.
- **Admin global**: o primeiro usuário cadastrado vira admin global automaticamente (advisory lock no Postgres garante atomicidade) e ganha acesso à console de plataforma (usuários, métricas, toggle de cadastro público).
- **Internacionalização real**: mensagens de UI e erros de backend traduzidas via códigos estáveis (`errors.<code>` → i18n) em 3 idiomas.

---

## Arquitetura

```mermaid
flowchart LR
  subgraph Client["Browser"]
    UI["React 19 + TanStack Router<br/>shadcn/ui + Tailwind v4<br/>i18next"]
  end

  subgraph Edge["Edge Runtime - Cloudflare Workers"]
    SSR["TanStack Start SSR"]
  end

  subgraph Cloud["Supabase Cloud (Supabase)"]
    Auth["Supabase Auth<br/>JWT + sessao"]
    EdgeFns["Edge Functions Deno<br/>items-* / users-* / profile-*<br/>admin-stats / branding..."]
    DB[("PostgreSQL<br/>RLS por tenant_id")]
    Storage["Storage<br/>avatars / tenant-logos"]
  end

  UI -- "supabase.functions.invoke()" --> EdgeFns
  UI -- "auth (login/signup)" --> Auth
  UI <-- "SSR HTML" --> SSR
  EdgeFns -- "service role + tenant guard" --> DB
  EdgeFns -- "valida JWT" --> Auth
  UI -- "upload assinado" --> Storage
  Storage -.-> DB
```

### Decisões técnicas

| Decisão | Por quê |
|---|---|
| **Edge Functions para tudo que muta dado** | Único lugar onde `service_role` é usado. Toda função valida JWT + resolve `tenant_id` server-side via `requireAuth()` (`supabase/functions/_shared/auth.ts`). O cliente nunca envia `tenant_id`. |
| **RLS + checagem em Edge Function** | Defesa em profundidade: mesmo que uma policy escape, a função filtra por `tenant_id` resolvido a partir do JWT. |
| **Roles em tabela separada (`user_roles`)** | Evita escalonamento de privilégio. Função `SECURITY DEFINER` `has_role()` consulta sem recursão de RLS. |
| **Erros padronizados `{ code, message, details }`** | Frontend traduz `code` via `errors.<code>` no i18n. Backend continua respondendo em PT como fallback humano. |
| **TanStack Start SSR no edge** | First paint rápido, SEO, hidratação React 19. Sem dependências Node-only no caminho do Worker. |
| **Tailwind v4 + design tokens em `oklch`** | Toda cor é semântica (`--primary`, `--accent`…) e o branding por tenant injeta `--primary` em runtime. |

---

## Tecnologias

**Frontend**
- React 19 · TypeScript 5.8 · Vite 7
- TanStack Router 1.x (file-based) + TanStack Start (SSR)
- TanStack Query 5
- Tailwind CSS v4 (config-less, `@import` em `src/styles.css`)
- shadcn/ui (Radix primitives) · lucide-react · sonner
- react-hook-form + zod
- i18next (pt-BR / en / es) com detecção automática

**Backend (Supabase Cloud / Supabase)**
- PostgreSQL com Row-Level Security
- Supabase Auth (email + senha)
- Supabase Storage (`avatars`, `tenant-logos`)
- Edge Functions em **Deno** (uma por operação)

**Infra**
- SSR e estáticos servidos em **Cloudflare Workers** (`wrangler.jsonc`)
- Build pipeline pelo plugin `@cloudflare/vite-plugin`
- Postbuild: `scripts/postbuild-spa-fallback.mjs` para deep links

---

## Estrutura de pastas

```
.
├── src/
│   ├── routes/                    # File-based routing (TanStack Router)
│   │   ├── __root.tsx             # Shell HTML, providers globais (i18n, theme, branding, auth)
│   │   ├── index.tsx              # Landing
│   │   ├── login.tsx · signup.tsx · reset-password.tsx
│   │   ├── _authenticated.tsx     # Layout protegido (sidebar + outlet)
│   │   ├── _authenticated.dashboard.tsx
│   │   ├── _authenticated.items.tsx
│   │   ├── _authenticated.profile.tsx
│   │   ├── _authenticated.settings.branding.tsx
│   │   ├── _authenticated.admin.users.tsx       # super-admin
│   │   └── _authenticated.admin.settings.tsx    # super-admin
│   │
│   ├── auth/AuthProvider.tsx      # Sessão Supabase + redirect de conta desativada
│   ├── branding/BrandingProvider.tsx  # Carrega logo/cor do tenant ativo
│   ├── components/
│   │   ├── ui/                    # shadcn/ui primitives
│   │   ├── items/                 # ItemDialog, DeleteItemDialog
│   │   ├── auth/                  # PasswordInput, HumanCheck…
│   │   └── cookie-consent/
│   ├── hooks/                     # useBreadcrumbs, use-mobile
│   ├── i18n/
│   │   ├── index.ts               # init i18next (detect + fallback pt-BR)
│   │   └── locales/{pt-BR,en,es}.json
│   ├── integrations/supabase/
│   │   ├── client.ts              # nao editar (auto-gerado)
│   │   └── types.ts               # tipos do schema (auto-gerado)
│   ├── lib/
│   │   ├── api.ts                 # callFn() — wrapper único de invoke()
│   │   ├── errors.ts              # translateError(payload) → i18n
│   │   ├── toast.ts               # apiToast.run/promise (sonner)
│   │   └── utils.ts · password.ts · color.ts · legal.ts
│   └── styles.css                 # design tokens, tailwind v4
│
├── supabase/
│   ├── config.toml                # nao editar manualmente
│   ├── migrations/                # versionadas pela plataforma
│   └── functions/
│       ├── _shared/auth.ts        # requireAuth() + errorResponse() padronizado
│       ├── items-{list,create,update,delete}/
│       ├── profile-update/
│       ├── users-{list,deactivate,promote-admin,me}/
│       ├── admin-stats/  ·  dashboard-stats/
│       ├── signup-validate/  ·  email-domain-check/
│       ├── account-status/   ·  accept-terms/
│       └── ...
│
├── public/.htaccess               # SPA fallback Apache (caso use)
├── scripts/postbuild-spa-fallback.mjs
├── wrangler.jsonc                 # Cloudflare Worker config
├── vite.config.ts
└── README.md
```

---

## Fluxos principais

### 1. Cadastro & criação de tenant

```mermaid
sequenceDiagram
    participant U as Usuario
    participant FE as Frontend
    participant SV as signup-validate (EF)
    participant Auth as Supabase Auth
    participant Trg as handle_new_user (trigger)

    U->>FE: preenche signup + captcha
    FE->>SV: callFn("signup-validate", {email, captcha})
    SV-->>FE: { ok } ou error.code = "auth.captchaWrong"
    FE->>Auth: supabase.auth.signUp()
    Auth->>Trg: novo auth.users
    Trg->>Trg: cria tenant + profile + role 'owner'
    Note over Trg: 1o usuario do sistema -> role 'admin' global<br/>(advisory lock garante atomicidade)
```

### 2. CRUD de itens (com isolamento por tenant)

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant EF as items-create (EF)
    participant Auth as requireAuth()
    participant DB as Postgres + RLS

    FE->>EF: callFn("items-create", {title, description})
    EF->>Auth: valida JWT, resolve tenant_id do profile
    Auth-->>EF: { userId, tenantId, admin (service-role client) }
    EF->>DB: INSERT ... tenant_id = auth.tenantId, created_by = auth.userId
    DB-->>EF: row
    EF-->>FE: { data, error: null }
    Note over FE: apiToast.run() exibe sucesso<br/>ou translateError(errorPayload)
```

### 3. Tradução de erros backend → UI

```mermaid
flowchart LR
    A[Edge Function] -- "errorResponse('items.titleRequired', 400)" --> B[callFn]
    B -- "FnResponse com errorPayload" --> C[Componente]
    C -- "translateError(errorPayload)" --> D{chave existe<br/>no locale?}
    D -- "sim" --> E[Mensagem traduzida]
    D -- "nao" --> F[Fallback: payload.message]
    E --> G[toast.error]
    F --> G
```

### 4. Branding white-label por tenant

1. `BrandingProvider` lê `tenants.primary_color` e `tenants.logo_url` do tenant ativo.
2. Injeta `--primary` (em `oklch`) na raiz do documento.
3. Sidebar e botões absorvem a cor automaticamente via design tokens.
4. Owner edita em `/settings/branding`; mudanças propagam em tempo real.

---

## Como rodar localmente

> ⚠️ Este projeto roda **na Supabase Cloud**. Cliente Supabase, tipos do schema e `.env` são gerados automaticamente. Não edite `src/integrations/supabase/*` nem `supabase/migrations/`.

```bash
# 1. Instalar
bun install      # ou: npm install / pnpm install

# 2. Dev (Vite + TanStack Start SSR)
bun dev          # http://localhost:5173

# 3. Build de produção (target: Cloudflare Worker)
bun run build

# 4. Preview do build
bun run preview

# 5. Lint / format
bun run lint
bun run format
```

### Edge Functions

Edge Functions são **deployadas automaticamente** pela plataforma. Para inspecionar logs e invocar manualmente, use o painel da Supabase Cloud. Não há deploy manual.

---

## Variáveis de ambiente

Geradas automaticamente em `.env` pela integração com a Supabase Cloud — **não editar manualmente**.

| Variável | Onde usar | Conteúdo |
|---|---|---|
| `VITE_SUPABASE_URL` | Cliente | URL do projeto Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Cliente | Chave pública (anon) |
| `VITE_SUPABASE_PROJECT_ID` | Cliente | ID do projeto |

**Secrets server-side** (já configurados, disponíveis em Edge Functions via `Deno.env.get(...)`):

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` ⚠️ bypass RLS — **só dentro de Edge Function após `requireAuth()`**

---

## Boas práticas e padrões

### Segurança

- ❌ **Nunca** usar `supabase.from(...)` no cliente para mutações sensíveis. Sempre via Edge Function.
- ❌ **Nunca** confiar em `tenant_id` enviado pelo cliente — resolver server-side em `requireAuth()`.
- ✅ Roles em `user_roles` (tabela separada) + função `SECURITY DEFINER` `has_role()` para evitar recursão de RLS.
- ✅ Validar input em toda Edge Function (regex de UUID, `trim()`, limites de tamanho, allow-list de status).

### Erros & i18n

- Toda Edge Function retorna `errorResponse("namespace.codigo", status, "fallback PT")`.
- Frontend chama `translateError(res.errorPayload ?? res.error)` — busca `errors.namespace.codigo` no locale ativo.
- Se um novo `code` for criado no backend, adicionar a chave em **todos** os 3 locales.

### UI

- Usar **apenas** tokens semânticos do `src/styles.css` (`bg-background`, `text-foreground`, `bg-primary`…). Nada de `bg-white` / `text-black` em componentes.
- Toasts via `sonner` ou `apiToast.run()` (`src/lib/toast.ts`) — nunca `alert()`.
- Forms com `react-hook-form` + `zod`.

### Roteamento

- File-based em `src/routes/`. Layouts via prefixo (`_authenticated.tsx` agrupa rotas autenticadas).
- **Não editar** `src/routeTree.gen.ts` — auto-gerado.
- Toda rota com loader deve definir `errorComponent` e `notFoundComponent`.

### Edge Functions — checklist obrigatório

```ts
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;   // 401/403 ja formatado

  // 1) parse JSON com try/catch -> http.invalidJson
  // 2) validar todos os campos (codigos: namespace.invalidX)
  // 3) usar auth.admin (service role) com .eq("tenant_id", auth.tenantId)
  // 4) jsonResponse({ data, error: null })
});
```

---


## 🔗 Links Úteis & Tutoriais

Preparamos alguns materiais para te ajudar na jornada:

- 📺 [Guia de Setup do Projeto](https://youtu.be/NYizwEbWlHA)
- ☁️ [Como criar seu Projeto no Supabase](https://youtu.be/12ZPw-NmhZg)
- 🚀 [Deploy Supabase via CLI (Vídeo)](https://youtu.be/YTH2m8o7XOg)
- 📑 [Guia de Deploy (Documentação)](https://deploysupabaseviacli.lovable.app)

---

## 🌐 Compatibilidade de Hospedagem

O Quiz Builder foi desenvolvido para ser flexível e rodar em qualquer lugar:

- 🚀 **Vercel / Netlify / Cloudflare Pages:** Deploy otimizado.
- 💻 **Hospedagem Compartilhada:** Compatível (via Apache/cPanel).
- ☁️ **VPS:** Performance máxima.

---

## 🛠️ Configuração Local

1.  **Variáveis de Ambiente:**
    Crie/Configure o arquivo `.env`:

    ```env
    VITE_SUPABASE_PROJECT_ID=
    VITE_SUPABASE_PUBLISHABLE_KEY=
    VITE_SUPABASE_URL=
    ```

2.  **Supabase:**
    Configure o arquivo `config.toml` com o `project_id` do seu projeto.

3.  **Instalação:**
    ```bash
    npm install
    npm run dev
    ```

---

## Desabilitar verificação de e-mail no Supabase

Para desabilitar a verificação de e-mail no Supabase, siga os passos abaixo:

1. Acesse o dashboard do Supabase
2. Clique em Authentication
3. Clique em Settings
4. Desabilite a opção "Require email confirmation"

## 📦 Deploy

Para deploy em produção, recomendamos o uso do **Deploy Manager Pro** ou a integração nativa do Supabase CLI para uma experiência simplificada e segura.

<p align="center">
  Desenvolvido por <a href="https://afcode.com.br">afcode</a> com ❤️ para serviços gerais.