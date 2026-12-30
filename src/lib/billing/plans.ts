import { and, count, eq, gte } from "drizzle-orm";

import type { Db } from "@/lib/db/client";
import {
  conversation,
  document as documentTable,
  workspaceMember,
  workspaceSubscription,
} from "@/lib/db/schema";
import { env } from "@/lib/env/server";

export const PAID_PLANS = ["STARTER", "GROWTH"] as const;
export type PaidPlanId = (typeof PAID_PLANS)[number];
export type WorkspacePlan = "NONE" | PaidPlanId | "ENTERPRISE";

export const BILLING_INTERVALS = ["monthly", "annual"] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export type StoredSubscription = typeof workspaceSubscription.$inferSelect;

export type PlanDefinition = {
  id: PaidPlanId | "ENTERPRISE";
  name: string;
  tagline: string;
  monthlyPriceUsd: number | null;
  annualMonthlyPriceUsd: number | null;
  annualTotalUsd: number | null;
  savingsPercent: number | null;
  featured: boolean;
  ctaLabel: string;
  limits: {
    workspaces: number | null;
    monthlyConversations: number | null;
    members: number | null;
    knowledgeSources: number | null;
    removeBranding: boolean;
    composioIntegrations: boolean;
    mcpAccess: boolean;
  };
  features: readonly string[];
};

export const PLAN_CATALOG: readonly PlanDefinition[] = [
  {
    id: "STARTER",
    name: "Starter",
    tagline: "For local businesses launching Spark on their main site.",
    monthlyPriceUsd: 29,
    annualMonthlyPriceUsd: 24,
    annualTotalUsd: 288,
    savingsPercent: 17,
    featured: false,
    ctaLabel: "Start Starter",
    limits: {
      workspaces: 1,
      monthlyConversations: 1_000,
      members: 3,
      knowledgeSources: 50,
      removeBranding: false,
      composioIntegrations: true,
      mcpAccess: false,
    },
    features: [
      "1 workspace",
      "1,000 conversations / month",
      "3 team members",
      "50 knowledge sources",
      "Spark AI with source citations",
      "Shared inbox, takeover & macros",
      "Lead capture & CSAT feedback",
      "Composio integrations & webhooks",
    ],
  },
  {
    id: "GROWTH",
    name: "Growth",
    tagline: "For growing teams managing multiple locations or brands.",
    monthlyPriceUsd: 79,
    annualMonthlyPriceUsd: 65,
    annualTotalUsd: 780,
    savingsPercent: 18,
    featured: true,
    ctaLabel: "Start Growth",
    limits: {
      workspaces: 5,
      monthlyConversations: 5_000,
      members: null,
      knowledgeSources: null,
      removeBranding: true,
      composioIntegrations: true,
      mcpAccess: true,
    },
    features: [
      "Everything in Starter, plus:",
      "5 workspaces",
      "5,000 conversations / month",
      "Unlimited team members",
      "Unlimited knowledge sources",
      "Remove Cogni widget branding",
      "Scoped MCP server access",
      "Priority email support",
    ],
  },
  {
    id: "ENTERPRISE",
    name: "Enterprise",
    tagline: "For agencies, franchises, and multi-brand service networks.",
    monthlyPriceUsd: null,
    annualMonthlyPriceUsd: null,
    annualTotalUsd: null,
    savingsPercent: null,
    featured: false,
    ctaLabel: "Contact us",
    limits: {
      workspaces: null,
      monthlyConversations: null,
      members: null,
      knowledgeSources: null,
      removeBranding: true,
      composioIntegrations: true,
      mcpAccess: true,
    },
    features: [
      "Unlimited workspaces & volume",
      "Custom SLA & uptime terms",
      "Dedicated onboarding & migration",
      "Custom routing & invoicing",
      "Security review & procurement support",
    ],
  },
] as const;

export function getPlanDefinition(plan: WorkspacePlan): PlanDefinition | null {
  if (plan === "NONE") return null;
  return PLAN_CATALOG.find((entry) => entry.id === plan) ?? null;
}

export function formatPlanLabel(plan: WorkspacePlan): string {
  if (plan === "STARTER") return "Starter";
  if (plan === "GROWTH") return "Growth";
  if (plan === "ENTERPRISE") return "Enterprise";
  return "No active plan";
}

export function isSelfHostedMode(): boolean {
  return env.SELF_HOSTED === "true";
}

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf()) ? null : parsed;
}

function periodIsCurrent(subscription: Partial<StoredSubscription>, now: Date): boolean {
  const end = parseDate(subscription.currentPeriodEnd);
  // If provider did not send period end yet, treat ACTIVE subscription as current.
  if (!end) return true;
  return end.getTime() > now.getTime();
}

const BILLING_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

function gracePeriodEndsAt(subscription: Partial<StoredSubscription>): Date | null {
  const pastDue = parseDate(subscription.pastDueEndsAt);
  if (pastDue) return pastDue;
  const periodEnd = parseDate(subscription.currentPeriodEnd);
  if (periodEnd) return new Date(periodEnd.getTime() + BILLING_GRACE_MS);
  const lastEvent = parseDate(subscription.lastEventAt);
  if (lastEvent) return new Date(lastEvent.getTime() + BILLING_GRACE_MS);
  return null;
}

export function effectiveWorkspacePlan(
  subscription: Partial<StoredSubscription> | null | undefined,
  now = new Date(),
): WorkspacePlan {
  if (!subscription) return "NONE";
  const plan = subscription.plan;
  if (plan !== "STARTER" && plan !== "GROWTH" && plan !== "ENTERPRISE") {
    return "NONE";
  }
  if (subscription.status === "ACTIVE" && periodIsCurrent(subscription, now)) {
    return plan;
  }
  if (subscription.status === "PAST_DUE" || subscription.status === "ON_HOLD") {
    const graceEnds = gracePeriodEndsAt(subscription);
    return graceEnds && graceEnds.getTime() > now.getTime() ? plan : "NONE";
  }
  if (
    subscription.status === "CANCELLED" &&
    subscription.cancelAtPeriodEnd &&
    periodIsCurrent(subscription, now)
  ) {
    return plan;
  }
  return "NONE";
}

export function providerSubscriptionNeedsReview(
  subscription: Partial<StoredSubscription> | null | undefined,
): boolean {
  if (!subscription) return false;
  if (
    subscription.status === "ACTIVE" ||
    subscription.status === "PAST_DUE" ||
    subscription.status === "ON_HOLD"
  ) {
    return true;
  }
  if (
    subscription.status === "CANCELLED" &&
    subscription.cancelAtPeriodEnd &&
    !subscription.currentPeriodEnd
  ) {
    return true;
  }
  return Boolean(
    subscription.dodoSubscriptionId &&
    subscription.status !== "CANCELLED" &&
    subscription.status !== "EXPIRED" &&
    subscription.status !== "FAILED",
  );
}

export async function getWorkspaceBillingSummary(db: Db, workspaceId: string) {
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);
  const startOfMonthIso = startOfMonth.toISOString();

  const [[subscription], [convRow], [memberRow], [docRow]] = await Promise.all([
    db
      .select()
      .from(workspaceSubscription)
      .where(eq(workspaceSubscription.workspaceId, workspaceId))
      .limit(1),
    db
      .select({ value: count() })
      .from(conversation)
      .where(
        and(
          eq(conversation.workspaceId, workspaceId),
          eq(conversation.isDemo, false),
          gte(conversation.createdAt, startOfMonthIso),
        ),
      ),
    db
      .select({ value: count() })
      .from(workspaceMember)
      .where(eq(workspaceMember.workspaceId, workspaceId)),
    db
      .select({ value: count() })
      .from(documentTable)
      .where(eq(documentTable.workspaceId, workspaceId)),
  ]);

  const effectivePlan = effectiveWorkspacePlan(subscription);
  const planDef = getPlanDefinition(effectivePlan);

  return {
    subscription: subscription ?? null,
    effectivePlan,
    planLabel: formatPlanLabel(effectivePlan),
    limits: planDef?.limits ?? null,
    usage: {
      monthlyConversations: Number(convRow?.value ?? 0),
      members: Number(memberRow?.value ?? 0),
      knowledgeSources: Number(docRow?.value ?? 0),
    },
  };
}
