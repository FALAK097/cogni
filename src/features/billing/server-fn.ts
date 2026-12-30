import { createServerFn } from "@tanstack/react-start";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { canManageWorkspace } from "@/lib/auth/permissions";
import {
  createDodoClient,
  DodoConfigurationError,
  dodoProductId,
  isDodoBillingConfigured,
} from "@/lib/billing/dodo";
import {
  BILLING_INTERVALS,
  getWorkspaceBillingSummary,
  isSelfHostedMode,
  PAID_PLANS,
  providerSubscriptionNeedsReview,
  type PaidPlanId,
  type WorkspacePlan,
} from "@/lib/billing/plans";
import { extractSessionIdFromUrl, reconcileCheckoutSession } from "@/lib/billing/reconcile";
import { workspaceSubscription } from "@/lib/db/schema";
import { buildAppUrl } from "@/lib/email/layout";
import { logError } from "@/lib/logging/logger";

const CHECKOUT_URL_TTL_MS = 24 * 60 * 60 * 1000;
const CHECKOUT_PROTECTION_TTL_MS = 54 * 60 * 60 * 1000;
const CHECKOUT_CREATION_LEASE_MS = 60 * 1000;

export type WorkspaceBillingData = {
  selfHosted: boolean;
  dodoConfigured: boolean;
  canManage: boolean;
  effectivePlan: WorkspacePlan;
  planLabel: string;
  subscription: {
    plan: string;
    status: string;
    interval: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    hasCustomer: boolean;
    hasPendingCheckout: boolean;
  } | null;
  limits: {
    workspaces: number | null;
    monthlyConversations: number | null;
    members: number | null;
    knowledgeSources: number | null;
    removeBranding: boolean;
    composioIntegrations: boolean;
    mcpAccess: boolean;
  } | null;
  usage: {
    monthlyConversations: number;
    members: number;
    knowledgeSources: number;
  };
};

async function requireBillingOwner() {
  const ctx = await requireDashboardContext({ allowInactive: true });
  if (!canManageWorkspace(ctx.membership.role)) {
    throw new Error("Only workspace owners can manage billing.");
  }
  return ctx;
}

export const getWorkspaceBilling = createServerFn({ method: "GET" }).handler(
  async (): Promise<WorkspaceBillingData> => {
    const ctx = await requireDashboardContext({ allowInactive: true });
    const summary = await getWorkspaceBillingSummary(ctx.db, ctx.workspace.id);
    const sub = summary.subscription;

    return {
      selfHosted: isSelfHostedMode(),
      dodoConfigured: isDodoBillingConfigured(),
      canManage: canManageWorkspace(ctx.membership.role),
      effectivePlan: summary.effectivePlan,
      planLabel: summary.planLabel,
      subscription: sub
        ? {
            plan: sub.plan,
            status: sub.status,
            interval: sub.interval,
            currentPeriodEnd: sub.currentPeriodEnd,
            cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
            hasCustomer: Boolean(sub.dodoCustomerId),
            hasPendingCheckout: Boolean(
              sub.checkoutIntentId || sub.checkoutSessionId || sub.checkoutUrl,
            ),
          }
        : null,
      limits: summary.limits,
      usage: summary.usage,
    };
  },
);

const checkoutInputSchema = z.object({
  plan: z.enum(PAID_PLANS),
  interval: z.enum(BILLING_INTERVALS),
  returnTo: z.enum(["settings", "onboarding", "billing"]).optional(),
});

async function createPortalLink(customerId: string, workspaceId: string): Promise<string> {
  const client = createDodoClient();
  const portal = await client.customers.customerPortal.create(customerId, {
    return_url: buildAppUrl(`/api/billing/return?workspaceId=${encodeURIComponent(workspaceId)}`),
  });
  return portal.link;
}

export const createBillingCheckout = createServerFn({ method: "POST" })
  .validator(checkoutInputSchema)
  .handler(
    async ({
      data,
    }): Promise<{
      checkoutUrl?: string;
      portalUrl?: string;
      billingManagementRequired?: boolean;
      error?: string;
    }> => {
      let reservedIntentId: string | null = null;
      let workspaceId: string | null = null;
      try {
        if (isSelfHostedMode()) {
          return { error: "Billing is disabled in self-hosted mode." };
        }
        const ctx = await requireBillingOwner();
        const { db, workspace, session } = ctx;
        workspaceId = workspace.id;

        const now = new Date();
        const nowIso = now.toISOString();
        const protectionUntilIso = new Date(
          now.getTime() + CHECKOUT_PROTECTION_TTL_MS,
        ).toISOString();
        const checkoutInterval = data.interval === "annual" ? "ANNUAL" : "MONTHLY";
        const checkoutPlan: PaidPlanId = data.plan;

        const [current] = await db
          .select()
          .from(workspaceSubscription)
          .where(eq(workspaceSubscription.workspaceId, workspace.id))
          .limit(1);

        if (providerSubscriptionNeedsReview(current)) {
          if (!current?.dodoCustomerId) {
            return {
              error: "This subscription needs attention. Contact hello@morrowoodstudio.dev.",
            };
          }
          return {
            portalUrl: await createPortalLink(current.dodoCustomerId, workspace.id),
            billingManagementRequired: true,
          };
        }

        const existingSessionId =
          current?.checkoutSessionId ?? extractSessionIdFromUrl(current?.checkoutUrl);
        if (existingSessionId) {
          const urlActive = Boolean(
            current?.checkoutUrl &&
            current.checkoutUrlExpiresAt &&
            new Date(current.checkoutUrlExpiresAt).getTime() > now.getTime(),
          );
          if (urlActive) {
            if (
              current?.checkoutPlan === checkoutPlan &&
              current?.checkoutInterval === checkoutInterval
            ) {
              return { checkoutUrl: current.checkoutUrl! };
            }
            return {
              error:
                "A checkout is already open for another plan or billing interval. Finish it or wait for it to expire.",
            };
          }
          const reconciled = await reconcileCheckoutSession(db, {
            workspaceId: workspace.id,
            intentId: current?.checkoutIntentId ?? null,
            sessionId: existingSessionId,
          });
          if (reconciled.state === "active" && reconciled.customerId) {
            return {
              portalUrl: await createPortalLink(reconciled.customerId, workspace.id),
              billingManagementRequired: true,
            };
          }
          if (reconciled.state === "pending") {
            return {
              error:
                "A checkout payment is still being reconciled. Refresh billing before retrying.",
            };
          }
        } else if (
          current?.checkoutIntentId &&
          current.checkoutPendingUntil &&
          new Date(current.checkoutPendingUntil).getTime() > now.getTime() &&
          current.checkoutCreationStartedAt &&
          now.getTime() - new Date(current.checkoutCreationStartedAt).getTime() <
            CHECKOUT_CREATION_LEASE_MS
        ) {
          return { error: "A checkout request is already in progress. Please wait a moment." };
        }

        const intentId = crypto.randomUUID();
        reservedIntentId = intentId;

        if (current) {
          await db
            .update(workspaceSubscription)
            .set({
              checkoutIntentId: intentId,
              checkoutPlan,
              checkoutInterval,
              checkoutUrl: null,
              checkoutSessionId: null,
              checkoutUrlExpiresAt: null,
              checkoutCreationStartedAt: null,
              checkoutPendingUntil: protectionUntilIso,
              updatedAt: nowIso,
            })
            .where(eq(workspaceSubscription.workspaceId, workspace.id));
        } else {
          await db.insert(workspaceSubscription).values({
            id: crypto.randomUUID(),
            workspaceId: workspace.id,
            plan: "NONE",
            status: "INACTIVE",
            checkoutIntentId: intentId,
            checkoutPlan,
            checkoutInterval,
            checkoutPendingUntil: protectionUntilIso,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }

        const claimed = await db
          .update(workspaceSubscription)
          .set({ checkoutCreationStartedAt: nowIso, updatedAt: nowIso })
          .where(
            and(
              eq(workspaceSubscription.workspaceId, workspace.id),
              eq(workspaceSubscription.checkoutIntentId, intentId),
              isNull(workspaceSubscription.checkoutCreationStartedAt),
            ),
          )
          .returning({ id: workspaceSubscription.id });
        if (claimed.length !== 1) {
          return { error: "Checkout reservation changed. Please try again." };
        }

        const client = createDodoClient({ requireWebhookKey: true }).withOptions({
          maxRetries: 0,
          timeout: 30_000,
        });
        const checkout = await client.checkoutSessions.create({
          product_cart: [{ product_id: dodoProductId(data.plan, data.interval), quantity: 1 }],
          customer: {
            email: session.user.email,
            ...(session.user.name ? { name: session.user.name } : {}),
          },
          metadata: {
            workspaceId: workspace.id,
            userId: session.user.id,
            plan: data.plan,
            interval: data.interval,
            checkoutIntentId: intentId,
          },
          feature_flags: {
            allow_tax_id: true,
            allow_currency_selection: true,
            allow_discount_code: true,
          },
          return_url: buildAppUrl(
            `/api/billing/return?workspaceId=${encodeURIComponent(workspace.id)}&returnTo=${encodeURIComponent(
              data.returnTo ?? "settings",
            )}`,
          ),
        });

        if (!checkout.session_id || !checkout.checkout_url) {
          return { error: "Dodo Payments did not return a checkout link. Please try again." };
        }

        await db
          .update(workspaceSubscription)
          .set({
            checkoutUrl: checkout.checkout_url,
            checkoutSessionId: checkout.session_id,
            checkoutUrlExpiresAt: new Date(now.getTime() + CHECKOUT_URL_TTL_MS).toISOString(),
            checkoutCreationStartedAt: null,
            updatedAt: new Date().toISOString(),
          })
          .where(
            and(
              eq(workspaceSubscription.workspaceId, workspace.id),
              eq(workspaceSubscription.checkoutIntentId, intentId),
            ),
          );

        return { checkoutUrl: checkout.checkout_url };
      } catch (error) {
        if (reservedIntentId && workspaceId && error instanceof DodoConfigurationError) {
          const ctx = await requireDashboardContext({ allowInactive: true }).catch(() => null);
          if (ctx) {
            await ctx.db
              .update(workspaceSubscription)
              .set({
                checkoutIntentId: null,
                checkoutPlan: null,
                checkoutInterval: null,
                checkoutUrl: null,
                checkoutSessionId: null,
                checkoutUrlExpiresAt: null,
                checkoutCreationStartedAt: null,
                checkoutPendingUntil: null,
                updatedAt: new Date().toISOString(),
              })
              .where(
                and(
                  eq(workspaceSubscription.workspaceId, workspaceId),
                  eq(workspaceSubscription.checkoutIntentId, reservedIntentId),
                ),
              )
              .catch(() => {});
          }
          return { error: error.message };
        }
        logError("billing.checkout.failed", {
          plan: data.plan,
          interval: data.interval,
          error: error instanceof Error ? error.message : "Unknown error",
        });
        return {
          error:
            error instanceof Error ? error.message : "Could not start checkout. Please try again.",
        };
      }
    },
  );

export const createBillingPortal = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ portalUrl?: string; error?: string }> => {
    try {
      const ctx = await requireBillingOwner();
      const [sub] = await ctx.db
        .select({ dodoCustomerId: workspaceSubscription.dodoCustomerId })
        .from(workspaceSubscription)
        .where(eq(workspaceSubscription.workspaceId, ctx.workspace.id))
        .limit(1);

      if (!sub?.dodoCustomerId) {
        return { error: "No paid subscription is connected to this workspace." };
      }
      return { portalUrl: await createPortalLink(sub.dodoCustomerId, ctx.workspace.id) };
    } catch (error) {
      if (error instanceof DodoConfigurationError) {
        return { error: error.message };
      }
      logError("billing.portal.failed", {
        error: error instanceof Error ? error.message : "Unknown error",
      });
      return { error: "Could not open billing management. Please try again." };
    }
  },
);

export const reconcileBilling = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ ok: boolean; state?: string; error?: string }> => {
    try {
      const ctx = await requireBillingOwner();
      const [sub] = await ctx.db
        .select()
        .from(workspaceSubscription)
        .where(eq(workspaceSubscription.workspaceId, ctx.workspace.id))
        .limit(1);
      const sessionId = sub?.checkoutSessionId ?? extractSessionIdFromUrl(sub?.checkoutUrl);
      if (!sessionId) {
        return { ok: true, state: "no_pending_checkout" };
      }
      const result = await reconcileCheckoutSession(ctx.db, {
        workspaceId: ctx.workspace.id,
        intentId: sub?.checkoutIntentId ?? null,
        sessionId,
      });
      return { ok: true, state: result.state };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Could not sync billing status.",
      };
    }
  },
);
