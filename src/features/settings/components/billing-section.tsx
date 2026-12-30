"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { ArrowRight, Check, ExternalLink, Loader2, RefreshCw } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  createBillingCheckout,
  createBillingPortal,
  getWorkspaceBilling,
  reconcileBilling,
} from "@/features/billing/server-fn";
import { PLAN_CATALOG, type BillingInterval, type PaidPlanId } from "@/lib/billing/plans";
import { BRAND } from "@/lib/brand";
import { GITHUB_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";

function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.valueOf())) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function UsageStat({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number | null | undefined;
}) {
  const ratio =
    typeof limit === "number" && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : null;

  return (
    <div className="rounded-xl bg-muted/60 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className="font-mono text-sm font-semibold text-foreground">
          {used.toLocaleString()}
          {typeof limit === "number" ? ` / ${limit.toLocaleString()}` : " / Unlimited"}
        </span>
      </div>
      {ratio !== null ? (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-background">
          <div className="h-full rounded-full bg-primary" style={{ width: `${ratio}%` }} />
        </div>
      ) : null}
    </div>
  );
}

export function BillingSection({
  initialPlan,
  initialInterval,
}: {
  initialPlan?: string;
  initialInterval?: string;
}) {
  const queryClient = useQueryClient();
  const [interval, setInterval] = useState<BillingInterval>(
    initialInterval === "annual" ? "annual" : "monthly",
  );
  const [pendingPlan, setPendingPlan] = useState<PaidPlanId | null>(null);

  const billingQuery = useQuery({
    queryKey: ["settings", "billing"],
    queryFn: () => getWorkspaceBilling(),
  });

  const checkoutMutation = useMutation({
    mutationFn: (input: { plan: PaidPlanId; interval: BillingInterval }) =>
      createBillingCheckout({ data: input }),
    onSuccess: (result) => {
      if (result.error) {
        toast.error(result.error);
        setPendingPlan(null);
        return;
      }
      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }
      if (result.portalUrl) {
        window.location.assign(result.portalUrl);
        return;
      }
      setPendingPlan(null);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not start checkout.");
      setPendingPlan(null);
    },
  });

  const portalMutation = useMutation({
    mutationFn: () => createBillingPortal(),
    onSuccess: (result) => {
      if (result.error) {
        toast.error(result.error);
        return;
      }
      if (result.portalUrl) {
        window.location.assign(result.portalUrl);
      }
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not open billing portal.");
    },
  });

  const reconcileMutation = useMutation({
    mutationFn: () => reconcileBilling(),
    onSuccess: async (result) => {
      if (!result.ok) {
        toast.error(result.error ?? "Could not sync billing.");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["settings", "billing"] });
      toast.success("Billing status synced.");
    },
    onError: () => {
      toast.error("Could not sync billing.");
    },
  });

  if (billingQuery.isPending) {
    return (
      <section aria-labelledby="settings-billing-heading">
        <h2
          id="settings-billing-heading"
          className="font-display text-base font-semibold tracking-tight text-foreground"
        >
          Billing
        </h2>
        <div className="mt-3 flex min-h-36 items-center justify-center rounded-2xl bg-muted/40 p-6 text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
          Loading billing…
        </div>
      </section>
    );
  }

  if (billingQuery.isError || !billingQuery.data) {
    return (
      <section aria-labelledby="settings-billing-heading">
        <h2
          id="settings-billing-heading"
          className="font-display text-base font-semibold tracking-tight text-foreground"
        >
          Billing
        </h2>
        <div className="mt-3 rounded-2xl bg-muted/40 p-6 text-sm text-muted-foreground">
          <p>Could not load billing status.</p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void billingQuery.refetch()}
            className="mt-3 min-h-11 bg-background text-foreground hover:bg-accent"
          >
            Try again
          </Button>
        </div>
      </section>
    );
  }

  const data = billingQuery.data;
  const highlightedPlan =
    initialPlan === "starter" ? "STARTER" : initialPlan === "growth" ? "GROWTH" : null;
  const renewalDate = formatDate(data.subscription?.currentPeriodEnd);

  return (
    <section aria-labelledby="settings-billing-heading" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="settings-billing-heading"
          className="font-display text-base font-semibold tracking-tight text-foreground"
        >
          Billing
        </h2>
        {!data.selfHosted && data.canManage && data.subscription?.hasPendingCheckout ? (
          <Button
            type="button"
            variant="secondary"
            disabled={reconcileMutation.isPending}
            onClick={() => reconcileMutation.mutate()}
            className="min-h-11 gap-2 rounded-xl bg-muted text-sm text-foreground hover:bg-accent sm:min-h-10"
          >
            <RefreshCw
              className={cn("size-4", reconcileMutation.isPending && "animate-spin")}
              aria-hidden="true"
            />
            Sync status
          </Button>
        ) : null}
      </div>

      {data.selfHosted ? (
        <div className="rounded-2xl bg-muted/50 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-base font-semibold text-foreground">
                Self-hosted (MIT Open Source)
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                No subscription required. All workspace features run on your own Cloudflare
                infrastructure.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="/guides/self-hosting-cogni"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-background px-4 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97]"
              >
                Self-hosting guide
              </a>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97]"
              >
                GitHub
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <UsageStat
              label="Conversations (this month)"
              used={data.usage.monthlyConversations}
              limit={null}
            />
            <UsageStat label="Team members" used={data.usage.members} limit={null} />
            <UsageStat label="Knowledge sources" used={data.usage.knowledgeSources} limit={null} />
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-muted/50 p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-base font-semibold text-foreground">{data.planLabel}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {data.effectivePlan !== "NONE"
                    ? `${data.subscription?.interval === "ANNUAL" ? "Yearly" : "Monthly"} billing${
                        renewalDate
                          ? data.subscription?.cancelAtPeriodEnd
                            ? ` · Ends ${renewalDate}`
                            : ` · Renews ${renewalDate}`
                          : ""
                      }`
                    : "Choose a plan below or self-host Cogni for free under MIT."}
                </p>
              </div>
              {data.canManage && data.subscription?.hasCustomer ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={portalMutation.isPending}
                  onClick={() => portalMutation.mutate()}
                  className="min-h-11 gap-2 rounded-xl bg-background px-4 text-sm font-medium text-foreground hover:bg-accent"
                >
                  {portalMutation.isPending ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ExternalLink className="size-4" aria-hidden="true" />
                  )}
                  Manage billing
                </Button>
              ) : null}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <UsageStat
                label="Conversations (this month)"
                used={data.usage.monthlyConversations}
                limit={data.limits?.monthlyConversations}
              />
              <UsageStat
                label="Team members"
                used={data.usage.members}
                limit={data.limits?.members}
              />
              <UsageStat
                label="Knowledge sources"
                used={data.usage.knowledgeSources}
                limit={data.limits?.knowledgeSources}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <fieldset className="m-0 inline-flex rounded-full border-0 bg-muted p-1">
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
                      "min-h-10 cursor-pointer rounded-full px-4 text-xs font-semibold transition-[background-color,color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:text-sm",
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

            <Link
              to="/refund-policy"
              className="inline-flex min-h-10 items-center text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline sm:text-sm"
            >
              7-day refund policy
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {PLAN_CATALOG.map((plan) => {
              const isCurrent = data.effectivePlan === plan.id;
              const isHighlighted =
                highlightedPlan === plan.id || (highlightedPlan === null && plan.featured);
              const price =
                plan.id === "ENTERPRISE"
                  ? "Custom"
                  : interval === "annual"
                    ? `$${plan.annualMonthlyPriceUsd}`
                    : `$${plan.monthlyPriceUsd}`;
              const isBusy = pendingPlan === plan.id && checkoutMutation.isPending;

              return (
                <div
                  key={plan.id}
                  className={cn(
                    "flex flex-col rounded-2xl p-5",
                    isHighlighted ? "bg-muted" : "bg-muted/45",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-foreground">{plan.name}</h3>
                    {isCurrent ? (
                      <span className="text-xs font-semibold text-success">Current</span>
                    ) : plan.featured ? (
                      <span className="text-xs font-semibold text-primary">Popular</span>
                    ) : null}
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-xl font-semibold tracking-tight text-foreground">
                      {price}
                    </span>
                    {plan.id !== "ENTERPRISE" ? (
                      <span className="text-sm text-muted-foreground">/mo</span>
                    ) : null}
                  </div>
                  <p className="mt-1 min-h-5 text-xs text-muted-foreground">
                    {plan.id === "ENTERPRISE"
                      ? "Annual agreements"
                      : interval === "annual"
                        ? `Billed $${plan.annualTotalUsd}/year`
                        : "Billed monthly"}
                  </p>
                  <ul className="mt-4 space-y-2 text-xs text-muted-foreground">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check
                          className="mt-0.5 size-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-5">
                    {plan.id === "ENTERPRISE" ? (
                      <a
                        href={`mailto:hello@morrowoodstudio.dev?subject=${encodeURIComponent(
                          `${BRAND.name} Enterprise`,
                        )}`}
                        className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-background text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97]"
                      >
                        Contact us
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </a>
                    ) : (
                      <Button
                        type="button"
                        disabled={
                          !data.canManage ||
                          isCurrent ||
                          !data.dodoConfigured ||
                          checkoutMutation.isPending
                        }
                        onClick={() => {
                          setPendingPlan(plan.id as PaidPlanId);
                          checkoutMutation.mutate({
                            plan: plan.id as PaidPlanId,
                            interval,
                          });
                        }}
                        className={cn(
                          "h-11 w-full gap-1.5 rounded-xl text-sm font-semibold",
                          isHighlighted
                            ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                            : "bg-background text-foreground hover:bg-accent",
                        )}
                      >
                        {isBusy ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : null}
                        {isCurrent
                          ? "Active plan"
                          : !data.dodoConfigured
                            ? "Checkout unavailable"
                            : plan.ctaLabel}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
