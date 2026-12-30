"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
} from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  createBillingCheckout,
  createBillingPortal,
  getWorkspaceBilling,
  reconcileBilling,
} from "@/features/billing/server-fn";
import { PLAN_CATALOG, type BillingInterval, type PaidPlanId } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

const BILLING_QUERY_KEY = ["settings", "billing"] as const;
const CONTACT_EMAIL = "hello@morrowoodstudio.dev";
const REVIEW_STATUSES = new Set(["PAST_DUE", "ON_HOLD", "CANCELLED"]);

function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.valueOf())) return null;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatLimit(limit: number | null | undefined): string {
  return typeof limit === "number" ? limit.toLocaleString() : "Unlimited";
}

function NoticeBanner({
  tone = "info",
  children,
}: {
  tone?: "info" | "warning";
  children: React.ReactNode;
}) {
  const warning = tone === "warning";
  return (
    <div
      role={warning ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-2xl p-3.5 text-sm sm:p-4",
        warning ? "bg-destructive/10 text-destructive" : "bg-primary/[0.05] text-foreground",
      )}
    >
      {warning ? (
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      ) : (
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      )}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function ActiveAction({ label, onActiveAction }: { label: string; onActiveAction?: () => void }) {
  if (onActiveAction) {
    return (
      <Button
        type="button"
        onClick={onActiveAction}
        className="min-h-11 rounded-xl px-5 text-sm font-semibold"
      >
        {label}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Button>
    );
  }

  return (
    <Link
      to="/inbox"
      className={buttonVariants({
        className: "min-h-11 rounded-xl px-5 text-sm font-semibold",
      })}
    >
      {label}
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  );
}

function SyncStatusButton({ isPending, onSync }: { isPending: boolean; onSync: () => void }) {
  return (
    <Button
      type="button"
      variant="secondary"
      disabled={isPending}
      onClick={onSync}
      className="min-h-11 gap-2 rounded-xl bg-muted px-4 text-sm font-medium text-foreground hover:bg-accent"
    >
      <RefreshCw
        className={cn("size-4", isPending && "animate-spin motion-reduce:animate-none")}
        aria-hidden="true"
      />
      Sync status
    </Button>
  );
}

function StatusWarning({
  status,
  cancelAtPeriodEnd,
  currentPeriodEnd,
}: {
  status: string;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
}) {
  if (!REVIEW_STATUSES.has(status)) return null;
  const endDate = formatDate(currentPeriodEnd);
  const message =
    status === "PAST_DUE"
      ? "Payment is past due. Update billing to avoid interruption."
      : status === "ON_HOLD"
        ? "This subscription is on hold. Update billing to restore access."
        : cancelAtPeriodEnd
          ? endDate
            ? `Subscription is cancelled and ends on ${endDate}.`
            : "Subscription is cancelled."
          : "Subscription is cancelled.";

  return (
    <NoticeBanner tone="warning">
      <p>{message}</p>
    </NoticeBanner>
  );
}

export function BillingPaywall({
  workspaceName,
  stats,
  activeActionLabel = "Open workspace",
  onActiveAction,
  returnTo,
  notice,
}: {
  workspaceName: string;
  stats?: { sources: number; qaPairs: number };
  activeActionLabel?: string;
  onActiveAction?: () => void;
  returnTo: "onboarding" | "billing";
  notice?: string | null;
}) {
  const queryClient = useQueryClient();
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [pendingPlan, setPendingPlan] = useState<PaidPlanId | null>(null);

  const billingQuery = useQuery({
    queryKey: BILLING_QUERY_KEY,
    queryFn: () => getWorkspaceBilling(),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const checkoutMutation = useMutation({
    mutationFn: (input: { plan: PaidPlanId; interval: BillingInterval }) =>
      createBillingCheckout({ data: { ...input, returnTo } }),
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
      if (result.billingManagementRequired) {
        toast.message("Manage this subscription from the billing portal.");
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
      await queryClient.invalidateQueries({ queryKey: BILLING_QUERY_KEY });
      if (result.state === "active") {
        toast.success("Subscription active.");
      } else if (result.state === "pending") {
        toast.message("Payment is still processing.");
      } else {
        toast.success("Billing status synced.");
      }
    },
    onError: () => {
      toast.error("Could not sync billing.");
    },
  });

  const syncStatus = () => reconcileMutation.mutate();

  if (billingQuery.isPending) {
    return (
      <section
        aria-labelledby="billing-paywall-heading"
        className="mx-auto flex w-full max-w-5xl flex-col gap-4"
      >
        <h1 id="billing-paywall-heading" className="sr-only">
          Billing
        </h1>
        <div className="flex min-h-40 items-center justify-center rounded-2xl bg-muted/40 p-6 text-sm text-muted-foreground">
          <Loader2
            className="mr-2 size-4 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          Loading billing…
        </div>
      </section>
    );
  }

  if (billingQuery.isError || !billingQuery.data) {
    return (
      <section
        aria-labelledby="billing-paywall-heading"
        className="mx-auto flex w-full max-w-5xl flex-col gap-4"
      >
        <h1 id="billing-paywall-heading" className="sr-only">
          Billing
        </h1>
        <div className="rounded-2xl bg-muted/40 p-6 text-sm text-muted-foreground">
          <p>Could not load billing status.</p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void billingQuery.refetch()}
            className="mt-3 min-h-11 rounded-xl bg-background px-4 text-sm font-medium text-foreground hover:bg-accent"
          >
            Try again
          </Button>
        </div>
      </section>
    );
  }

  const data = billingQuery.data;
  const subscription = data.subscription;
  const hasPendingCheckout = Boolean(subscription?.hasPendingCheckout);
  const showSync = !data.selfHosted && data.canManage && hasPendingCheckout;

  return (
    <section
      aria-labelledby="billing-paywall-heading"
      className="mx-auto flex w-full max-w-5xl flex-col gap-6"
    >
      <h1 id="billing-paywall-heading" className="sr-only">
        {data.effectivePlan !== "NONE" ? "Billing" : `Activate ${workspaceName}`}
      </h1>

      {notice ? <NoticeBanner>{notice}</NoticeBanner> : null}

      {data.selfHosted ? (
        <div className="rounded-2xl bg-muted/40 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2.5">
            <CogniMascot size={24} mood="happy" trackCursor={false} />
            <p className="text-xs font-medium text-primary sm:text-sm">Self-hosted</p>
          </div>
          <h2 className="mt-3 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {workspaceName} is unlocked
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Self-hosted mode. No subscription required.
          </p>
          <div className="mt-5">
            <ActiveAction label={activeActionLabel} onActiveAction={onActiveAction} />
          </div>
        </div>
      ) : data.effectivePlan !== "NONE" ? (
        <div className="flex flex-col gap-4 rounded-2xl bg-muted/40 p-6 sm:p-8">
          {subscription && REVIEW_STATUSES.has(subscription.status) ? (
            <StatusWarning
              status={subscription.status}
              cancelAtPeriodEnd={subscription.cancelAtPeriodEnd}
              currentPeriodEnd={subscription.currentPeriodEnd}
            />
          ) : null}

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                  {data.planLabel}
                </h2>
                {subscription?.status ? (
                  <span
                    className={cn(
                      "text-xs font-semibold",
                      subscription.status === "ACTIVE"
                        ? "text-success"
                        : REVIEW_STATUSES.has(subscription.status)
                          ? "text-destructive"
                          : "text-muted-foreground",
                    )}
                  >
                    {subscription.status === "ACTIVE"
                      ? "Active"
                      : subscription.status.replaceAll("_", " ")}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {subscription?.interval === "ANNUAL" ? "Yearly billing" : "Monthly billing"}
                {subscription?.cancelAtPeriodEnd
                  ? formatDate(subscription?.currentPeriodEnd)
                    ? ` · Ends ${formatDate(subscription?.currentPeriodEnd)}`
                    : " · Cancels at period end"
                  : formatDate(subscription?.currentPeriodEnd)
                    ? ` · Renews ${formatDate(subscription?.currentPeriodEnd)}`
                    : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {showSync ? (
                <SyncStatusButton isPending={reconcileMutation.isPending} onSync={syncStatus} />
              ) : null}
              {data.canManage && subscription?.hasCustomer ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={portalMutation.isPending}
                  onClick={() => portalMutation.mutate()}
                  className="min-h-11 gap-2 rounded-xl bg-background px-4 text-sm font-medium text-foreground hover:bg-accent"
                >
                  {portalMutation.isPending ? (
                    <Loader2
                      className="size-4 animate-spin motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  ) : (
                    <ExternalLink className="size-4" aria-hidden="true" />
                  )}
                  Manage billing
                </Button>
              ) : null}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-background px-3.5 py-3">
              <p className="text-xs font-medium text-muted-foreground">Conversations this month</p>
              <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                {data.usage.monthlyConversations.toLocaleString()} /{" "}
                {formatLimit(data.limits?.monthlyConversations)}
              </p>
            </div>
            <div className="rounded-xl bg-background px-3.5 py-3">
              <p className="text-xs font-medium text-muted-foreground">Team members</p>
              <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                {data.usage.members.toLocaleString()} / {formatLimit(data.limits?.members)}
              </p>
            </div>
            <div className="rounded-xl bg-background px-3.5 py-3">
              <p className="text-xs font-medium text-muted-foreground">Knowledge sources</p>
              <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                {data.usage.knowledgeSources.toLocaleString()} /{" "}
                {formatLimit(data.limits?.knowledgeSources)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ActiveAction label={activeActionLabel} onActiveAction={onActiveAction} />
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <CogniMascot size={26} />
              <p className="text-xs font-medium tracking-wide text-primary uppercase sm:text-sm">
                Activate Cogni
              </p>
            </div>
            <h2 className="text-lg font-semibold tracking-tight break-words text-foreground sm:text-xl">
              Activate {workspaceName}
            </h2>
            {stats ? (
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-muted/60 px-3 py-1.5 text-xs font-medium tabular-nums text-muted-foreground">
                  {stats.sources.toLocaleString()} {stats.sources === 1 ? "source" : "sources"}
                </span>
                <span className="rounded-full bg-muted/60 px-3 py-1.5 text-xs font-medium tabular-nums text-muted-foreground">
                  {stats.qaPairs.toLocaleString()} Q&A {stats.qaPairs === 1 ? "pair" : "pairs"}
                </span>
              </div>
            ) : null}
            <p className="text-sm text-muted-foreground">
              Choose a plan to keep {workspaceName} live.
            </p>
          </div>

          {subscription && REVIEW_STATUSES.has(subscription.status) ? (
            <StatusWarning
              status={subscription.status}
              cancelAtPeriodEnd={subscription.cancelAtPeriodEnd}
              currentPeriodEnd={subscription.currentPeriodEnd}
            />
          ) : null}

          {!data.canManage ? (
            <NoticeBanner>
              <p>Only workspace owners can activate this workspace.</p>
            </NoticeBanner>
          ) : null}

          {!data.dodoConfigured ? (
            <NoticeBanner>
              <p>
                Checkout isn’t available in this deployment — you won’t be charged. Email{" "}
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                    `Activate ${workspaceName}`,
                  )}`}
                  className="font-medium text-primary underline underline-offset-4 transition-opacity duration-150 ease-out hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  {CONTACT_EMAIL}
                </a>{" "}
                to activate {workspaceName}.
              </p>
            </NoticeBanner>
          ) : null}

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
                      "min-h-11 cursor-pointer rounded-full px-4 text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-10 sm:text-sm",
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
              className="inline-flex min-h-11 items-center text-xs font-medium text-muted-foreground underline-offset-4 transition-colors duration-150 ease-out hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-10 sm:text-sm"
            >
              7-day refund policy
            </Link>
          </div>

          {showSync ? (
            <div>
              <SyncStatusButton isPending={reconcileMutation.isPending} onSync={syncStatus} />
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-3">
            {PLAN_CATALOG.map((plan) => {
              const price =
                plan.id === "ENTERPRISE"
                  ? "Custom"
                  : interval === "annual"
                    ? `$${plan.annualMonthlyPriceUsd}`
                    : `$${plan.monthlyPriceUsd}`;
              const isBusy = pendingPlan === plan.id && checkoutMutation.isPending;
              const isFeatured = plan.featured;

              return (
                <div
                  key={plan.id}
                  className={cn(
                    "flex flex-col rounded-2xl p-5",
                    isFeatured ? "bg-muted" : "bg-muted/40",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground sm:text-base">
                      {plan.name}
                    </h3>
                    {isFeatured ? (
                      <span className="text-xs font-semibold text-primary">Popular</span>
                    ) : null}
                  </div>
                  <div className="mt-2.5 flex items-baseline gap-1">
                    <span className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                      {price}
                    </span>
                    {plan.id !== "ENTERPRISE" ? (
                      <span className="text-sm text-muted-foreground">/mo</span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {plan.id === "ENTERPRISE"
                      ? "Annual agreements"
                      : interval === "annual"
                        ? `Billed $${plan.annualTotalUsd}/year`
                        : "Billed monthly"}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">{plan.tagline}</p>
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
                        href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                          `Enterprise inquiry — ${workspaceName}`,
                        )}`}
                        className={buttonVariants({
                          variant: "secondary",
                          className:
                            "min-h-11 w-full rounded-xl bg-background px-4 text-sm font-medium text-foreground hover:bg-accent",
                        })}
                      >
                        {plan.ctaLabel}
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </a>
                    ) : (
                      <Button
                        type="button"
                        disabled={
                          !data.canManage || !data.dodoConfigured || checkoutMutation.isPending
                        }
                        onClick={() => {
                          setPendingPlan(plan.id as PaidPlanId);
                          checkoutMutation.mutate({
                            plan: plan.id as PaidPlanId,
                            interval,
                          });
                        }}
                        className={cn(
                          "min-h-11 w-full gap-1.5 rounded-xl px-4 text-sm font-semibold",
                          isFeatured
                            ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                            : "bg-background text-foreground hover:bg-accent",
                        )}
                      >
                        {isBusy ? (
                          <Loader2
                            className="size-4 animate-spin motion-reduce:animate-none"
                            aria-hidden="true"
                          />
                        ) : null}
                        {!data.dodoConfigured ? "Checkout unavailable" : plan.ctaLabel}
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
