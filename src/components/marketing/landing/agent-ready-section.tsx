import { ArrowRight, BookOpen, Code, ShieldCheck } from "@/components/icons";
import { CopyCommand } from "@/components/marketing/copy-command";

const CONFIG_SNIPPET = `{
  "mcpServers": {
    "cogni": {
      "url": "https://cogni.morrowoodstudio.dev/api/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_TOKEN>"
      }
    }
  }
}`;

const POINTS = [
  {
    icon: Code,
    title: "Remote MCP server",
    body: "Read insights, conversations, leads and knowledge, then reply, update records, add sources and publish Spark - all over one endpoint.",
  },
  {
    icon: ShieldCheck,
    title: "Scoped by design",
    body: "Create read-only or read-and-write tokens per workspace. Every call is membership-checked, rate-limited and recorded as an audit event.",
  },
  {
    icon: BookOpen,
    title: "Plain-text docs for agents",
    body: "llms.txt, llms-full.txt and agent-instructions.md give AI tools the product facts before they recommend or configure Cogni.",
  },
] as const;

export function AgentReadySection() {
  return (
    <section className="bg-background py-16 sm:py-24" aria-labelledby="agent-ready-heading">
      <div className="container-page">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="min-w-0">
            <h2
              id="agent-ready-heading"
              className="max-w-lg font-display text-heading-1 text-foreground"
            >
              Agent-first. MCP included.
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Your workspace is available to the AI tools your team already runs - not just the
              browser dashboard.
            </p>
            <ul className="mt-8 space-y-6">
              {POINTS.map((point) => {
                const Icon = point.icon;
                return (
                  <li key={point.title} className="flex items-start gap-3">
                    <Icon className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-foreground sm:text-base">
                        {point.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {point.body}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href="/mcp"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                Explore MCP
                <ArrowRight
                  className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
              <a
                href="/agent-instructions.md"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center justify-center rounded-full bg-muted px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                Agent instructions
              </a>
            </div>
          </div>

          <div className="min-w-0 rounded-3xl bg-surface-warm p-6 sm:p-8">
            <CopyCommand command={CONFIG_SNIPPET} label="Copy MCP client config" prompt={false} />
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Create a token in Settings → MCP, replace{" "}
              <code className="font-mono text-foreground">&lt;YOUR_TOKEN&gt;</code>, and connect any
              MCP client.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
