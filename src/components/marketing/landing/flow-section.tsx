import { ArrowRight, Check, FileText, Globe, LinkIcon, Sparkles } from "@/components/icons";

export function FlowSection() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-paper py-16 sm:py-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <h2 className="max-w-3xl font-display text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-foreground sm:text-4xl lg:text-5xl">
          How it works: from URL to live agent.
        </h2>

        <div className="mt-10 grid gap-6 sm:mt-12 md:grid-cols-3 md:gap-4">
          <article className="flex flex-col">
            <div className="flex min-h-[250px] flex-1 flex-col gap-4 rounded-[1.9rem] bg-background p-5 sm:p-6">
              <div aria-hidden="true" className="rounded-2xl bg-surface-subtle p-4">
                <p className="text-xs font-medium text-muted-foreground">Business website</p>
                <div className="mt-2 flex items-center gap-2 rounded-full bg-surface-rail px-3.5 py-2">
                  <Globe size={16} className="shrink-0 text-muted-foreground" />
                  <span className="truncate font-mono text-xs text-foreground">
                    summitroofing.com
                  </span>
                  <span className="ml-auto shrink-0 rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground">
                    Scan
                  </span>
                </div>
              </div>
              <div aria-hidden="true" className="flex flex-wrap gap-1.5">
                {["Services", "Service areas", "Hours", "Brand"].map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full bg-surface-subtle px-3 py-1.5 text-xs font-medium text-muted-foreground"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>
            <h3 className="mt-6 font-display text-xl font-semibold tracking-[-0.015em] text-foreground">
              Paste your URL
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
              Drop in your website. Cogni crawls your pages and writes starter answers from what it
              finds.
            </p>
          </article>

          <article className="flex flex-col">
            <div className="flex min-h-[250px] flex-1 flex-col gap-4 rounded-[1.9rem] bg-background p-5 sm:p-6">
              <div aria-hidden="true" className="space-y-1.5">
                {["Services & pricing", "Service areas", "Hours & emergency line"].map((label) => (
                  <div
                    key={label}
                    className="flex items-center gap-2.5 rounded-xl bg-surface-subtle px-3.5 py-2.5 text-xs font-medium text-foreground"
                  >
                    <FileText size={15} className="shrink-0 text-muted-foreground" />
                    <span className="truncate">{label}</span>
                    <Check size={15} className="ml-auto shrink-0 text-primary" />
                  </div>
                ))}
              </div>
              <p
                aria-hidden="true"
                className="flex items-center gap-2 px-1 text-xs font-medium text-muted-foreground"
              >
                <Sparkles size={14} className="shrink-0 text-primary" />
                Starter Q&amp;A written from your pages
              </p>
            </div>
            <h3 className="mt-6 font-display text-xl font-semibold tracking-[-0.015em] text-foreground">
              Review what it learned
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
              Check the pages, hours, services, and answers it pulled in. Add documents or edit
              anything before you share.
            </p>
          </article>

          <article className="flex flex-col">
            <div className="flex min-h-[250px] flex-1 flex-col gap-4 rounded-[1.9rem] bg-background p-5 sm:p-6">
              <div aria-hidden="true" className="rounded-2xl bg-pine-chrome p-4">
                <p className="text-xs font-medium text-white/60">Embed snippet</p>
                <pre className="mt-2 overflow-x-auto font-mono text-[10px] leading-relaxed whitespace-pre text-white/85 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {`<script
  src="https://cogni.falakgala.dev/loader.js"
  data-key="summit-roofing"
  async
></script>`}
                </pre>
              </div>
              <div
                aria-hidden="true"
                className="flex items-center gap-2 rounded-full bg-surface-subtle px-3.5 py-2.5"
              >
                <LinkIcon size={15} className="shrink-0 text-muted-foreground" />
                <span className="truncate font-mono text-[11px] text-foreground">
                  cogni.falakgala.dev/demo/summit-roofing
                </span>
              </div>
              <p
                aria-hidden="true"
                className="flex items-center gap-2 px-1 text-xs font-medium text-muted-foreground"
              >
                <ArrowRight size={14} className="shrink-0 text-primary" />
                Or share a private demo link
              </p>
            </div>
            <h3 className="mt-6 font-display text-xl font-semibold tracking-[-0.015em] text-foreground">
              Share it and go live
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
              Send a private demo link, or paste one script tag into your site to publish the
              widget.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
