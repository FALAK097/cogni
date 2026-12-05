import type { Metadata } from "next";
import Link from "next/link";

import { MarketingShell } from "@/components/marketing/marketing-shell";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Support",
  description: "Find Cogni setup guides and contact the team for help with your workspace.",
  alternates: { canonical: "/support" },
};

const guides = [
  {
    title: "Set up Cogni",
    description: "Follow the full path from a new workspace to a published support agent.",
    href: "/docs/getting-started",
    label: "Getting started",
  },
  {
    title: "Improve an answer",
    description: "Check indexed sources, refresh content, and test the draft before publishing.",
    href: "/docs/knowledge-sources",
    label: "Knowledge sources",
  },
  {
    title: "Install the website widget",
    description:
      "Review the loader, authorized domains, Content Security Policy, and launch checks.",
    href: "/docs/widget-installation",
    label: "Widget installation",
  },
  {
    title: "Work a conversation",
    description: "Learn inbox triage, assignment, internal notes, and human takeover.",
    href: "/docs/inbox-conversations",
    label: "Inbox and conversations",
  },
] as const;

export default function SupportPage() {
  return (
    <MarketingShell>
      <div className="mx-auto w-full max-w-[1120px] px-5 py-12 sm:px-6 sm:py-16 md:py-20">
        <header className="max-w-3xl">
          <p className="mb-4 text-xs font-bold tracking-[0.14em] text-brand uppercase">
            Cogni / Support
          </p>
          <h1 className="font-display text-[clamp(2.8rem,6vw,4.8rem)] leading-[1.02] font-[520] tracking-[-0.05em] text-foreground text-balance">
            Help for the work you’re doing.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Find a practical guide for setting up your agent, publishing the widget, or handling a
            customer conversation.
          </p>
        </header>

        <section aria-labelledby="support-guides" className="mt-12 sm:mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
            <div>
              <p className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
                Product guides
              </p>
              <h2
                id="support-guides"
                className="mt-2 font-display text-2xl font-[520] tracking-[-0.035em] sm:text-3xl"
              >
                Start with the part you need.
              </h2>
            </div>
            <Link
              href="/docs"
              className="text-sm font-medium text-brand underline-offset-4 hover:underline"
            >
              Browse all documentation <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {guides.map((guide, index) => (
              <li key={guide.href}>
                <Link
                  href={guide.href}
                  className="group flex h-full min-h-44 flex-col justify-between rounded-2xl border border-border/80 bg-background p-6 transition-colors hover:border-brand/40 hover:bg-brand-tint/30 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                >
                  <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                    0{index + 1}
                  </span>
                  <span className="mt-7 block">
                    <span className="font-display text-xl font-[520] tracking-[-0.025em] text-foreground">
                      {guide.title}
                    </span>
                    <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                      {guide.description}
                    </span>
                  </span>
                  <span className="mt-5 text-sm font-medium text-brand">
                    {guide.label} <span aria-hidden="true">↗</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12 flex flex-col gap-6 rounded-3xl bg-brand-tint/55 p-6 sm:mt-16 sm:flex-row sm:items-center sm:justify-between sm:p-9">
          <div className="max-w-xl">
            <p className="text-xs font-bold tracking-[0.14em] text-brand uppercase">Still stuck?</p>
            <h2 className="mt-2 font-display text-2xl font-[520] tracking-[-0.035em] sm:text-3xl">
              Tell us what happened.
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Include the workspace, the page or workflow, and what you expected to happen. Please
              leave passwords and API secrets out of your message.
            </p>
          </div>
          <Link href="/contact" className={cn(buttonVariants({ size: "lg" }), "shrink-0")}>
            Contact support
          </Link>
        </section>

        <p className="mt-8 text-sm text-muted-foreground">
          Review how Cogni handles information in our{" "}
          <Link href="/privacy-policy" className="text-brand underline underline-offset-4">
            Privacy Policy
          </Link>{" "}
          or read the{" "}
          <Link href="/terms" className="text-brand underline underline-offset-4">
            Terms of Service
          </Link>
          .
        </p>
      </div>
    </MarketingShell>
  );
}
