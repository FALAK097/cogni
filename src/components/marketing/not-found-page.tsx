import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { ArrowRight } from "@/components/icons";
import { EdgeSkyAscii } from "@/components/marketing/visuals/edge-sky-ascii";
import { BRAND } from "@/lib/brand";

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="container-page flex h-16 w-full items-center">
        <Link
          to="/"
          aria-label={`${BRAND.name} home`}
          className="inline-flex min-h-12 items-center gap-3 rounded-lg pr-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <CogniMascot size={44} mood="idle" />
          <span className="text-xl font-semibold tracking-tight">{BRAND.name}</span>
        </Link>
      </header>

      <main className="container-page grid w-full flex-1 items-center gap-12 py-16 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="text-sm font-semibold text-primary">404</p>
          <h1 className="mt-3 max-w-md font-display text-display text-foreground">
            This page is off the queue.
          </h1>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-muted-foreground">
            The page may have moved, or the link is no longer available.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Back to home
              <ArrowRight className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/sign-in"
              className="inline-flex h-12 items-center justify-center rounded-full bg-muted px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Sign in
            </Link>
          </div>
        </div>
        <div className="relative h-60 w-full sm:h-80">
          <EdgeSkyAscii className="absolute inset-0 size-full" />
        </div>
      </main>
    </div>
  );
}
