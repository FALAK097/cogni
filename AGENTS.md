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

- **Public routes (only)**: `/`, `/sign-in`, `/privacy-policy`, `/terms`, `/invite/$token`, `/demo/$slug`, `/embed/$publicKey`. No public docs, changelog, support portal, self-serve sign-up, or billing.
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
