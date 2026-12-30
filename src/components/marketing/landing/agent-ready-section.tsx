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
    body: "Read insights, conversations, leads and knowledge, then reply, update records, add sources and publish Spark — all over one endpoint.",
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
    <section className="bg-background py-14 sm:py-20" aria-labelledby="agent-ready-heading">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <h2
              id="agent-ready-heading"
              className="max-w-[15ch] text-3xl leading-[1.08] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl lg:text-[2.75rem]"
            >
              Agent-first. MCP included.
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Your workspace is available to the AI tools your team already runs — not just the
              browser dashboard.
            </p>
            <ul className="mt-7 space-y-5">
              {POINTS.map((point) => {
                const Icon = point.icon;
                return (
                  <li key={point.title} className="flex items-start gap-3">
                    <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <div>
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
            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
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

          <div className="rounded-[28px] bg-muted/45 p-4 sm:p-6">
            <p className="px-1 pb-3 font-mono text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
              MCP client config
            </p>
            <CopyCommand command={CONFIG_SNIPPET} label="Copy MCP client config" prompt={false} />
            <p className="mt-3 px-1 text-xs leading-relaxed text-muted-foreground">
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
