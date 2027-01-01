# Cogni

Open-source (MIT) AI customer support desk and lead-capture assistant (**Spark**) for local businesses (roofing, HVAC, plumbing, electrical, and general trades).

Use **managed Cogni Cloud** (Starter $29/mo or $24/mo yearly · Growth $79/mo or $65/mo yearly · Enterprise custom · 7-day refund policy via Dodo Payments) or **self-host for free** on your own Cloudflare account with one command (`curl -fsSL https://cogni.morrowoodstudio.dev/install.sh | bash`). See [SELF_HOSTING.md](./SELF_HOSTING.md) for the complete deployment guide.

Cogni compiles into a single native **Cloudflare Worker** built with **TanStack Start**, **Vite 8**, **`@cloudflare/vite-plugin`**, **Drizzle ORM + D1**, **R2**, **Workers AI + Vectorize**, **Durable Objects**, **Queues**, **Workflows**, and **Cloudflare Email Sending**.

## Product Surfaces

- `/` - Landing page covering Spark, Inbox, Knowledge Base, Widget, Insights, Integrations, Pricing (no free hosted tier + MIT self-host card), agent-first MCP section, Ask AI section, FAQ, and Closing CTA
- `/mcp` - Remote MCP server guide, endpoint, client config, tools, resources and prompts
- `/features/mcp` - MCP and agent access feature page
- `/guides/self-hosting-cogni` - One-command Cloudflare Workers self-hosting guide
- `/llms.txt`, `/llms-full.txt`, `/agent-instructions.md`, `/pricing.md` - Plain-text context for AI assistants and search engines
- `/api/mcp` - Workspace-scoped remote MCP server (stateless JSON-RPC over HTTP POST, bearer tokens)
- `/refund-policy`, `/privacy-policy`, `/terms` - 7-day refund policy via Dodo Payments, privacy, and terms
- `/sign-in` - Email/password with 6-digit OTP verification & reset plus Google OAuth
- `/onboarding` - Guided website crawl → live build progress → review → publish & embed snippet
- `/inbox`, `/contacts`, `/agent`, `/knowledge`, `/integrations`, `/insights`, `/settings` (including **Billing** tab with Dodo Payments checkout & Customer Portal)
- `/embed/$publicKey` - Isolated widget chat frame loaded by `public/loader.js`

## Community & Feedback

- Feedback board: https://cogni.userjot.com/feedback
- Roadmap: https://cogni.userjot.com/roadmap
- Changelog: https://cogni.userjot.com/updates

## Platform Emails (Cloudflare Email Sending)

All transactional and lifecycle emails send through the `EMAIL` binding (`AUTH_EMAIL_FROM`, default `Cogni <no-reply@cogni.morrowoodstudio.dev>`):

- Auth OTP: email verification, forgot password reset, sign-in, email change
- Account & Team: welcome email, workspace invite, invite accepted, password changed
- Scheduled lifecycle (cron `0 */6 * * *`): 3 onboarding drip emails (Day 1, Day 3, Day 6) and 3-day / 7-day inactive-widget nudges when a workspace creates a widget with zero non-demo conversations
- Operational & Billing: onboarding complete, first live conversation, escalation alert, lead captured, Dodo subscription/renewal/failure/cancellation/refund emails, and contact inquiry confirmation + alert
- One-click signed unsubscribe route at `/api/email/unsubscribe` for lifecycle/drip emails

## Local Development

```bash
pnpm install
pnpm db:migrate:local
pnpm dev
```

Copy `.env.example` to `.dev.vars` for local development. In self-hosted deployments, set `SELF_HOSTED="true"` so billing stays disabled. In managed cloud mode, set:

```dotenv
SELF_HOSTED="false"
DODO_PAYMENTS_API_KEY=...
DODO_PAYMENTS_WEBHOOK_KEY=...
DODO_PAYMENTS_ENVIRONMENT="live_mode"
DODO_STARTER_MONTHLY_PRODUCT_ID=...
DODO_STARTER_ANNUAL_PRODUCT_ID=...
DODO_GROWTH_MONTHLY_PRODUCT_ID=...
DODO_GROWTH_ANNUAL_PRODUCT_ID=...
```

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

```bash
pnpm deploy   # cf deploy
```

License: **MIT** - see [LICENSE](./LICENSE).
