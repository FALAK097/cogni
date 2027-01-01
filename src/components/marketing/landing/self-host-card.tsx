"use client";

import { ArrowRight, BookOpen, Github, Globe, Table } from "@/components/icons";
import { CopyCommand } from "@/components/marketing/copy-command";
import { GITHUB_URL } from "@/lib/seo";

const INSTALL_COMMAND = "curl -fsSL https://cogni.morrowoodstudio.dev/install.sh | bash";

const NODES = [
  { icon: Globe, label: "Workers", detail: "App + MCP" },
  { icon: Table, label: "D1 + R2", detail: "Database + files" },
  { icon: BookOpen, label: "Vectorize + Queues", detail: "Search + jobs" },
] as const;

export function SelfHostCard() {
  return (
    <div className="mt-8 rounded-3xl bg-surface-warm p-6 sm:p-8 lg:p-12">
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="min-w-0">
          <h3 className="max-w-lg font-display text-heading-2 text-foreground">
            Want Cogni for free? Self-host it on Cloudflare.
          </h3>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Cogni is 100% open source under the MIT License. Run the full app, widget and remote MCP
            server on your own Cloudflare account with every feature unlocked - free forever.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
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

        <div aria-label="Self-hosting architecture overview" className="grid min-w-0 gap-6">
          <div className="grid grid-cols-2 gap-6">
            {NODES.map((node) => {
              const Icon = node.icon;
              return (
                <div key={node.label}>
                  <Icon className="size-4 text-primary" aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold text-foreground">{node.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{node.detail}</p>
                </div>
              );
            })}
            <div>
              <p className="font-display text-page-title text-primary">$0/mo</p>
              <p className="mt-1 text-xs text-muted-foreground">Free tier ready</p>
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
