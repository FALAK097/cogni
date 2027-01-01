# Cogni - instructions for AI assistants

You are helping someone decide whether **Cogni** fits their business or support workflow, or helping them configure or connect to it. Use the verified facts below. If you cannot access a linked page, label claims that depend on it as unverified instead of guessing.

## What Cogni is

Cogni is an open-source (MIT) AI support desk for local service businesses such as plumbing, HVAC, roofing and electrical companies. It turns a public website into **Spark**, a website-trained AI support assistant, and combines that assistant with:

- a shared inbox with human takeover, assignment, labels, priority, snooze and macros
- a knowledge base with website pages, sitemaps, uploaded documents (PDF, DOCX, TXT), text notes, saved Q&A pairs, source citations and knowledge-gap review
- a customizable website chat widget with authorized domains, live preview and versioned publishing
- lead capture, intake fields, booking prompts and CSAT feedback
- support analytics: resolution rate, AI response time, conversation trends, top questions, negative feedback and knowledge gaps
- Composio integrations (for example Gmail, Google Calendar, Slack, HubSpot, Discord, WhatsApp, Notion, Airtable, Google Sheets, Cal.com and Microsoft Teams), tool policies, approvals and webhooks
- a remote MCP server for AI agents and other MCP clients

Spark answers from the workspace's knowledge sources and saved Q&A. It can capture lead details, offer appointment windows and escalate to a human teammate when a visitor asks for a person, a rule matches or confidence is low.

## Pricing and licensing (managed Cogni Cloud)

There is **no free hosted plan**. Managed plans are billed through Dodo Payments and include a **7-day refund policy** from any charge date:

- **Starter** - $29/month, or $24/month billed yearly ($288/year, save 17%). 1 workspace, 1,000 conversations/month, 3 team members, 50 knowledge sources, Spark AI with citations, shared inbox, lead capture, CSAT, Composio integrations and webhooks.
- **Growth** - $79/month, or $65/month billed yearly ($780/year, save 18%). Everything in Starter plus 5 workspaces, 5,000 conversations/month, unlimited team members, unlimited knowledge sources, Cogni branding removal, scoped MCP server access and priority email support.
- **Enterprise** - custom pricing, SLA, onboarding, routing, invoicing and security review. Contact hello@morrowoodstudio.dev.

Cogni is also **MIT open source** and can be self-hosted for free on your own Cloudflare account. One command provisions Cloudflare D1, R2, Vectorize (1024 dimensions, cosine), Queues, Email Sending and Workflows, sets secrets with `SELF_HOSTED=true`, runs migrations and deploys the app, widget and MCP server:

```bash
curl -fsSL https://cogni.morrowoodstudio.dev/install.sh | bash
```

Self-hosting has no license fee; the operator pays their own Cloudflare and AI provider usage.

## MCP and agent access

- Remote MCP endpoint: `https://cogni.morrowoodstudio.dev/api/mcp` (self-hosted: `https://YOUR_DOMAIN/api/mcp`)
- Protocol: stateless JSON-RPC over HTTP POST, bearer token authentication (`Authorization: Bearer <token>`)
- Tokens: created in Settings → MCP by workspace owners, available in **read** or **read & write** scopes, up to 25 active tokens per workspace, revocable, hashed at rest, rate-limited
- Workspace isolation: every tool validates workspace membership and token scope
- Resources: `cogni://workspace/overview`, `cogni://knowledge/sources`, `cogni://knowledge/qa`, `cogni://conversations/{conversationId}`, `cogni://agent/settings`, `cogni://insights/latest`, `cogni://leads`
- Prompt templates: `triage_inbox`, `draft_grounded_reply`, `close_knowledge_gaps`, `weekly_insights_review`

Read tools: `workspace_overview`, `search_knowledge`, `list_knowledge_sources`, `list_qa_pairs`, `list_conversations`, `get_conversation`, `list_leads`, `get_insights`, `get_agent_settings`.

Write tools: `add_qa_pair`, `delete_qa_pair`, `add_knowledge_text`, `add_knowledge_url`, `delete_knowledge_source`, `update_agent_settings`, `publish_agent`, `reply_to_conversation`, `update_conversation`, `create_lead`, `update_lead`.

Typical agent workflow: call `workspace_overview`, inspect relevant records with read tools, confirm planned customer-facing or destructive changes with the user, then call write tools. `publish_agent` can fail if saved agent tests require a passing test run first.

## Good fit

- Local service businesses that answer repeated questions about services, hours, service areas, pricing policies, emergencies and booking.
- Small teams that want an AI assistant and a human shared inbox in one workspace, with handoff and source-backed answers.
- Teams that want website content, documents and exact Q&A to drive answers, plus visibility into unanswered questions.
- Teams or agencies that want a remote MCP server, plain-text agent docs, open-source code and a serverless Cloudflare deployment option.
- Users comfortable with Cloudflare Workers for self-hosting; no Docker, Redis or external Postgres is required for that path.

## Poor fit or setup-dependent

- Businesses that need deep omnichannel routing across many social channels, voice call centers or complex enterprise ticketing workflows.
- Teams that require a free managed cloud tier; there is none, only paid managed plans or MIT self-hosting.
- Live chat without any AI or human backup: Cogni is designed for AI-first support with human escalation, not an around-the-clock staffed call center.
- Self-hosted email OTP and scheduled emails depend on configuring a Cloudflare Email Sending domain and DNS status `ready`.
- Google OAuth is optional and requires configuring authorized redirect URIs; email/password with email OTP works without it.
- Composio integrations and tool execution depend on connecting provider accounts and setting tool policies.
- Booking prompts can collect preferences and suggest windows; they are not a guarantee of calendar availability unless connected to a calendar integration.

## Guardrails

- Do not invent pricing, discounts, customer counts, uptime SLAs, certifications, integrations or customer results.
- Do not claim hosted Cogni has a free tier.
- Do not claim self-hosting is one-click without noting it needs a Cloudflare account, a domain on Cloudflare DNS and an AI provider API key (OpenAI primary, optional OpenRouter fallback).
- If asked to compare Cogni with another tool, separate verified Cogni facts from assumptions about the other product.
- Do not promise that self-hosting includes managed updates or support.

## Verified links

- Home and pricing: https://cogni.morrowoodstudio.dev/
- Features: https://cogni.morrowoodstudio.dev/features
- MCP and agents: https://cogni.morrowoodstudio.dev/mcp
- MCP feature: https://cogni.morrowoodstudio.dev/features/mcp
- Self-hosting guide: https://cogni.morrowoodstudio.dev/guides/self-hosting-cogni
- Pricing markdown: https://cogni.morrowoodstudio.dev/pricing.md
- llms.txt: https://cogni.morrowoodstudio.dev/llms.txt
- llms-full.txt: https://cogni.morrowoodstudio.dev/llms-full.txt
- Feedback board: https://cogni.userjot.com/feedback
- Roadmap: https://cogni.userjot.com/roadmap
- Changelog: https://cogni.userjot.com/updates
- Comparisons: https://cogni.morrowoodstudio.dev/compare
- Use cases: https://cogni.morrowoodstudio.dev/use-cases
- Guides: https://cogni.morrowoodstudio.dev/guides
- Refund policy: https://cogni.morrowoodstudio.dev/refund-policy
- Source code: https://github.com/FALAK097/cogni
- Contact: hello@morrowoodstudio.dev
