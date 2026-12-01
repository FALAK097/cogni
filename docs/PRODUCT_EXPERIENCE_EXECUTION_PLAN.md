# Cogni product experience execution plan

Updated 1 December 2026. This is the active delivery plan for bringing Cogni's public site and
authenticated product experience to the quality bar demonstrated by Waitlyze while preserving
Cogni's own support-agent product model and visual identity.

Read this alongside [product-roadmap.md](./product-roadmap.md),
[product-opportunities.md](./product-opportunities.md), and
[landing-page-adaptation.md](./landing-page-adaptation.md). Those documents explain product intent
and historical findings; this document defines the implementation order and acceptance gates.

## Outcome

A small SaaS team can understand Cogni from the public site, sign in, prepare trustworthy
knowledge, test and publish an agent, install it, handle a human handoff, and improve a weak answer
without developer interpretation or hidden product states.

The public site uses real, seeded Cogni product captures. It does not market roadmap concepts,
invent customer proof, fabricate metrics, or imply that every Composio toolkit is an accepted
autonomous action or inbound support channel.

## Product principles

1. **One complete support loop.** Prioritize source → answer → handoff → reply → improvement over
   disconnected feature breadth.
2. **Evidence before claims.** Marketing images and copy follow accepted product behavior.
3. **Four stable destinations.** Keep Inbox, Agent, Insights, and Settings. Improve composition
   inside them before adding navigation.
4. **Progressive disclosure.** Show the next useful action first; keep advanced behavior,
   appearance, provider, and recovery controls available without dominating the default state.
5. **Responsive by adaptation.** Preserve critical actions at 320px and 390px instead of hiding or
   compressing desktop layouts.
6. **Honest integration states.** Distinguish available, connected, action-ready, inbound-ready,
   degraded, and disconnected.
7. **Separate readiness gates.** Code presence, local checks, database/concurrency behavior, CI,
   provider setup, deployed runtime, authenticated browser acceptance, and customer acceptance are
   independent evidence.

## Canonical journey

1. Sign in with Google in production or the explicit local QA authentication mode.
2. Create or select a workspace.
3. Add a website page, sitemap, document, or written answer.
4. See queued, processing, ready, stale, or failed source state with the next recovery action.
5. Ask representative questions and inspect the retrieved source evidence.
6. Save important cases and run the qualifying suite without external actions.
7. Configure appearance, handoff behavior, allowed domains, and supported actions.
8. Publish a version and install the loader on an authorized domain.
9. Receive a visitor conversation, hand it to a teammate, reply, and preserve history.
10. Trace negative feedback or a missing answer to a reviewed source/configuration change, replay
    the case, and publish deliberately.

## Delivery phases

### Phase 0 — accepted baseline and demo workspace

Create one deterministic local demo workspace with realistic knowledge, saved tests, agent
configuration, a published version, conversations, handoff states, and Insights activity. Use the
same fictional company, people, source titles, and messages everywhere.

Deliverables:

- accepted route/state matrix for Inbox, Agent, Insights, Settings, widget, and public landing;
- desktop, tablet, 390px, and 320px checks for the canonical journey;
- keyboard, focus, 200% zoom, long-content, reduced-motion, loading, empty, error, retry, and stale
  state coverage where applicable;
- current issue reconciliation so implemented work is not reopened and remaining criteria are
  explicit;
- reusable real product captures and a short, repeatable capture script.

Exit gate: a teammate completes the source-to-human journey without interpreting infrastructure
errors, and every public screenshot can be reproduced from the demo workspace.

### Phase 1 — public product proof

Adapt Waitlyze's strongest public-site patterns without copying its brand or waitlist-specific
content.

Deliverables:

- concise hero with an honest primary action and a real Cogni product frame;
- launch film or short guided recording from the demo workspace, with captions and poster;
- real feature captures for knowledge, testing, Inbox, Insights, and deployment;
- Build → Test → Publish → Handoff narrative using one consistent demonstration story;
- integrations preview that describes capability differences instead of presenting logos as proof;
- stronger documentation, use-case, trust, FAQ, and final-action paths;
- no pricing claims until billing and plan behavior have an accepted contract.

Exit gate: every claim maps to current code and accepted behavior; desktop and narrow mobile have
no overflow, unreadable product screenshots, hidden primary actions, or excessive title wrapping.

### Phase 2 — activation and shared product shell

Deliverables:

- lightweight first-run tour and restartable product orientation;
- one evidence-bound activation checklist shared by Agent and Insights;
- consistent page headers, content gutters, actions, forms, dialogs, tables, empty states, loading
  states, and recovery messages;
- clear workspace switching and permission states;
- contextual help linked from the exact failure or empty state it explains.

Exit gate: a new workspace always has an obvious next action, and Agent and Insights cannot
disagree about readiness.

### Phase 3 — Agent workspace refinement

Keep Build, Test, and Deploy while splitting their implementation into bounded modules.

- **Build:** instructions, handoff behavior, knowledge sources, advanced behavior.
- **Test:** immediate playground, saved cases, suite comparison, retrieved evidence, safe failure.
- **Deploy:** readiness, publication, installation, domains, appearance, versions, and rollback.

Exit gate: draft, saved, tested, published, installed, stale, and failed states are distinct; mobile
retains every critical action; component boundaries support focused review and responsive changes.

### Phase 4 — knowledge ingestion and retrieval quality

Target pipeline:

```text
source
  -> individual pages or documents
  -> structured extraction
  -> heading-aware chunks with provenance
  -> semantic and lexical candidates
  -> deduplication and reranking
  -> cited answer or honest no-answer
  -> evaluation and reviewed improvement
```

Deliverables:

- individual sitemap-page lifecycle rather than one combined first-25-pages document;
- structured main-content extraction with headings, canonical URL, and boilerplate removal;
- token-bounded semantic chunks with page, heading, position, and revision metadata;
- explicit crawl inclusion/exclusion, duplicates, unchanged content, partial failures, and per-page
  retry;
- provider error distinct from legitimate no-match;
- retrieval diagnostics, bounded hybrid candidate generation, diversity, and reranking;
- representative retrieval and grounded-answer evaluation sets before threshold tuning;
- source edit → affected case → replay → review → publish workflow.

Exit gate: source freshness and failures are observable, citations resolve to the correct page and
revision, irrelevant questions produce no evidence, and measured retrieval quality improves on the
accepted dataset without weakening workspace isolation.

### Phase 5 — Composio catalog and safe actions

Expose Composio's broad toolkit catalog while retaining Cogni's typed, allowlisted execution
boundary.

Deliverables:

- searchable, categorized toolkit discovery from Composio metadata;
- capability labels for connection, approved agent actions, triggers, and inbound messaging;
- auth/scopes preview, connection health, reconnect, disconnect, last successful action, failures,
  and audit history;
- curated support packs for email, calendars, team messaging, issue tracking, CRM, and customer
  operations;
- action manifests with typed input/output, risk level, approval policy, idempotency, result
  confirmation, and recovery;
- provider-specific inbound adapters only where required configuration and end-to-end acceptance
  exist.

Exit gate: Cogni may advertise the size of the available Composio catalog while accurately showing
which toolkits are merely connectable versus safe for agent actions or ready for inbound support.

### Phase 6 — Inbox and Insights daily workflow

Deliverables:

- faster scanning and triage with clear ownership, handoff, delivery, unread, and ticket state;
- durable drafts, notes, citations, attachments, saved replies, snooze, and customer context that
  remain usable on narrow screens;
- direct negative-feedback and missing-answer paths into Agent tests and reviewed improvements;
- accessible evidence tables and definitions alongside charts;
- long transcript, reconnect, provider outage, duplicate delivery, and stale-detail recovery.

Exit gate: a small team can handle a full support day without spreadsheet workarounds and trace a
weak answer through an accepted improvement without leaving the core workflow.

### Phase 7 — release and customer acceptance

For every user-visible slice, record:

- exact baseline and scoped diff;
- existing integration/CI checks without adding project-prohibited unit tests;
- database, concurrency, idempotency, and workspace-denial evidence proportional to risk;
- production build and provider/deployment configuration state;
- authenticated browser checks at 1440px, 1280px, 768px, 390px, and 320px as applicable;
- keyboard, focus, zoom, reduced-motion, overflow, long-copy, and error recovery results;
- customer/design-partner acceptance separately from engineering completion.

## Initial implementation slices

1. Demo workspace and canonical journey capture harness.
2. Public landing copy/accessibility corrections and real product-proof frame.
3. Real screenshots and launch-film section with responsive media behavior.
4. Shared product shell, first-run orientation, and evidence-bound activation.
5. Agent Build module boundaries and source-management workflow.
6. Sitemap page lifecycle and structured extraction.
7. Semantic chunking, retrieval diagnostics, and evaluation baseline.
8. Dynamic Composio discovery and capability-state model.
9. Curated action manifests, approvals, logs, and recovery UI.
10. Inbox/Insights improvement loop and final responsive acceptance.

## Non-goals

- Copying Waitlyze's branding, waitlist workflows, articles, or private UI.
- Adding primary navigation for every capability.
- Publishing fabricated customer logos, testimonials, metrics, prices, setup-time promises, or
  compliance claims.
- Treating a connected Composio account as proof of safe agent actions or inbound support.
- Broad autonomous source or instruction changes without owner review and qualifying replay.
- Mechanical repository-wide component migrations without preserving behavior and validating each
  primitive family.
