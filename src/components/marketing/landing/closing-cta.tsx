import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Check, Globe } from "@/components/icons";
import { Button } from "@/components/ui/button";

const SETUP_ITEMS = ["Brand and logo", "Services and hours", "Starter answers"];

export function ClosingCta({ onRequestDemo }: { onRequestDemo: () => void }) {
  return (
    <section
      aria-labelledby="closing-heading"
      className="bg-background px-4 pt-16 pb-4 sm:px-6 sm:pt-24 sm:pb-6 lg:px-8"
    >
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 overflow-hidden rounded-[2.5rem] bg-primary px-6 py-12 text-primary-foreground sm:px-12 sm:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:px-16 lg:py-20">
        <div>
          <h2
            id="closing-heading"
            className="max-w-lg font-display text-3xl leading-[1.02] font-semibold tracking-[-0.04em] text-primary-foreground sm:text-4xl lg:text-5xl"
          >
            See Cogni answer on your own site.
          </h2>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-primary-foreground/75 sm:text-lg">
            Send your website and the trade you work in. We&apos;ll set up a walkthrough built
            around your services, hours, and booking flow.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="secondary"
              onClick={onRequestDemo}
              className="h-12 bg-background px-6 text-base text-foreground hover:bg-paper"
            >
              Request a walkthrough
            </Button>
            <Link
              to="/sign-in"
              className="inline-flex h-12 items-center justify-center rounded-full bg-white/15 px-6 text-base font-medium text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-white/25 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              Sign in
            </Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-sm" aria-hidden="true">
          <div className="rounded-[1.9rem] bg-background p-5 text-foreground">
            <div className="flex items-center gap-2.5">
              <CogniMascot size={28} mood="happy" trackCursor={false} />
              <div>
                <p className="text-sm font-semibold">New agent</p>
                <p className="text-xs text-muted-foreground">Built from your website</p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-full bg-surface-subtle px-4 py-3">
              <Globe size={16} className="shrink-0 text-muted-foreground" />
              <span className="truncate font-mono text-xs text-foreground">summitroofing.com</span>
              <span className="ml-auto shrink-0 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">
                Scan
              </span>
            </div>

            <div className="mt-3 space-y-1.5">
              {SETUP_ITEMS.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2.5 rounded-xl bg-paper px-3.5 py-2.5 text-sm text-foreground"
                >
                  <Check size={16} className="shrink-0 text-primary" />
                  {item}
                </div>
              ))}
            </div>
          </div>
          <div className="absolute -bottom-3 -left-1 rounded-full bg-lime px-3.5 py-2 text-xs font-semibold text-pine-chrome sm:-left-3">
            Live on any site
          </div>
        </div>
      </div>
    </section>
  );
}
