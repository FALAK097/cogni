# Cogni Engineering Guide

This file is the source of truth for the project layout, database schema management, and implementation rules.

## Core Architecture

Cogni is a **TanStack Start** full-stack application compiled with **Vite 8** and **`@cloudflare/vite-plugin`** directly into a single native **Cloudflare Worker** (`src/server.ts`).

```text
Customer website
  -> <5KB Shadow DOM loader (`public/loader.js`)
  -> Isolated React iframe (`/embed/$publicKey`)
  -> TanStack Start native Cloudflare Worker (`src/server.ts`)
       -> D1 (Drizzle ORM) + R2 + Queues + Workflows + Vectorize + Workers AI + Durable Objects
       -> Agency & Client Dashboard (Inbox, Leads, Agent, Knowledge, Integrations, Insights)
```

- **Public routes (only)**: `/`, `/sign-in`, `/sign-up`, `/privacy-policy`, `/terms`, `/invite/$token`, `/demo/$slug`, `/embed/$publicKey`. No public docs, changelog, or support portal.
- **AI providers**: **OpenAI** (`gpt-6-luna` primary with prompt caching) and **OpenRouter** (`openrouter/free` fallback). No Google/Gemini dependencies.
- **Globalized**: No country-specific locales, timezones, or phone regexes (`Intl.DateTimeFormat`, `libphonenumber-js/min` E.164, Cloudflare `cf.country`).

## Relational Database Schema Invariants

- Local development uses **Cloudflare D1 local** (via `@cloudflare/vite-plugin` / Wrangler) and `node:sqlite` for CLI helpers. Production uses **Cloudflare D1** (`cogni-db`) bound as `env.DB`.
- **WorkspaceMember**: Connects users to workspaces.
- **Widget**: Authorized domains are stored as a JSON string array directly in `Widget.authorizedDomains` (no separate relation model).
- **Conversation**: Message history is stored as a JSON string array in `Conversation.messages` (no separate `Message` table).
- **Attachment**: Attached files are linked directly to `Conversation` via `conversationId`.
- **FTS5**: `document_chunk_fts` mirrors `document_chunk` for hybrid retrieval; `document_chunk` remains the canonical relational table.

### Changing the Schema

1. Edit `src/lib/db/schema.ts` (and `src/lib/db/relations.ts` if adding relations).
2. Run `pnpm db:generate --name <name>` to generate SQL in `drizzle/`.
3. Run `pnpm db:migrate:local` for local Wrangler D1 state and `pnpm db:migrate:remote` for production Cloudflare D1 (`cogni-db`).

## Repository Structure

```text
src/
├── server.ts        # Native Cloudflare Worker entrypoint (fetch, queue, scheduled, DO, Workflows)
├── router.tsx       # TanStack Router + TanStack Query setup
├── routes/          # TanStack Start file routes (public, _app/*, api/*)
├── styles/          # Tailwind v4 design system tokens (`app.css`)
├── components/      # Shared UI (brand mascot, Winkfold avatar wrapper, shadcn Base UI primitives)
├── features/        # Feature modules: auth, widget, knowledge, integrations, conversations, workspace, demo-requests
├── hooks/           # Custom React hooks
└── lib/             # Shared clients: Drizzle D1, Better Auth, AI router, R2, rate limiting, brand constants
```

## Implementation Rules

1. **Type Safety**: Maintain absolute type safety (no `any` or unchecked `undefined`).
2. **Stateless Servers**: Do not depend on in-memory state across requests; read bindings directly from `cloudflare:workers` `env`.
3. **Multi-tenancy**: Every database query, Vectorize namespace, R2 prefix, and Composio entity must be scoped and checked against verified `workspaceId` membership.
4. **Authentication**: Better Auth with Google OAuth plus email/password, email-OTP verification on signup, email-OTP password reset, and Account security settings. Auth emails send through the Cloudflare Email Sending `EMAIL` binding using `AUTH_EMAIL_FROM`; `ADMIN_ALLOWLIST_EMAILS` remains for admin-only capabilities, not signup gating.
5. **Code Style**: Format using Oxfmt (`pnpm fmt`) and lint using Oxlint (`pnpm lint`). Check types via `pnpm typecheck`.
6. **Commit Messages**: All git commits must adhere to the [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) format (checked via commitlint).
7. **Unit Tests**: Do not write or add unit tests. Preserve relevant existing checks and use build/typecheck/lint/smoke verification.

## UI/UX Design Rules (Non-Negotiable Across Every Phase)

- **No heavy cards**: Avoid boxed card wrappers, drop shadows, dashed boxes, and card trios. Separate sections and panes through calm tonal surface shifts (`#F5F4F1` rail, `#FAF9F6` subtle list/inspector, `#FFFFFF` primary canvas) and whitespace.
- **No border usage**: Do not put borders around containers, cards, nav items, list rows, tabs, tags, buttons, or panels. Inputs use a soft tonal fill (`bg-muted`) with a `focus-visible` ring instead of box borders.
- **No gradients**: Strictly flat solid colors only (no `linear-gradient`, `radial-gradient`, or dot/grain gradient backgrounds).
- **No helper text**: No verbose explanatory paragraphs under headings, no eyebrows, no `01/02/03` decorative numbers, no "Phase X" UI narration, no redundant empty-state essays. Let concise labels and direct controls speak for themselves.
- **No background behind icons**: Render single-color icons directly on the surface without colored squares, circles, pills, or bordered tiles behind them.
- **Mobile-first & accessible**: Design from `390px` up (`min-h-11` / 44px touch targets on mobile, `text-base` inputs on mobile to prevent iOS zoom, semantic landmarks, keyboard navigation, `focus-visible` rings, `prefers-reduced-motion` support).
- **Motion discipline**: Never use `transition-all`; specify exact properties (`transition-[transform,background-color,color,opacity] duration-150 ease-out`), subtle `active:scale-[0.97]` press feedback on buttons, and zero animation on high-frequency keyboard actions.

## Cloudflare Worker performance invariants (2027-01)

- `src/lib/env/server.ts`: validated env is cached per Worker env object in a WeakMap. Keep reads going through the `env` proxy; do not re-run the Zod schema per property access. When adding an env var, add it to the schema; Node-only scripts without a Worker env intentionally validate uncached.
- `src/lib/auth/server.ts`: `getAuth()` returns a cached Better Auth instance per Worker env/baseURL and `session.cookieCache` is enabled for 300 s. Do not call `createAuth()` directly in request paths. `src/lib/auth/dashboard-context.ts` memoises `requireAuth`/`requireDashboardContext` per request `Headers` object (failed promises evicted) so `_app.tsx` beforeLoad and page loaders share one session/workspace/entitlement resolution; keep request-scoped semantics when changing auth flows.
- `src/features/mcp/server/protocol.ts`: MCP tool descriptors are computed once at module scope (`TOOL_DESCRIPTORS`); add new tools to the shared catalog so the cached `tools/list` includes them. `src/features/mcp/server/tokens.ts` throttles `lastUsedAt` writes to once per 60 s.
- `src/routes/api/widget.$publicKey.config.ts`: GET config is cached in `caches.default` for up to 300 s per embedding host; only 200 non-preview responses are cached, CORS is re-applied per request, and `recordInstallationSignal` only runs on cache misses/POST. Domain or plan revocation can lag up to 5 min.
- Heavy optional modules must stay lazily imported: `@aws-sdk/client-s3` (`src/lib/cloudflare/r2.ts`), `unpdf`/`extract-pdf.ts` (`src/features/knowledge/server/extract.ts`), `@composio/core` (`src/features/integrations/server/composio-connections.ts`; `createComposioClient` is async and call sites await it), and `widget-agent-tools` (`src/features/widget/server/widget-agent.ts`, only when `allowActions` is true). A static import back into the Worker graph will show up as a larger main Worker bundle.
- Verify with `pnpm lint`, `pnpm typecheck`, `pnpm fmt:check`, `pnpm build` (no unit tests per rule 7).
