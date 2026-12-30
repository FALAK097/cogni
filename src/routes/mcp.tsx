import { createFileRoute } from "@tanstack/react-router";

import { ArrowRight, Check, Code, Sparkles } from "@/components/icons";
import { ComparisonHeader } from "@/components/marketing/comparison-page";
import { CopyCommand } from "@/components/marketing/copy-command";
import { JsonLd } from "@/components/marketing/json-ld";
import { ClosingCta, LandingFooter } from "@/components/marketing/landing/landing-page";
import { breadcrumbSchema, webPageSchema } from "@/components/marketing/seo-schema";
import { SignalDither } from "@/components/marketing/visuals/signal-dither";
import { MCP_TOOL_CATALOG } from "@/features/mcp/constants";
import { SITE_URL, seoHead } from "@/lib/seo";

const ENDPOINT = `${SITE_URL}/api/mcp`;

const CONFIG_SNIPPET = `{
  "mcpServers": {
    "cogni": {
      "url": "${ENDPOINT}",
      "headers": {
        "Authorization": "Bearer <YOUR_TOKEN>"
      }
    }
  }
}`;

const CLAUDE_CODE_COMMAND = `claude mcp add --transport http cogni ${ENDPOINT} --header "Authorization: Bearer <YOUR_TOKEN>"`;

const STEPS = [
  {
    title: "Create a token",
    body: "Open Settings → MCP in your workspace. Choose read-only for analysis, or read & write to let an agent reply, update records and manage knowledge. Copy the client config.",
  },
  {
    title: "Connect your client",
    body: "Paste the config into Claude, Cursor, Codex, Claude Desktop or any MCP-compatible client, or run the Claude Code command below with your token.",
  },
  {
    title: "Start with workspace_overview",
    body: "Agents orient with workspace_overview, then read conversations, leads, knowledge, insights and agent settings before making any changes.",
  },
  {
    title: "Review write actions",
    body: "Tokens are workspace-scoped, rate-limited, revocable and hashed at rest. Write calls are audited. Ask agents to confirm customer replies and changes with you.",
  },
] as const;

const RESOURCES = [
  { uri: "cogni://workspace/overview", description: "Workspace totals, widget status and team" },
  { uri: "cogni://knowledge/sources", description: "Indexed sources with status and chunks" },
  { uri: "cogni://knowledge/qa", description: "Saved Q&A pairs" },
  {
    uri: "cogni://conversations/{conversationId}",
    description: "Conversation with contact and messages",
  },
  { uri: "cogni://agent/settings", description: "Spark configuration and publication status" },
  { uri: "cogni://insights/latest", description: "Analytics for the last 30 days" },
] as const;

const PROMPTS = [
  {
    name: "triage_inbox",
    description: "Review open and unread conversations and recommend next actions.",
  },
  {
    name: "draft_grounded_reply",
    description: "Read a conversation, search knowledge and draft a grounded reply.",
  },
  {
    name: "close_knowledge_gaps",
    description: "Find recurring unanswered questions and add approved Q&A pairs.",
  },
  {
    name: "weekly_insights_review",
    description: "Summarize support metrics, top questions, feedback and knowledge gaps.",
  },
] as const;

export const Route = createFileRoute("/mcp")({
  head: () =>
    seoHead({
      title: "MCP & Agent Access — Cogni Remote MCP Server",
      description:
        "Connect Claude, Cursor, Codex or any MCP client to Cogni. Use scoped read or read & write tokens for conversations, leads, knowledge, insights and Spark settings.",
      path: "/mcp",
    }),
  component: McpPage,
});

function McpPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "MCP & agents", path: "/mcp" },
        ])}
      />
      <JsonLd
        data={webPageSchema({
          type: "WebPage",
          name: "MCP & Agent Access — Cogni",
          description:
            "Cogni's remote MCP server and plain-text agent docs. Connect AI clients with scoped tokens.",
          path: "/mcp",
          dateModified: "2026-12-30",
        })}
      />
      <ComparisonHeader />
      <main>
        <section className="relative overflow-hidden bg-background">
          <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[480px] opacity-45 [mask-image:radial-gradient(ellipse_at_76%_10%,black_0%,transparent_68%)]">
            <SignalDither className="absolute inset-0 size-full" />
          </div>
          <div className="relative z-10 mx-auto max-w-[1200px] px-4 pt-10 pb-12 sm:px-6 sm:pt-14 lg:px-8 lg:pb-16">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
            >
              <a
                href="/"
                className="inline-flex min-h-9 items-center rounded-md transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                Home
              </a>
              <span aria-hidden="true">/</span>
              <span className="text-foreground">MCP &amp; agents</span>
            </nav>
            <p className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-foreground">
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
              Agent-first support desk
            </p>
            <h1 className="mt-5 max-w-[17ch] text-[2.75rem] leading-[1] font-semibold tracking-[-0.04em] text-foreground sm:text-[3.85rem] lg:text-[4.5rem]">
              Cogni speaks MCP.
            </h1>
            <p className="mt-6 max-w-[46rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
              Every workspace ships a remote Model Context Protocol server. Connect Claude, Cursor,
              Codex or any MCP client to read conversations, leads, knowledge and insights — then
              reply, update records, add sources and publish Spark with a scoped token.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <CopyCommand command={ENDPOINT} label="Copy MCP endpoint" prompt={false} />
              <CopyCommand
                command={CLAUDE_CODE_COMMAND}
                label="Copy Claude Code command"
                prompt={false}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <a
                href="#setup"
                className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-primary transition-opacity duration-150 ease-out hover:opacity-80"
              >
                Setup guide
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
              <a
                href="/llms.txt"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center text-muted-foreground underline underline-offset-4 transition-colors duration-150 ease-out hover:text-foreground"
              >
                llms.txt
              </a>
              <a
                href="/llms-full.txt"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center text-muted-foreground underline underline-offset-4 transition-colors duration-150 ease-out hover:text-foreground"
              >
                llms-full.txt
              </a>
              <a
                href="/agent-instructions.md"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center text-muted-foreground underline underline-offset-4 transition-colors duration-150 ease-out hover:text-foreground"
              >
                agent-instructions.md
              </a>
            </div>
          </div>
        </section>

        <section id="setup" className="scroll-mt-24 bg-background py-14 sm:py-20">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <h2 className="max-w-2xl text-3xl leading-[1.08] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
              Connect an agent in a minute.
            </h2>
            <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
              <ol className="space-y-6">
                {STEPS.map((step, index) => (
                  <li key={step.title} className="flex gap-4">
                    <span className="font-mono text-sm font-medium text-primary" aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        {step.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              <div>
                <p className="pb-3 font-mono text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
                  MCP client config
                </p>
                <CopyCommand
                  command={CONFIG_SNIPPET}
                  label="Copy MCP client config"
                  prompt={false}
                />
                <div className="mt-4 rounded-2xl bg-muted/45 p-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Code className="size-4 text-primary" aria-hidden="true" />
                    Token scopes
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                    <li className="flex items-start gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        <strong className="font-medium text-foreground">Read</strong> — overview,
                        knowledge search, conversations, leads, insights and agent settings.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        <strong className="font-medium text-foreground">Read &amp; write</strong> —
                        everything in read, plus replies, conversation and lead updates, knowledge
                        changes and Spark publishing.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-background pb-14 sm:pb-20">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-3xl leading-[1.08] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
                  Tools agents can call.
                </h2>
                <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
                  Every tool validates input, checks workspace membership and respects the
                  token&apos;s scope.
                </p>
              </div>
              <span className="font-mono text-sm text-muted-foreground">
                {MCP_TOOL_CATALOG.length} tools
              </span>
            </div>

            <div className="mt-8 grid gap-5 lg:grid-cols-2">
              {(["read", "write"] as const).map((scope) => (
                <div key={scope} className="rounded-2xl bg-muted/35 p-5 sm:p-6">
                  <h3 className="text-sm font-semibold text-foreground">
                    {scope === "read" ? "Read tools" : "Write tools"}
                  </h3>
                  <ul className="mt-4 space-y-4">
                    {MCP_TOOL_CATALOG.filter((tool) => tool.scope === scope).map((tool) => (
                      <li key={tool.name}>
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <code className="font-mono text-xs font-semibold text-foreground">
                            {tool.name}
                          </code>
                          <span className="text-xs text-muted-foreground">{tool.title}</span>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          {tool.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-8 grid gap-5 lg:grid-cols-2">
              <div className="rounded-2xl bg-muted/35 p-5 sm:p-6">
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-foreground">
                  Resources
                </h2>
                <ul className="mt-4 space-y-3 text-sm">
                  {RESOURCES.map((resource) => (
                    <li key={resource.uri}>
                      <code className="font-mono text-xs font-medium text-foreground">
                        {resource.uri}
                      </code>
                      <p className="mt-0.5 text-muted-foreground">{resource.description}</p>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl bg-muted/35 p-5 sm:p-6">
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-foreground">
                  Prompt templates
                </h2>
                <ul className="mt-4 space-y-3 text-sm">
                  {PROMPTS.map((prompt) => (
                    <li key={prompt.name}>
                      <code className="font-mono text-xs font-medium text-foreground">
                        {prompt.name}
                      </code>
                      <p className="mt-0.5 text-muted-foreground">{prompt.description}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
