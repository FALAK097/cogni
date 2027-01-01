# Cogni Feature Parity Audit (vs Chatwoot / Chatbase / Intercom Fin / Cossistant / UserJot)

_Read-only audit of current code at `f83c861`. Status reflects what is wired end-to-end in the repo, not marketing copy._

## 1. Executive Summary

**Strong (proven in code)**

- Grounded AI support widget: streaming chat, hybrid retrieval (FTS5 + Vectorize/Workers AI + Q&A boost), citations, prompt-cache-friendly system prompt, prompt-injection guardrails, memory, model fallback (OpenAI → OpenRouter), draft/publish/versioned config, domain allowlist, preview mode.
- Core inbox ops: cursor-paginated list, status/priority/snooze, assignment to members, labels, search, bulk actions, internal notes, AI draft replies, macros with actions, macro application, approvals for risky tool calls.
- Lead/contact capture end-to-end: widget intake + intent/keyword capture, contact dedupe, CSV import/export, merge, notes, tags, custom fields.
- Knowledge pipeline: onboarding crawl (Browser Rendering / Firecrawl / Context.dev / SSRF-safe fallback, ≤25 pages), URL/Sitemap/PDF/DOCX/TXT/text sources, weekly URL resync, chunking, hybrid retrieval, knowledge gaps + answer creation.
- Platform plumbing: multi-tenant workspace scoping, drizzle migrations, rate limits (fail-closed) on chat/contact/CSAT/config, HMAC webhooks with SSRF protection, SSRF-safe fetchers, Composio OAuth connect + connection health checks.

**What is missing or overstated**

- **Not omnichannel**: only `WIDGET` has a runtime. `CONVERSATION_CHANNELS` lists Discord/Google Chat/Slack/Teams/WhatsApp but there is no inbound adapter, thread mapping, or outbound reply delivery (`replyToConversation` only appends to JSON). Composio apps are outbound action packs, not inbox channels.
- **No real-time**: `ConversationRoomDO` is a stub returning static text (`src/server.ts`); inbox polls every 5s, widget every 5s, notifications every 15s.
- **Thin collaboration/RBAC**: only `OWNER`/`MEMBER` (`src/lib/auth/permissions.ts`), no teams, mentions, routing rules, or admin audit UI.
- **Dead/partial surfaces**: `ticket` is schema/read-only (no CRUD), saved views ignore assignee/channel, agent-test/publish-check backend is unreachable from UI, conversation QA scorer has no read surface, handoff-brief formatter is unused.
- **Analytics + CSAT are widget-only** (`getWidgetConversationCond` in `src/features/analytics/server/dashboard-analytics.ts`; CSAT requires `WIDGET` + closed + visitor session).
- **No public REST API/API keys, no help center/portal, no MCP server** (MCP in progress separately; only outbound Composio MCP in `src/features/contact/delivery.ts`), no full data import/migration, no companies/segments.

**Top 10 highest-leverage quick wins**

1. Lock down `/api/files/$` (currently serves any existing `storageKey` without auth/session) and add rate limits to widget `session`, `upload`, `feedback`, `lead-capture`; enforce workspace `DEMO`/`PAUSED` status in `assertPublicWidgetAccess`.
2. Fix saved views end-to-end: persist/apply `assigneeFilter` + `channel`, support `tickets` filter, expose params in `getInboxData`.
3. Make tickets real or hide them: create-on-escalate + status/priority/assignee/due mutations and inspector controls (or remove filter/read code).
4. Expand notifications + add email via Resend (`src/lib/notifications/create-notification.ts`): assignment, visitor reply after AI pause, new escalation, low CSAT/negative feedback; add per-user prefs.
5. Replace polling with existing `ConversationRoomDO` WebSocket/SSE for inbox, thread, notifications, and widget.
6. Add minimal teams + routing + role matrix (Owner/Admin/Agent) and mention notifications.
7. Analytics parity pass: include non-widget conversations, human first-response/SLA metrics, CSAT across all closed conversations, CSV/report export.
8. Wire or hide agent QA: surface `agent-tests` cases + publish check in Studio, add publication history/restore UI (backend `restoreVersion` exists), scope knowledge per widget (`documentIds` param exists but chat route passes `null`).
9. Integrate Composio webhooks (`COMPOSIO_WEBHOOK_SECRET` unused) + wire non-calendar tools (Gmail/Slack/WhatsApp/Discord/Resend) into agent/workflows or mark them "connect only"; add webhook delivery log/retry.
10. Ship scoped public API tokens (conversations/contacts/knowledge) and the MCP server on top of the same authorization layer.

## 2. Capability Matrix

| Capability                   | Cogni status + code evidence                                                                                                                                                                                                                                                                              | Competitor benchmark                                                                 | Priority                  | Where to implement                                                      |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------- | ----------------------------------------------------------------------- |
| Shared inbox                 | **Implemented** - list/detail/bulk/approval/notes/labels/snooze in `src/features/inbox/server-fn.ts`, `src/features/inbox/components/*`, `src/features/conversations/server/queries.ts`                                                                                                                   | Chatwoot/Intercom core shared inbox; Cossistant inbox                                | P0 polish                 | Harden + real-time                                                      |
| Channels (omnichannel)       | **Partial** - only WIDGET end-to-end (`src/routes/api/widget.*`, `widget-chat`); other channels are labels only (`src/features/conversations/channel-label.ts`); no inbound/outbound delivery adapter                                                                                                     | Chatwoot: email, WhatsApp, FB/IG, Telegram, SMS, API inbox; Intercom/Fin omnichannel | P1                        | Channel adapter + routing layer in `src/features/conversations/server/` |
| Snooze / priority / status   | **Implemented** - `updateConversation` actions + `snooze-schedule.ts`; priority on conversation                                                                                                                                                                                                           | Chatwoot parity                                                                      | P0 keep                   | -                                                                       |
| Teams / assignment / routing | **Partial** - single `assignedMemberId`; no teams, round-robin/load routing, transfer, collision (`workspaceMember` only)                                                                                                                                                                                 | Chatwoot teams + auto-assignment; Intercom assignment rules                          | P1                        | Add `team`/`teamMember` tables + assignment service                     |
| Labels                       | **Implemented (basic)** - JSON array on conversation (`conversations/server/labels.ts`); workspace labels derived from existing conversations, no label CRUD/color                                                                                                                                        | Chatwoot label management                                                            | P2                        | `conversations/server/labels.ts`                                        |
| Conversation search          | **Partial** - SQL `LIKE` over subject/messages JSON/contact name/email (`conversations/server/queries.ts:conversationWhereCond`), unindexed; no FTS/global search                                                                                                                                         | Chatwoot full-text search, saved searches                                            | P1                        | FTS5 index or normalized messages table                                 |
| Saved views / filters        | **Partial (bug)** - schema has `assigneeFilter`/`channel` (`inboxSavedView`), but `createInboxView` UI passes only name/filter/label and `onApplyView` applies only filter+label (`inbox-page.tsx`, `inbox/server-fn.ts`)                                                                                 | Chatwoot saved views/folders                                                         | P0                        | `createInboxView`, `getInboxData`, inbox route search params            |
| Canned responses / macros    | **Implemented** - macros with content + actions (`inboxMacro`, `macro-types.ts`, `conversations/server/macros.ts`, `applyMacro`); saved replies in composer                                                                                                                                               | Chatwoot canned responses + macros                                                   | P0 keep                   | Add usage analytics/search polish                                       |
| Internal notes / mentions    | **Partial** - internal notes (`replyToConversation` kind=note, visibility=INTERNAL); no @mentions or notification                                                                                                                                                                                         | Chatwoot notes + mentions                                                            | P1                        | Message format + notification hook                                      |
| Attachments                  | **Partial** - visitor upload works (`api/widget/$publicKey/upload.ts`, `attachment` table); team replies have no attach UI; `/api/files/$` is unauthenticated by key                                                                                                                                      | Chatwoot attachments both sides                                                      | P0 security / P1          | `src/routes/api/files/$.ts`, composer, conversation-service             |
| Tickets                      | **Partial (non-functional)** - `ticket` table exists; read-only display in inspector/leads and `hasTicketSql`; no create/update endpoints; `INBOX_FILTERS` omits `tickets`                                                                                                                                | Chatwoot/Intercom tickets + SLA                                                      | P1                        | Add `ticket` server fns/UI or remove                                    |
| CSAT                         | **Partial** - 1–5 + comment only in widget, only after CLOSED, via visitor session (`api/widget/$publicKey.csat.ts`, `CsatCard.tsx`); team-closed/non-widget not surveyed                                                                                                                                 | Chatwoot CSAT on any channel, configurable survey                                    | P1                        | Conversation close flow + channel delivery + settings                   |
| Business hours / SLA         | **Partial** - business days/hours + away auto-reply used in chat and `outside_business_hours` condition (`widget/server/business-hours.ts`, `automations/server/engine.ts`, `settings/server-fn.ts`); no SLA policies/timers/breach alerts                                                                | Chatwoot SLA policies + business hours                                               | P1                        | SLA table + scheduled job (`src/server.ts`)                             |
| Real-time messaging          | **Partial** - polling only (inbox 5s, widget 5s, notifications 15s); `ConversationRoomDO` stub (`src/server.ts`); SSE only for widget token stream                                                                                                                                                        | Chatwoot/Intercom/Cossistant live websockets                                         | P1                        | `ConversationRoomDO` or SSE hub                                         |
| Automations                  | **Partial** - 4 triggers, 10 condition fields, 13 actions (`automations/types.ts`, `engine.ts`); only invoked from widget chat + lead capture; no time/close/CSAT/SLA triggers, delays, webhooks                                                                                                          | Chatwoot automations + macros; Intercom workflows                                    | P1                        | `automations/server/engine.ts`, event hooks                             |
| Bot/agent ↔ human handoff    | **Implemented** - keyword escalation, automation escalate, AI pause, takeover/reply, handoff status polling (`handoff-expectations.ts`, `conversations/server/handoff.ts`, `conversation-monitor.ts`); `generateHandoffBrief` unused                                                                      | Chatwoot agent bots/Handoff; Chatbase/Intercom Fin handoff                           | P0 polish                 | Wire brief into handoff note; notify                                    |
| Contacts / leads             | **Implemented (SMB-lead flavored)** - list/search/filter/status/urgency, tags, custom fields, notes, CSV import/export, merge, delete (`leads/server-fn.ts`, `leads/components/*`)                                                                                                                        | Chatwoot contacts + companies; Intercom CRM                                          | P0 keep / P2 companies    | Add company/segment model                                               |
| Companies / segments         | **Missing** - no organization/company table or grouping                                                                                                                                                                                                                                                   | Chatwoot companies; Intercom companies/segments                                      | P2                        | New tables + relations                                                  |
| Knowledge ingestion / RAG    | **Implemented** - URL/Sitemap/TXT/text/PDF/DOCX, weekly sync, revisions/chunks, Q&A pairs, hybrid vector+FTS+RRF retrieval (`knowledge/server/*`, `routes/_app/knowledge.tsx`)                                                                                                                            | Chatbase/Intercom KB ingestion; Chatwoot help center docs                            | P0 keep                   | Add Drive/Notion source connectors (P2)                                 |
| Help center / public portal  | **Missing** - KB exists only for agent retrieval; no `/help` routes/articles/public search                                                                                                                                                                                                                | Chatwoot portals; Chatbase help center; Intercom help center                         | P2                        | Public article/publication model + routes                               |
| Analytics / reports          | **Partial** - widget-only KPIs/charts/gaps/CSAT (`analytics/server/dashboard-analytics.ts`, `insights/server-fn.ts`); no human response time, channel/team/agent reports, exports                                                                                                                         | Chatwoot reports (agent/team/channel/SLA/CSAT/export); Intercom reporting            | P1                        | `dashboard-analytics.ts`, add report exports                            |
| Agent / widget studio        | **Implemented** - draft/publish snapshots, version numbers, appearance/behavior/intake/domains, preview playground, embed snippet, enable toggle (`agent/server-fn.ts`, `widget/server/publication-service.ts`)                                                                                           | Chatbase agent builder; Intercom Fin config                                          | P0 keep / P1 multi-widget | Add multi-widget + per-widget knowledge + restore UI                    |
| Widget chat runtime          | **Implemented** - streaming SSE, citations, OpenUI components, lead intake, brochure, upload, feedback, CSAT, handoff, boot tokens, CORS/CSP                                                                                                                                                              | Chatbase/Cossistant widget parity                                                    | P0 keep                   | Harden rate limits/security                                             |
| Agent tests / QA             | **Partial** - schemas + `publish-checks.ts` + `conversation-qa` scorer/queue exist (`server.ts` cron), but no server-fns/routes/UI; `publishAgent` never passes `publishCheckId`; QA results unread                                                                                                       | Chatbase/Intercom evaluation suites                                                  | P1                        | Wire into Studio + Insights                                             |
| Integrations / Composio      | **Partial** - 21 curated packs, OAuth callback, health checks, tool policies, action log, approval requests (`integrations/actions/*`, `server/*`); only calendar availability/booking wired to agent (`widget-agent-tools.ts`); Gmail/Slack/WhatsApp/Discord/Resend executors exist without UI trigger   | Chatwoot apps/integrations; Intercom app store                                       | P1                        | Wire tools to agent/automations; add webhook route                      |
| Webhooks                     | **Partial** - workspace webhooks with HMAC, SSRF block, test button, 3 events (`lead.created`, `conversation.escalated`, `booking.created`) (`integrations/actions/webhooks.ts`); no delivery log/retry or broad events                                                                                   | Chatwoot/Intercom webhooks                                                           | P1                        | Expand events + delivery table/retries                                  |
| Public API / MCP             | **Missing / in-progress** - no `/api/v1` or API keys; MCP explicitly in progress separately; only outbound Composio MCP (`contact/delivery.ts`)                                                                                                                                                           | Chatwoot REST API; Intercom/UserJot/Chatbase APIs; Cossistant API                    | P1                        | Scoped token auth + API routes; MCP server                              |
| Roles / permissions / audit  | **Partial** - `OWNER`/`MEMBER` via `canManageWorkspace`; owner gates settings/KB/agent/integrations/approvals; no custom roles/agent-vs-admin split; `domainEvent` exists but no audit log UI/immutability                                                                                                | Chatwoot roles + audit logs; Intercom permissions                                    | P1                        | Role matrix + audit table/view                                          |
| Notifications                | **Partial** - in-app bell polling 15s (`_app.tsx`, `notifications/server-fn.ts`); triggered only by lead capture, escalation, automation notify, workflow approvals; no email/push or assignment notifications                                                                                            | Chatwoot email + in-app + assignment notifications                                   | P1                        | Expand triggers, Resend email, prefs                                    |
| Onboarding / import          | **Partial** - website crawl + uploads + brand/agent synthesis (`onboarding/server/run-onboarding.ts`, `onboarding-flow/*`); leads CSV import only; no helpdesk/contacts/knowledge migration; `demoSlug` generated but no `/demo/$slug` route                                                              | Chatwoot onboarding/import; Chatbase training                                        | P2                        | Add importer + public demo route                                        |
| Rate limits / security       | **Partial** - Zod validation, SSRF-safe fetch, domain allowlist, CSP frame-ancestors, HMAC webhooks, fail-closed D1 rate limits on chat/config/csat/contact; gaps: unauthenticated `/api/files/$`, no rate limits on session/upload/feedback/lead-capture, workspace status not enforced on public widget | Baseline SaaS security                                                               | P0                        | `src/routes/api/files/$.ts`, widget routes, `widget-public.ts`          |

## 3. Detailed Gaps

### (a) Already implemented - polish / bug fixes

- **Saved views don't save what the schema stores**: `inbox-page.tsx:handleCreateView` omits `assigneeFilter`, `createInboxView` hardcodes `channel: null`, `handleApplyView` ignores assignee/channel; `getInboxData` accepts only search/filter/label. Fix round-trip or remove unused fields.
- **Tickets are read-only**: `ticket` is queried in `queries.ts`, `leads/server-fn.ts`, `inspector.tsx`, and `hasTicketSql` powers count/filter, but no mutation exists and `InboxFilter` excludes `tickets`. Escalation never creates a ticket.
- **`/api/files/$` IDOR/exposure**: any caller with a `storageKey` (widget attachment URLs include it) can fetch the file; no session/visitor token or workspace check, unlike other widget endpoints. Serve via authorized/signed route.
- **Rate-limit/status gaps**: `session`, `upload`, `feedback`, `lead-capture` routes lack `checkRateLimits`; `assertPublicWidgetAccess` checks `widget.isEnabled` but not `workspace.status` (`DEMO`/`PAUSED` widgets can serve publicly once published).
- **Unused/dead capability**: `generateHandoffBrief`/`formatHandoffBriefAsNote` (`conversations/handoff-expectations.ts`) have no callers; `publishWidgetDraft` supports `restoreVersion` but no UI/server fn exposes it; `agent-tests` and `conversationQaEvaluation` results are never surfaced.
- **Analytics blind spots**: `fetchWidgetConversations` filters `getWidgetConversationCond` (WIDGET + engaged session), so team/manual/demo-excluded or non-widget convs and human response times never appear; "AI resolution rate" is inferred from message patterns, not verified outcomes.
- **CSAT narrowness**: only prompted when a widget session polls a CLOSED conversation (`api/widget/$publicKey.session.ts`); closing from inbox gives a widget user no guaranteed prompt unless they reopen; no team-channel CSAT.
- **Notification coverage**: `notifyWorkspaceMembers` is called only from lead capture, keyword escalation, automation `notify`, and workflow approval; no assignment/mention/visitor-reply/CSAT alerts; no notification preferences; Resend is only used by `executeResendTool`.
- **Labels**: `listWorkspaceLabels` derives labels from conversations only - cannot create/edit/delete/rename/color a label; removed labels disappear.
- **Saved reply UX**: composer saved replies insert text only; macros with actions are applied from the thread Macros menu - two separate concepts with overlapping names ("Macros" in Settings).
- **Conversation search performance/correctness**: `LIKE '%term%'` over the whole `messages` JSON blob scans and can match internal notes/JSON metadata; labels/assignee aren't combinable through UI search.
- **Triage metadata**: `ticket` and `conversation` priority/urgency are separate concepts; lead `urgency` and conversation `priority` can disagree with no sync.
- **Onboarding `demoSlug`**: stored/generated but no `/demo/$slug` route (AGENTS.md lists it, tree has none).

### (b) High-leverage gaps implementable in current architecture

- **Real-time layer**: implement `ConversationRoomDO` (bindings/migrations already declared in `wrangler.jsonc`) or SSE endpoints to replace polling for inbox list/detail, notifications, widget messages, typing/takeover.
- **Channel abstraction**: add `conversationChannelAdapter` (webhook in, send out) for email (Resend/Cloudflare Email Workers) and Composio-backed WhatsApp/Slack first; map inbound threads to `conversation.externalThreadId` (unique index already exists) and route replies through the adapter.
- **Teams/routing/roles**: `workspaceMember` → add `team`, `teamMember`, optional `role` expansion; round-robin/load assignment in `updateConversation`/auto-assign automation; mention parsing in `appendTeamConversationMessage`.
- **SLA + scheduled jobs**: reuse existing cron (`src/server.ts:scheduled`) to scan conversations for first-response/resolve targets, pause inside business hours, emit notifications/webhooks/automation triggers.
- **Automation maturity**: invoke `runAutomationRules` from inbox actions, close/CSAT hooks, and scheduled checks; add delay/wait steps via Workflows/Queues; add webhook/assign-team actions. Currently automations are widget/lead-only.
- **Analytics unification**: add channel/team/agent dimensions + human metrics; move aggregation off JSON blobs or persist derived daily rollups; add CSV export (reuse `spreadsheet-export.ts`).
- **Help center**: publish selected `document`/`qaPair` rows as public articles under `/help/$workspaceSlug` with search backed by existing FTS; reuse retrieval index.
- **Public API + MCP**: issue hashed workspace API keys (scopes: conversations, contacts, knowledge, reports), wrap existing services in Hono/TanStack API routes, and expose same services as MCP tools/resources (MCP is already in progress separately - keep status as gap until merged).
- **Composio depth**: implement inbound Composio webhook route/verification (`COMPOSIO_WEBHOOK_SECRET` declared but unused), expose tool catalog in agent/automation config, add webhook delivery attempts table + retry/backoff, and surface action recovery (`action-recovery.ts` exists).
- **Agent Studio scale**: allow multiple widgets per workspace (currently `uniqueIndex("widget_workspaceId_key")`), per-widget knowledge scope (plumb `documentIds` instead of hardcoded `null` in widget chat), version history/restore UI, and agent test suite UI over existing backend.
- **Attachments parity**: add team-side upload/attachment rendering using existing `attachment` table/storage helpers, and a visibility-aware file-serving route.
- **Companies/segments**: add `company` + contact link and saved contact segments over existing filter builder in `leads/server-fn.ts`.

### (c) Deliberately out of scope / future

- Full social/messaging channel breadth (Instagram/Facebook/Telegram/SMS/voice), marketplace/app store, advanced BI/custom report builder.
- Enterprise IAM (SSO/SAML/SCIM, granular custom roles), advanced audit/compliance exports, data residency.
- Billing/subscriptions/self-serve sign-up (AGENTS.md intentionally excludes public signup/billing), multi-language UI/help center localization.
- Autonomous agent workflows beyond approval-gated tools (write actions should stay approval-gated), native mobile apps, voice AI.

## 4. Recommendations by Area

**Onboarding & knowledge**

- Keep the crawl → chunk → hybrid-index → synthesize-agent pipeline; add per-source ACL/scoping so one workspace can host multiple widgets/agents (`documentIds` already reaches `streamWidgetAgent`).
- Add "convert knowledge gap to source/Q&A" (exists in Insights) + link gaps to source sync failures; expose source health (last sync, error, chunks) in a list filter.
- Add Drive/Notion/Confluence connectors via existing Composio auth infra as knowledge sync (distinct from action tools), and a public help-center publication flag on documents/QA.

**Widget studio**

- Ship multi-widget creation with per-widget domain allowlist, knowledge scope, tone/model, lead-capture config, and independent draft/published versions.
- Surface version history + restore (`publishWidgetDraft(..., restoreVersion)` exists), and wire the existing agent test/publish-check backend into the publish dialog before "Publish" is enabled.
- Add widget smoke checks: confirm `workspace.status=LIVE` gating, license/activation boundaries, and per-domain embed verification (mount event already recorded via `recordInstallationSignal`).

**Conversations / inbox**

- Fix saved views, enable ticket lifecycle (auto-create on escalation/urgent, status/assignee/due, link to contact), add label CRUD, and add @mentions.
- Add first-class human handoff: notify assignee, handoff brief generated into internal note (wire existing helper), canned "we're on it" system reply, and SLA timers.
- Replace polling with `ConversationRoomDO`; add unread state fan-out and typing/typing-stop events; keep polling as fallback.
- Expand CSAT: configurable auto-prompt on close for widget + email link for email channel, rating reasons, and low-score recovery task/notification.

**Integrations / Composio**

- Split "connect" from "usable in agent/automation": for each curated pack, show which tool policies are active and whether the widget agent/automation can invoke them; hide/disable packs with no executors.
- Wire Gmail/Resend/Slack/WhatsApp/Discord tools into a controlled action surface (widget agent with approval + automation "send message" action), keeping `executeApprovedTool` idempotency and `action-recovery` reconciliation.
- Add Composio webhook ingestion endpoint with signature verification (`COMPOSIO_WEBHOOK_SECRET`), map trigger events into `domainEvent`/automations, and add webhook delivery logs/retries for workspace webhooks.
- Document/verify booking path (`booking.ts`, calendar adapter) as a flagship integration: confirmation email, cancellation, owner approvals (already partly implemented) and timezone/availability tests.

**MCP**

- Treat MCP server as an in-progress gap, not parity. Build on the same service layer and workspace-scoped auth: read tools (search conversations/contacts/knowledge, get thread, analytics summary) + approval-gated write tools (reply/note/assign/tag), with token scopes, rate limits, and audit events. Do not expose raw DB access or unauthenticated widget endpoints.

**Cross-cutting reliability & security**

- Fix `/api/files/$` auth and add rate limits to all public widget routes; enforce `workspace.status` and domain allowlist uniformly; add request-size/timeouts everywhere (chat already caps 250KB).
- Replace JSON-array `conversation.messages` scans where possible: add message table or FTS mirror for search + unread counts; keep JSON only if list markers are indexed separately. Current `LIKE`/`json_each` patterns will degrade at scale.
- Add webhook retry/backoff + DLQ visibility, idempotency keys on all mutating public APIs, structured error codes, and audit log for admin actions (roles, settings, integrations, approvals).
- Add observability: request IDs, rate-limit hit metrics, queue/workflow failure dashboards, and alerting on cron/workflow failures (`src/server.ts:scheduled` currently only logs).

## 5. Verified Non-Parity (do not claim otherwise)

- "Omnichannel inbox": only website widget is functional; other channels are display labels.
- "MCP / API": public REST API is still missing; MCP server is now implemented separately (see addendum below).
- "Help center": knowledge base is internal-only; no public articles/portal.
- "Tickets": schema/read-only, not creatable or updatable.
- "Saved views": fixed - assignee/channel now persist and apply (see addendum below).
- "Teams/RBAC": only Owner/Member; no teams, mentions, or audit log UI.
- "Real-time": all dashboard/widget sync is polling; `ConversationRoomDO` is a stub.
- "Reports": analytics/CSAT cover widget conversations only (CSAT requires closed widget conversation).
- "Agent QA": test/publish-check and conversation-QA code exist server-side but are not reachable or displayed.

## 6. Post-audit implementation update

Shipped after the baseline snapshot above (same architecture, no public signup/billing):

- **MCP server (`/api/mcp`)**: stateless Streamable HTTP JSON-RPC with Bearer token auth (`mcp_token` table, SHA-256 hashes, read/read+write scopes, revocation), rate limits, audit events, 12 tools (workspace overview, knowledge search/sources/Q&A, conversations read/reply/update, leads list/create/update), resources, resource templates, and prompts. Settings → MCP manages token creation/revocation plus endpoint/config copy. No public REST API yet.
- **Saved views**: `getInboxData`, `createInboxView`, route search params and the filter popover now round-trip `assignee` and `channel` alongside filter/label.
- **Attachment + widget security**: `/api/files/$` now requires either a signed attachment URL (HMAC bound to storage key) or a dashboard session with workspace membership; widget upload/session/feedback/lead-capture have fail-closed rate limits; public widget access requires workspace status `LIVE` (dashboard preview still works).
- **UX/feature pass**: deeper onboarding crawl + warnings/recovery/review details, Knowledge Test retrieval playground + duplicate URL prevention + source health/bulk actions, redesigned Widget Studio with section nav and spacious live preview, simplified Inbox with overflow/filter popover, and expanded verified Composio tool registry wired into the widget agent with policy/approval enforcement.

Remaining non-parity items in sections above (omnichannel adapters, real-time DO/SSE, teams/RBAC, tickets lifecycle, help center, analytics unification, public REST API) are still open.
