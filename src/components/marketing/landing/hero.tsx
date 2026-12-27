import { Link } from "@tanstack/react-router";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import { ArrowRight, Calendar, Check, LinkIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

export function LandingHero({ onRequestDemo }: { onRequestDemo: () => void }) {
  return (
    <section className="relative overflow-hidden bg-paper">
      <div className="mx-auto grid max-w-[1200px] items-center gap-14 px-4 pt-10 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-10 lg:px-8 lg:pt-20 lg:pb-24">
        <div className="relative z-10">
          <h1 className="font-display text-[2.3rem] leading-[0.98] font-semibold tracking-[-0.045em] text-foreground sm:text-[3.4rem] lg:text-[3.1rem] xl:text-[3.75rem]">
            Your website should
            <br />
            <span className="mt-1.5 inline-block rounded-[0.8rem] bg-primary px-2.5 pb-1 text-primary-foreground">
              book the job.
            </span>
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-[1.6] text-muted-foreground sm:text-xl">
            Cogni is a branded AI support and lead-capture agent trained on your business website.
            It answers questions, captures leads, books jobs, and automates routine work inside one
            live shared inbox — live in minutes from one URL.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button type="button" onClick={onRequestDemo} className="h-12 gap-2 px-6 text-base">
              See it on your site
              <ArrowRight size={17} />
            </Button>
            <Link
              to="/sign-in"
              className="inline-flex h-12 items-center justify-center rounded-full bg-background px-6 text-base font-medium text-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-surface-rail active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              Sign in to your workspace
            </Link>
          </div>
        </div>

        <HeroComposition />
      </div>
    </section>
  );
}

function HeroComposition() {
  return (
    <div className="relative mx-auto w-full max-w-[560px] lg:max-w-[540px]" aria-hidden="true">
      <div className="absolute top-2 right-0 h-[58%] w-[84%] rounded-[2.5rem] bg-tab-sky" />
      <div className="absolute bottom-14 -left-2 size-20 rounded-full bg-tab-butter sm:-left-4 sm:size-28" />
      <div className="absolute -top-2 left-8 size-4 rounded-full bg-lime sm:left-12 sm:size-5" />

      <div className="relative z-10">
        <div className="w-full rounded-[1.9rem] bg-background p-4 pb-8 sm:w-[88%] sm:p-5 sm:pb-10">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pine-chrome font-display text-sm font-semibold text-white">
              S
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">Summit Roofing</p>
              <p className="truncate text-xs text-muted-foreground">
                Storm damage &amp; roof repair
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-semibold text-foreground">
              <span className="size-1.5 rounded-full bg-success" />
              Online
            </span>
          </div>

          <div className="mt-4 space-y-3">
            <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-pine-chrome px-3.5 py-2.5 text-[13px] leading-relaxed text-white sm:text-sm">
              Water is dripping through the living room ceiling after the storm.
            </p>
            <div className="flex items-start gap-2">
              <CogniMascot size={22} mood="happy" trackCursor={false} />
              <div className="max-w-[86%]">
                <p className="rounded-2xl rounded-tl-md bg-surface-subtle px-3.5 py-2.5 text-[13px] leading-relaxed text-foreground sm:text-sm">
                  That&apos;s an emergency leak. I can get a roofer out tomorrow between 8 and 10
                  AM. Want me to hold that slot?
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-rail px-2 py-1 text-[11px] font-medium text-muted-foreground">
                    <LinkIcon size={12} />
                    Storm damage page
                  </span>
                  <span className="rounded-full bg-tag-bg px-2 py-1 text-[11px] font-semibold text-tag-fg">
                    Urgent
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl bg-brand-tint p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Calendar size={18} className="mt-0.5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Roof leak inspection</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Tomorrow · 8–10 AM · Slot held
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-background px-2.5 py-1 text-[11px] font-semibold text-primary">
                Confirm
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-20 -mt-4 ml-auto w-[92%] rounded-[1.6rem] bg-pine-chrome p-4 text-white sm:-mt-6 sm:w-[58%]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-white/65">Shared inbox</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-lime px-2.5 py-1 text-[11px] font-semibold text-pine-chrome">
              <Check size={12} />
              Booked
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            <ClientAvatar seed="hannah-brooks" alt="" size={34} variant="profiles" shape="circle" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Hannah Brooks</p>
              <p className="truncate text-xs text-white/65">78704 · Storm damage</p>
            </div>
          </div>
          <div className="mt-3 space-y-1.5 text-xs text-white/80">
            <p className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-lime" />
              Lead saved to CRM
            </p>
            <p className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-tab-sky" />
              Assigned to dispatch
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
