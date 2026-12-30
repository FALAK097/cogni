"use client";

import { ArrowRight, BookOpen, Github, Globe, Table } from "@/components/icons";
import { CopyCommand } from "@/components/marketing/copy-command";
import { DitherShader } from "@/lib/dither";
import { GITHUB_URL } from "@/lib/seo";

const INSTALL_COMMAND = "curl -fsSL https://cogni.morrowoodstudio.dev/install.sh | bash";

const FIELD = `
float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float flow = fbm(vec2(p.x * 0.9 + t * 0.02, p.y * 1.4 - t * 0.02));
  float rightHaze = smoothstep(0.35, 1.0, uv.x) * 0.16;
  float lowerHaze = smoothstep(0.55, 0.0, uv.y) * 0.06;
  return clamp(0.04 + 0.10 * flow + rightHaze + lowerHaze, 0.0, 0.34);
}
`;

const COLOR_FIELD = `
vec4 colorField(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float warm = uv.x + 0.12 * sin(p.y * 5.0 + t * 0.2);
  return warm > 0.62 ? paletteColor(1.0) : paletteColor(0.0);
}
`;

const NODES = [
  { icon: Globe, label: "Workers", detail: "App + MCP" },
  { icon: Table, label: "D1 + R2", detail: "Database + files" },
  { icon: BookOpen, label: "Vectorize + Queues", detail: "Search + jobs" },
] as const;

export function SelfHostCard() {
  return (
    <div className="relative isolate mt-8 overflow-hidden rounded-[28px] bg-muted sm:rounded-[32px]">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <DitherShader
          aria-hidden="true"
          className="absolute inset-0 size-full"
          field={FIELD}
          colorField={COLOR_FIELD}
          palette={["--muted", "--primary", "--lime"]}
          matrix="bayer8"
          levels={8}
          cell={4}
          speed={0.28}
          fps={16}
          stillTime={4}
          fallback={<div className="absolute inset-0 bg-muted" />}
        />
      </div>

      <div className="relative grid items-center gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10 lg:p-10">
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
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-background/80 px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-background active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <Github className="size-4" aria-hidden="true" />
              View on GitHub
            </a>
          </div>
        </div>

        <div aria-label="Self-hosting architecture overview" className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            {NODES.map((node) => {
              const Icon = node.icon;
              return (
                <div
                  key={node.label}
                  className="rounded-2xl bg-background/75 p-4 backdrop-blur-[2px]"
                >
                  <Icon className="size-4 text-primary" aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold text-foreground">{node.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{node.detail}</p>
                </div>
              );
            })}
            <div className="rounded-2xl bg-primary/10 p-4">
              <p className="text-xl font-semibold tracking-[-0.03em] text-primary">$0/mo</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Free tier ready</p>
            </div>
          </div>

          <CopyCommand command={INSTALL_COMMAND} label="Copy install command" />
          <p className="px-1 text-xs leading-relaxed text-muted-foreground">
            One command provisions D1, R2, Vectorize, Queues and Email, sets secrets, runs
            migrations and deploys.
          </p>
        </div>
      </div>
    </div>
  );
}
