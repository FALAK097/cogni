# Cogni v2 — Master Product & Technical Design Spec

**Date**: 2026-12-27  
**Status**: Approved  
**Branch**: `feat/cogni-v2-tanstack-start`

---

## 1. Intent & Product Thesis

Cogni is a private, agency-operated AI customer support and lead-capture platform built for local home-service businesses (**roofers, HVAC, plumbing, electrical, and general trades**). The agency pitches prospects by pasting their website URL, auto-generating a brand-matched, knowledge-grounded AI agent in under 60 seconds, and sharing a zero-login **`/demo/$slug`** live preview link. Once a client signs on, the agency manages their workspace, live embeddable widget, leads, bookings, and integrations inside Cogni—optionally inviting the client's team into their single scoped workspace.

- **No public self-serve sign-ups**
- **No payment gateway, no Stripe, no free tier**
- **No public docs, changelog, or support portal** (only `/`, `/sign-in`, `/privacy-policy`, `/terms`, `/invite/$token`, `/demo/$slug`, and `/embed/$publicKey`)

---

## 2. Brand Identity & Design System

- **Brand Name**: **Cogni** (all copy centralized in `src/lib/brand.ts`).
- **Mascot**: Bespoke animated SVG **Cogni Spark** (`src/components/brand/cogni-mascot.tsx`) — an apricot four-point thought spark with cobalt eyes and a tiny orbiting satellite, with cursor-tracking eyes, subtle blinking, and `idle | thinking | happy` states (respects `prefers-reduced-motion`).
- **Avatars**: `@winkfold/avatars` (`src/components/brand/client-avatar.tsx`) for deterministic, interactive client/agent/visitor SVG avatars with a cool brand-harmonized fallback palette and optional uploaded logo `<img>` fallback.
- **Visual Direction**: Original Cogni identity — midnight ink, cobalt signal, apricot warmth, and cool porcelain surfaces. No competitor palette or layout is reused.
  - **Dashboard & Live Inbox**: Cool Porcelain left rail `#EEF1F8`, soft surface `#F6F8FD`, pure `#FFFFFF` panes, Cobalt `#2F4BFF` primary actions, Midnight Ink `#141A2E` text, cool muted `#5D6684`, apricot-tinted tags `#FFE9DF` / `#B64A20`.
  - **Public Landing & Auth**: Porcelain `#F7F8FC` page canvas, white editorial surfaces, midnight `#121A36` feature band, cobalt `#2F4BFF` CTAs, apricot `#FF8A4C` accent, and a bespoke flat illustration/visual system.
  - **Typography**: `Bricolage Grotesque` (display/headings), `Hanken Grotesk` (dense UI/body), `PaperMono` (local variable mono).
  - **Client Widgets**: Always branded to each contractor's extracted website palette independently of Cogni's app chrome.

### Non-Negotiable UI/UX Design Rules

- **No heavy cards**: Avoid boxed card wrappers, drop shadows, dashed boxes, and card trios; rely on calm tonal surface shifts (`#F5F4F1`, `#FAF9F6`, `#FFFFFF`) and whitespace.
- **No border usage**: Do not put borders around containers, cards, nav items, list rows, tabs, tags, buttons, or panels. Inputs use soft tonal fills (`bg-muted`) with `focus-visible` rings.
- **No gradients**: Strictly flat solid colors only (no `linear-gradient`, `radial-gradient`, or dot/grain gradient backgrounds).
- **No helper text**: No verbose explanatory paragraphs under headings, no eyebrows, no `01/02/03` decorative numbers, no "Phase X" UI narration, no redundant empty-state essays.
- **No background behind icons**: Single-color icons sit directly on the surface without colored squares, circles, pills, or bordered tiles.
- **Mobile-first & accessible**: Design from `390px` up (`min-h-11` / 44px touch targets, `text-base` inputs on mobile, semantic landmarks, keyboard navigation, `focus-visible` rings, `prefers-reduced-motion`).
- **Motion discipline**: Never use `transition-all`; specify exact properties (`transition-[transform,background-color,color,opacity] duration-150 ease-out`), `active:scale-[0.97]` press feedback, zero animation on high-frequency keyboard actions.

---

## 3. Runtime & Architecture

### Full Migration to TanStack Start + Native Cloudflare Workers

Migrating off Next.js 16 + OpenNext to **TanStack Start + Vite 8 + `@cloudflare/vite-plugin` + Drizzle ORM + Cloudflare D1** removes OpenNext cache DOs, `NEXT_INC_CACHE_R2_BUCKET`, `WORKER_SELF_REFERENCE`, and legacy build complexity—producing a single thin Worker with direct `cloudflare:workers` bindings and true local `workerd` dev parity.

### Cloudflare Bindings (`$5` Workers Paid Plan)

| Binding                | Service                                | Purpose                                                                                                          |
| :--------------------- | :------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| `DB`                   | Cloudflare D1 (`cogni-db`)             | Canonical SQLite relational DB (45+ tables + `document_chunk_fts` FTS5)                                          |
| `UPLOADS`              | Cloudflare R2 (`widget-prod-uploads`)  | Knowledge documents & homeowner damage/nameplate photos                                                          |
| `AI`                   | Workers AI                             | `@cf/baai/bge-m3` / `@cf/baai/bge-base-en-v1.5` embeddings + `@cf/baai/bge-reranker-base` (10k free Neurons/day) |
| `VECTOR_INDEX`         | Vectorize (`cogni-kb-vectors`)         | Semantic search partitioned by hard tenant `namespace: workspaceId`                                              |
| `INGESTION_QUEUE`      | Queues (`cogni-ingestion` + DLQ)       | Lightweight async jobs (QA scoring, webhooks, notifications)                                                     |
| `ONBOARDING_WORKFLOW`  | Workflows (`OnboardingCrawlWorkflow`)  | Durable 60s URL discovery, crawl, chunk, embed, agent synthesis                                                  |
| `SOURCE_SYNC_WORKFLOW` | Workflows (`SourceSyncWorkflow`)       | Weekly incremental auto-sync with SHA-256 hash diffing                                                           |
| `CONVERSATION_ROOM`    | Durable Objects (`ConversationRoomDO`) | Hibernatable WebSocket rooms for real-time inbox/widget sync                                                     |

---

## 4. Access Control & Security

- **Google OAuth Only** in production (Better Auth + `tanstackStartCookies()` **last** in `plugins[]`, `ipAddressHeaders: ["cf-connecting-ip"]`, Web Crypto edge-safe). Local-dev email/password fallback strictly disabled when `ENV === "production"` or `NODE_ENV === "production"`.
- **Hard Allowlist Enforcement** in both `databaseHooks.user.create.before` and `databaseHooks.session.create.before`:
  - Always allow `ADMIN_ALLOWLIST_EMAILS` (default: `galafalak09@gmail.com`).
  - Block all other accounts by default (`FORBIDDEN: Private agency access only.`).
  - Optional invited client login (`ALLOW_INVITED_CLIENT_LOGIN === "true"`): allow **only** emails matching an active, unexpired `workspace_invite` or existing `workspace_member` row, strictly scoped to that single workspace (`MEMBER` role).
- **Multi-Tenant Isolation**: Every D1 query scoped by verified `workspaceId`; Vectorize partitioned by `namespace: workspaceId`; R2 keys prefixed `${workspaceId}/...`; Composio scoped by `entityId = workspaceId`.
- **Widget & Demo Protection**: Dynamic `Content-Security-Policy: frame-ancestors` per workspace `authorizedDomains`; `X-Frame-Options: DENY` on non-`/embed/*` paths; HMAC-SHA256 signed visitor tokens; per-IP, per-session, and per-demo-workspace daily caps; zero `dangerouslySetInnerHTML`.
- **SSRF & Input Safety**: Private/loopback/metadata IP blocking with redirect re-checks on crawls and webhooks; prompt-injection fencing around untrusted RAG context; server-enforced tool identity; magic-byte upload checks + `X-Content-Type-Options: nosniff`.

---

## 5. AI Model Routing & Feedback

- **Zero Google / Gemini Code**: `@ai-sdk/google`, `GEMINI_API_KEY`, and hardcoded `wrangler.jsonc` model overrides are permanently removed.
- **Primary Model**: **OpenAI `gpt-6-luna`** (`$0.10/M` input, `$0.01/M` cached input, `$0.50/M` output) with cache-stable system prompt prefixing (static instructions + OpenUI catalog + workspace profile first).
- **Fallback Model**: **OpenRouter Free (`openrouter/free`)** via OpenAI-compatible base URL (`https://openrouter.ai/api/v1`) on OpenAI outage/rate-limit.
- **Thumbs Up / Thumbs Down Feedback**: Every AI reply collects feedback; thumbs-down captures 1-click reasons (_"Wrong info"_, _"Didn't answer"_, _"Talk to a person"_) feeding Insights & Unanswered Gaps with 1-click conversion into editable `qa_pair` rows.
- **Capacity**: 1 visitor can own multiple conversations; D1 soft-guard at 250 messages per conversation. `$5` OpenAI credit covers ~4,500–5,500 typical 5-turn conversations with prompt caching.

---

## 6. 60-Second URL Onboarding, Scraping & Hybrid RAG

- **Primary Scraper ($0 extra on `$5` Workers Paid)**: Cloudflare Browser Rendering `/crawl` + DOM brand extraction (10 browser hours/mo included ≈ 1,200–2,400 site crawls/mo). Extracts exact computed CSS colors, logo/favicon, fonts, `LocalBusiness` JSON-LD (phone, hours, service areas), and up to ~40 pages as Markdown.
- **Optional Rare Fallback**: Context.dev or Firecrawl free tier strictly when a target returns 403/bot challenge (~5% of sites).
- **Hybrid Retrieval**: Conversational query rewrite (skipped on turn 1) -> parallel **Vectorize** (`namespace: workspaceId`) + **D1 FTS5** (`document_chunk_fts`) -> Reciprocal Rank Fusion (RRF) -> optional `@cf/baai/bge-reranker-base`.
- **Globalized**: Zero India-specific defaults (`Intl.DateTimeFormat`, `libphonenumber-js/min` E.164, Cloudflare `cf.country` default, `America/New_York` schema/tool examples).

---

## 7. Isolated Widget, OpenUI, Streamdown & Visitor Intake

- **Two-Part Embed**: `<5KB` closed Shadow DOM `public/loader.js` + lazy isolated React iframe (`/embed/$publicKey`), sharing one unified chat UI across `/embed/$publicKey`, `/demo/$slug`, and Dashboard Playground.
- **Rendering**: `streamdown` core markdown (no KaTeX/Mermaid bloat) + custom 6-component `@openuidev/react-lang` catalog: `TriageSelector`, `EmergencyBanner`, `ServiceAreaCheck`, `LeadQuoteCard` (w/ R2 photo upload), `BookingSlotPicker`, `ServiceSummaryCard`.
- **Structured SSE**: `text`, `openui`, `tool_status`, `citations`, `handoff`, `done`, `error`.
- **Configurable Visitor Intake (`visitorCaptureConfig`)**: Standard fields (`name`, `email`, `phone`, `address`, `zipCode`) + unlimited custom fields (`text | email | phone | select | textarea`) stored in `contact.customFields`. Modes: `ON_FIRST_CONVO` (**default**), `AFTER_N_MESSAGES`, `ON_INTENT` (via `request_visitor_details` asking only for missing fields).

---

## 8. Composio Action Packs & Production-Grade Inbox

- **Tier 1 (Universal Day 1)**: Google Calendar / Cal.com, Gmail / Resend instant lead & emergency alerts, Slack / WhatsApp outbound alerts, Google Sheets / HubSpot lead logging, Custom signed Webhook (GoHighLevel/Zapier/Make/n8n).
- **Tier 2 (FSM Packs via Composio)**: Jobber, Housecall Pro, ServiceTitan.
- **Dynamic Tool Binding**: `integration_tool_policy` binds only connected, enabled tools with `AUTO | APPROVAL` execution policies.
- **Live Inbox**: 3-pane desktop layout with high operator density (cool porcelain left rail, urgency-grouped thread list, inline timeline events, AI Draft card, tabbed `Reply | Note` composer, collapsible `Details | Cogni` right inspector, bottom-left Notification Bell) + 1-pane mobile drill-down (`<768px`) with sticky composer and slide-up inspector sheet.

---

## 9. Phased Roadmap

- **Phase 0 (Current)**: Design spec, `AGENTS.md`, legacy purge (Next.js/OpenNext/docs/Gemini/India/dead code), TanStack Start + Vite 8 + `@cloudflare/vite-plugin` migration, native `src/server.ts`, Wrangler bindings + DO v2 migration, Drizzle schema delta + FTS5, strict auth lock, OpenAI/OpenRouter router, Cogni brand/mascot/design system, landing page + app shell.
- **Phase 1**: Agency Console (`/agency`), `POST /api/dashboard/workspaces`, `OnboardingCrawlWorkflow` (Browser Rendering `/crawl` + brand extraction + agent synthesis), live progress UI, `/demo/$slug` live outreach preview & 1-click `DEMO -> LIVE`.
- **Phase 2**: Hybrid RAG (`env.AI` + Vectorize namespaces + D1 FTS5 + RRF), query rewriting, editable `qa_pair` UI, `SourceSyncWorkflow` weekly auto-sync.
- **Phase 3**: `<5KB` Shadow DOM `public/loader.js` + `/embed/$publicKey` iframe, `Streamdown`, 6-component OpenUI trade catalog, structured SSE, configurable visitor intake (`ON_FIRST_CONVO` default + custom fields), thumbs up/down feedback, E.164 phone/global locale.
- **Phase 4**: Composio Home-Service Action Packs + `integration_tool_policy` dynamic tool binding, Inbox-first approvals, `conversation.contactId` fix, `/leads` CRM directory & contact profiles.
- **Phase 5**: `ConversationRoomDO` realtime WebSockets (non-destructive polling fallback), Notification Bell UI, queue-driven Conversation QA scoring, full desktop/mobile QA & production deploy.
