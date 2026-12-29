# Cogni

Private agency platform for building, previewing, and operating branded AI customer support and lead-capture agents for local home-service businesses (roofing, HVAC, plumbing, electrical, and general trades).

Cogni is a single native **Cloudflare Worker** built with **TanStack Start**, **Vite 8**, **`@cloudflare/vite-plugin`**, **Drizzle ORM + D1**, **R2**, **Workers AI + Vectorize**, **Durable Objects**, **Queues**, and **Workflows**. The dashboard UI uses **Base UI**, **shadcn** primitives, **Hugeicons**, **Winkfold** avatars, and **OpenUI** cards.

## Brand & UI

Cogni uses an original identity: midnight ink (`#121A36`), cobalt signal (`#2F4BFF`), apricot warmth (`#FF8A4C`), and pure white surfaces (`#FFFFFF`) with neutral gray controls (`#F4F4F4`). The original **Spark** mascot (`src/components/brand/cogni-mascot.tsx`) is an apricot four-point thought spark with cobalt eyes and a tiny orbiting satellite. Landing, sign-in, onboarding, widget, and dashboard surfaces share the same flat, borderless, shadow-free tonal system.

## Product Surfaces

- `/` — Original landing page covering what Cogni is, the operational problem it solves, how it works, interactive product tour, trades, features, agency workflow, trust, FAQ, contact form, and demo request dialog
- `/sign-in` — Split-screen sign-in with Google OAuth on the left (dev email/password in development only) and an original branded illustration on the right; redirects to `/onboarding`
- `/onboarding` — Guided admin onboarding wizard: website URL, business name, trade, optional documents → live crawl/build progress → ready review with demo link → publish and embed snippet; `?new=1` starts a fresh agent
- `/agency` — Client directory, inline URL-first onboarding, and a Guided setup entry point: paste a business website, optionally attach up to 3 documents, and watch the crawl/extract/index/QA build progress
- `/inbox` — Three-pane live support inbox with bulk actions, `Cmd/Ctrl+K` command palette, keyboard shortcuts/help, labels, saved views, assignment, snooze, macros/saved replies, slash commands, internal notes, AI takeover, and mobile drill-down
- `/leads` — Lead CRM with search/filter, CSV import, CSV export, lead detail editing, custom fields/tags/notes, and lead merge
- `/agent` — Agent Studio: identity, appearance, visitor intake, authorized domains, publish, live playground, embed snippet, and preview/demo links
- `/knowledge` — Website, uploaded document, text, and Q&A knowledge management with hybrid indexing
- `/integrations` — Composio action packs, signed outbound webhooks, and per-tool policies
- `/insights` — Conversation analytics, AI answer feedback, post-conversation CSAT (average, distribution, comments), top questions, sources, and unanswered-question knowledge gaps
- `/settings` — Workspace profile, availability and after-hours auto-reply, team members/invites, saved replies (macros), and automation rules
- `/demo/$slug` — Zero-login personalized demo chat
- `/embed/$publicKey` — Isolated widget chat frame loaded by the ~5 KB `public/loader.js`
- `/privacy-policy`, `/terms`

## Support & Lead Features

- **Onboarding**: URL crawl via Cloudflare Browser Rendering (with safe HTML fetch fallback), brand extraction, chunking, knowledge indexing, starter Q&A generation, automatic demo workspace/widget creation, and optional PDF/DOCX/TXT attachments.
- **Inbox**: Real-time polling, filters, label filters, saved views, assignment, priority, snooze presets, AI pause/takeover, closing conversations, and macros that send a reply and apply actions (labels, priority, assignment, snooze, pause AI, close).
- **Automation rules**: Triggered on new message, new conversation, lead capture, or escalation; condition matching (message, priority, status, label, lead urgency/source/status, trade, first message, outside business hours) and 13 actions.
- **After-hours auto-reply**: Workspace business days/hours and timezone aware (including overnight windows), with an optional auto-reply message when outside hours.
- **Post-conversation CSAT**: Widget asks for a 1–5 rating and optional comment after a conversation closes; responses appear in Insights.
- **Widget chat**: Structured SSE (`meta`, `delta`, `handoff`, `done`, `error`) with Streamdown markdown, deterministic OpenUI trade cards, citations, answer feedback, visitor intake, lead capture, photo/PDF uploads, and non-destructive polling fallback.
- **Contact form + CRM**: The landing contact form and demo request flow deliver inquiries through the Waitlyze contact form (`https://waitlyze.com/f/cogni-contact`) and sync leads into Cairn CRM's `Cogni Inbound` list via the Composio MCP bridge (`CUSTOM_CAIRN_CRM_CRM_UPSERT_LEAD`). Submissions are rate-limited and degrade gracefully if one downstream is unavailable.

## Local Development

```bash
pnpm install
pnpm db:migrate:local
pnpm dev
```

The Vite Cloudflare plugin runs inside `workerd` with local D1/R2/Durable Objects/Workflows persisted under `.wrangler/state`.

Create `.dev.vars` (gitignored) with the secrets required by `cloudflare.config.ts`:

```dotenv
BETTER_AUTH_SECRET=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
OPENAI_API_KEY=...
OPENROUTER_API_KEY=...
CLOUDFLARE_ACCOUNT_ID=...
CLOUDFLARE_API_TOKEN=...
COMPOSIO_API_KEY=...
COMPOSIO_CONSUMER_API_KEY=...
COMPOSIO_WEBHOOK_SECRET=...
CRON_SECRET=...
RESEND_API_KEY=...
RESEND_FROM_EMAIL=...
RESEND_WEBHOOK_SECRET=...
INGESTION_SHARED_SECRET=...
```

`CLOUDFLARE_API_TOKEN` needs Browser Rendering permission for the onboarding crawler. `COMPOSIO_CONSUMER_API_KEY` is the Composio dashboard consumer API key used to sync contact-form leads into Cairn CRM through the Composio MCP endpoint. In development, email/password auth is enabled by default; production is locked to Google OAuth and the admin/invite allowlist. Register `http://localhost:3000/api/auth/callback/google` (dev) and `https://cogni.morrowoodstudio.dev/api/auth/callback/google` (production) as authorized redirect URIs on the Google OAuth client.

AI chat uses `OPENAI_API_KEY` (primary `gpt-6-luna` with prompt caching) and `OPENROUTER_API_KEY` (`openrouter/free` fallback).

## Database Changes

1. Edit `src/lib/db/schema.ts` (and `src/lib/db/relations.ts` if needed).
2. Run `pnpm db:generate --name <name>`.
3. Run `pnpm db:migrate:local` and `pnpm db:migrate:remote`.

## Verification

```bash
pnpm lint
pnpm typecheck
pnpm fmt:check
SKIP_ENV_VALIDATION=1 pnpm build
```

## Deploy

Production deploys build through the Cloudflare Vite plugin and upload the generated Worker output:

```bash
pnpm deploy   # cf deploy
```

Secrets live on the `cogni` Worker and are referenced by `cloudflare.config.ts`; none are committed. Bindings include D1 (`cogni-db`), R2 (`widget-prod-uploads`), Queue (`cogni-ingestion` + DLQ), Vectorize (`cogni-kb-vectors`), Durable Object (`ConversationRoomDO`), and Workflows (`cogni-onboarding-crawl`, `cogni-source-sync`).

## Embed Script

```html
<script src="https://cogni.morrowoodstudio.dev/loader.js" data-key="PUBLIC_KEY" async></script>
```

The loader mounts only a closed Shadow DOM launcher; the chat UI loads lazily inside a same-origin iframe. Domains must be authorized in Agent Studio and the widget published before the snippet loads.

## Architecture Notes

- Public routes: `/`, `/sign-in`, `/privacy-policy`, `/terms`, `/invite/$token`, `/demo/$slug`, `/embed/$publicKey`.
- Admin onboarding route: `/onboarding` (admin-only; returning admins with a live workspace go straight to `/inbox`, while `/onboarding?new=1` always opens the wizard).
- Production access is locked to `ADMIN_ALLOWLIST_EMAILS` (default `galafalak09@gmail.com`); invited clients are gated by `ALLOW_INVITED_CLIENT_LOGIN` and active workspace invites/memberships.
- Tenant isolation: every query is scoped by verified `workspaceId`; Vectorize namespaces and R2 prefixes are workspace-scoped.
- Hybrid retrieval: Vectorize semantic lane plus D1 FTS5 lexical lane fused with Reciprocal Rank Fusion and optional Workers AI reranking.
- UI rules: flat tonal surfaces, no heavy cards/borders/shadows/gradients, 44px mobile touch targets, `text-base` mobile inputs, keyboard-navigable Base UI controls, and exact transition properties.
