import { useState } from "react";
import { Link } from "@tanstack/react-router";

import { ArrowRight, Check, Github, Globe, ShieldCheck } from "@/components/icons";
import { PLAN_CATALOG, type BillingInterval } from "@/lib/billing/plans";
import { BRAND } from "@/lib/brand";
import { GITHUB_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";

export function PricingSection() {
  const [interval, setInterval] = useState<BillingInterval>("monthly");

  return (
    <section id="pricing" className="scroll-mt-24 bg-background py-16 sm:py-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-3xl leading-[1.08] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl lg:text-[2.75rem]">
              Simple hosted pricing.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
              Pick a monthly or yearly managed plan on Cloudflare&apos;s edge — or self-host the
              full MIT open-source stack for free.
            </p>
          </div>

          <fieldset className="m-0 inline-flex w-fit shrink-0 rounded-full border-0 bg-muted p-1">
            <legend className="sr-only">Billing interval</legend>
            {(
              [
                { id: "monthly", label: "Monthly" },
                { id: "annual", label: "Yearly · Save up to 18%" },
              ] as const
            ).map((option) => {
              const active = interval === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setInterval(option.id)}
                  className={cn(
                    "min-h-11 cursor-pointer rounded-full px-4 text-sm font-semibold transition-[background-color,color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                    active
                      ? "bg-background text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </fieldset>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-3 lg:gap-6">
          {PLAN_CATALOG.map((plan) => {
            const isEnterprise = plan.id === "ENTERPRISE";
            const monthlyDisplay =
              interval === "annual" ? plan.annualMonthlyPriceUsd : plan.monthlyPriceUsd;
            const planParam = plan.id === "STARTER" ? "starter" : "growth";

            return (
              <article
                key={plan.id}
                className={cn(
                  "flex min-w-0 flex-col rounded-[28px] p-6 sm:p-7",
                  plan.featured ? "bg-muted" : "bg-muted/40",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-xl font-semibold tracking-[-0.025em] text-foreground">
                    {plan.name}
                  </h3>
                  {plan.featured ? (
                    <span className="text-xs font-semibold text-primary">Most popular</span>
                  ) : null}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{plan.tagline}</p>

                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="text-4xl font-semibold tracking-[-0.04em] text-foreground">
                    {isEnterprise ? "Custom" : `$${monthlyDisplay}`}
                  </span>
                  {!isEnterprise ? (
                    <span className="text-sm font-medium text-muted-foreground">/mo</span>
                  ) : null}
                </div>
                <p className="mt-1.5 min-h-5 text-xs text-muted-foreground">
                  {isEnterprise
                    ? "Tailored for agencies & multi-brand teams"
                    : interval === "annual"
                      ? `Billed $${plan.annualTotalUsd}/year · Save ${plan.savingsPercent}%`
                      : "Billed monthly · Cancel anytime"}
                </p>

                <ul className="mt-6 space-y-2.5 text-sm text-muted-foreground">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="text-foreground/90">{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-7">
                  {isEnterprise ? (
                    <a
                      href={`mailto:hello@morrowoodstudio.dev?subject=${encodeURIComponent(
                        `${BRAND.name} Enterprise Inquiry`,
                      )}`}
                      className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-background px-6 text-sm font-semibold text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                    >
                      Contact us
                      <ArrowRight
                        className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </a>
                  ) : (
                    <Link
                      to="/sign-in"
                      search={{ plan: planParam, interval }}
                      className={cn(
                        "group inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                        plan.featured
                          ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                          : "bg-background text-foreground hover:bg-accent",
                      )}
                    >
                      {plan.ctaLabel}
                      <ArrowRight
                        className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Every paid plan includes a{" "}
          <Link
            to="/refund-policy"
            className="font-medium text-primary underline underline-offset-4 transition-opacity duration-150 ease-out hover:opacity-80"
          >
            7-day refund policy
          </Link>
          .
        </p>

        <div className="mt-8 grid items-center gap-8 rounded-[28px] bg-muted/45 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10">
          <div>
            <h3 className="text-2xl leading-tight font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
              Or self-host Cogni for free.
            </h3>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Cogni is open source under the MIT License. Deploy the exact same codebase to your own
              Cloudflare account with zero license fees and complete data ownership.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <a
                href="/guides/self-hosting-cogni"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                Self-hosting guide
                <ArrowRight
                  className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-background px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <Github className="size-4" aria-hidden="true" />
                View on GitHub
              </a>
            </div>
          </div>

          <div
            aria-label="Self-hosting architecture overview"
            className="grid gap-3 rounded-2xl bg-background p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3">
              <span className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                <Github className="size-4 text-primary" aria-hidden="true" />
                GitHub repository
              </span>
              <span className="font-mono text-xs font-medium text-muted-foreground">MIT</span>
            </div>
            <div
              className="flex justify-center text-xs font-medium text-muted-foreground"
              aria-hidden="true"
            >
              ↓
            </div>
            <div className="rounded-xl bg-muted/60 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                  <Globe className="size-4 text-primary" aria-hidden="true" />
                  Your Cloudflare account
                </span>
                <span className="font-mono text-xs font-medium text-muted-foreground">
                  SELF_HOSTED=true
                </span>
              </div>
              <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-muted-foreground">
                Workers · D1 · R2 · Vectorize · Queues · Workflows · Email Sending
              </p>
            </div>
            <div
              className="flex justify-center text-xs font-medium text-muted-foreground"
              aria-hidden="true"
            >
              ↓
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-success-muted px-4 py-3">
              <span className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                <ShieldCheck className="size-4 text-success" aria-hidden="true" />
                Full features, your data
              </span>
              <span className="font-mono text-xs font-semibold text-success">$0 / mo license</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
