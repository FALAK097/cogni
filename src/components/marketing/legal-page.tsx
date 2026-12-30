import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { BRAND } from "@/lib/brand";

export function LegalPage({
  title,
  effectiveDate,
  sibling,
  children,
}: {
  title: string;
  effectiveDate: string;
  sibling: { to: "/privacy-policy" | "/terms" | "/refund-policy"; label: string };
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-paper px-4 pt-6 pb-14 text-foreground sm:px-6 sm:pt-10">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2.5 text-foreground transition-opacity duration-150 ease-out hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <CogniMascot size={44} mood="idle" />
            <span className="text-xl font-semibold tracking-tight">{BRAND.name}</span>
          </Link>
          <Link
            to={sibling.to}
            className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {sibling.label}
          </Link>
        </header>

        <main className="mt-8 sm:mt-12">
          <article>
            <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-foreground sm:text-4xl">
              {title}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">{effectiveDate}</p>

            <div className="mt-9 space-y-8 sm:mt-10 sm:space-y-10">{children}</div>
          </article>
        </main>

        <footer className="mt-14 flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-end">
          <nav aria-label="Legal" className="flex flex-wrap items-center gap-5">
            <Link
              to="/"
              className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Home
            </Link>
            <Link
              to="/privacy-policy"
              className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Terms
            </Link>
            <Link
              to="/refund-policy"
              className="inline-flex min-h-11 items-center transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Refund Policy
            </Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-lg font-semibold tracking-tight text-foreground sm:text-xl">
        {title}
      </h2>
      <div className="mt-2 space-y-3 text-[15px] leading-7 text-muted-foreground sm:text-base">
        {children}
      </div>
    </section>
  );
}

export const legalLinkClass =
  "font-medium text-primary underline underline-offset-4 transition-opacity duration-150 ease-out hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
