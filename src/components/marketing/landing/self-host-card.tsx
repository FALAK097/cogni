"use client";

import { ArrowRight, BookOpen, Github, Globe, Table } from "@/components/icons";
import { CopyCommand } from "@/components/marketing/copy-command";
import { GITHUB_URL } from "@/lib/seo";

const INSTALL_COMMAND = "curl -fsSL https://cogni.morrowoodstudio.dev/install.sh | bash";
const SURFACE_STYLE = {
  backgroundColor: "color-mix(in oklab, var(--muted) 86%, var(--lime) 14%)",
} as const;

const NODES = [
  { icon: Globe, label: "Workers", detail: "App + MCP" },
  { icon: Table, label: "D1 + R2", detail: "Database + files" },
  { icon: BookOpen, label: "Vectorize + Queues", detail: "Search + jobs" },
] as const;

export function SelfHostCard() {
  return (
    <div className="mt-8 rounded-[28px] p-6 sm:rounded-[32px] sm:p-8 lg:p-10" style={SURFACE_STYLE}>
      <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-primary">
            [ MIT · $0 SELF-HOSTED ]
          </p>
          <h3 className="mt-4 max-w-[17ch] text-2xl leading-[1.08] font-semibold tracking-[-0.035em] text-foreground sm:text-3xl lg:text-[2.35rem]">
            Want Cogni for free? Self-host it on Cloudflare.
          </h3>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Cogni is 100% open source under the MIT License. Run the full app, widget and remote MCP
            server on your own Cloudflare account with every feature unlocked — free forever.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <a
              href="/guides/self-hosting-cogni"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Read self-hosting guide
              <ArrowRight
                className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-background px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <Github className="size-4" aria-hidden="true" />
              View on GitHub
            </a>
          </div>
        </div>

        <div aria-label="Self-hosting architecture overview" className="grid gap-5">
          <div className="grid grid-cols-2 gap-x-6 gap-y-5">
            {NODES.map((node) => {
              const Icon = node.icon;
              return (
                <div key={node.label}>
                  <Icon className="size-4 text-primary" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-semibold text-foreground">{node.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{node.detail}</p>
                </div>
              );
            })}
            <div>
              <p className="text-xl font-semibold tracking-[-0.03em] text-primary">$0/mo</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Free tier ready</p>
            </div>
          </div>

          <CopyCommand command={INSTALL_COMMAND} label="Copy install command" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            One command provisions D1, R2, Vectorize, Queues and Email, sets secrets, runs
            migrations and deploys.
          </p>
        </div>
      </div>
    </div>
  );
}
