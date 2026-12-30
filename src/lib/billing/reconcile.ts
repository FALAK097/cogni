import { eq } from "drizzle-orm";

import { createDodoClient, resolveDodoProduct } from "@/lib/billing/dodo";
import { formatPlanLabel, type PaidPlanId } from "@/lib/billing/plans";
import { subscriptionWebhookStatus } from "@/lib/billing/webhook-status";
import type { Db } from "@/lib/db/client";
import { workspaceSubscription } from "@/lib/db/schema";
import { sendBillingLifecycleEmail } from "@/lib/email/lifecycle";

function validIsoDate(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? null : date.toISOString();
}

function clearedCheckoutFields() {
  return {
    checkoutIntentId: null,
    checkoutPlan: null,
    checkoutInterval: null,
    checkoutUrl: null,
    checkoutSessionId: null,
    checkoutUrlExpiresAt: null,
    checkoutCreationStartedAt: null,
    checkoutPendingUntil: null,
  };
}

export function extractSessionIdFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const param = parsed.searchParams.get("sessionId") || parsed.searchParams.get("session_id");
    if (param) return param;
    const parts = parsed.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1];
    if (last && /^cks_[A-Za-z0-9_-]+$/.test(last)) return last;
    return null;
  } catch {
    return null;
  }
}

function normalizePlan(raw: unknown): PaidPlanId | null {
  if (typeof raw !== "string") return null;
  const upper = raw.toUpperCase();
  if (upper === "STARTER" || upper === "GROWTH") return upper;
  return null;
}

function normalizeInterval(raw: unknown): "MONTHLY" | "ANNUAL" | null {
  if (typeof raw !== "string") return null;
  const lower = raw.toLowerCase();
  if (lower === "monthly") return "MONTHLY";
  if (lower === "annual" || lower === "yearly") return "ANNUAL";
  return null;
}

export async function reconcileCheckoutSession(
  db: Db,
  {
    workspaceId,
    intentId,
    sessionId,
  }: { workspaceId: string; intentId: string | null; sessionId: string },
): Promise<{
  state: "active" | "pending" | "safe_to_retry" | "terminal";
  customerId?: string | null;
}> {
  const client = createDodoClient();
  const session = await client.checkoutSessions.retrieve(sessionId, { timeout: 5_000 });
  const now = new Date();
  const nowIso = now.toISOString();

  const paymentId =
    "payment_id" in session && typeof session.payment_id === "string" ? session.payment_id : null;

  if (!paymentId) {
    const createdAt = validIsoDate(session.created_at);
    const expiresAtMs = createdAt ? new Date(createdAt).getTime() + 24 * 60 * 60 * 1000 : Infinity;
    if (now.getTime() < expiresAtMs) {
      return { state: "pending" };
    }
    if (intentId) {
      await db
        .update(workspaceSubscription)
        .set({ ...clearedCheckoutFields(), updatedAt: nowIso })
        .where(eq(workspaceSubscription.workspaceId, workspaceId));
    }
    return { state: "safe_to_retry" };
  }

  const payment = await client.payments.retrieve(paymentId, { timeout: 5_000 });
  const paymentStatus = String(payment.status || session.payment_status || "").toLowerCase();
  if (paymentStatus === "failed" || paymentStatus === "cancelled") {
    if (intentId) {
      await db
        .update(workspaceSubscription)
        .set({ ...clearedCheckoutFields(), updatedAt: nowIso })
        .where(eq(workspaceSubscription.workspaceId, workspaceId));
    }
    return { state: "safe_to_retry" };
  }
  if (paymentStatus !== "succeeded") {
    return { state: "pending" };
  }

  const subscriptionId =
    "subscription_id" in payment && typeof payment.subscription_id === "string"
      ? payment.subscription_id
      : null;
  if (!subscriptionId) {
    return { state: "pending" };
  }

  const providerSubscription = await client.subscriptions.retrieve(
    subscriptionId,
    {},
    { timeout: 5_000 },
  );
  const metadata = (providerSubscription.metadata ?? payment.metadata ?? {}) as Record<
    string,
    unknown
  >;
  if (metadata.workspaceId && metadata.workspaceId !== workspaceId) {
    throw new TypeError("Reconciled subscription workspace does not match checkout metadata.");
  }

  const [current] = await db
    .select()
    .from(workspaceSubscription)
    .where(eq(workspaceSubscription.workspaceId, workspaceId))
    .limit(1);

  if (!current) {
    throw new TypeError("Workspace billing record is missing.");
  }

  const productId =
    typeof providerSubscription.product_id === "string" ? providerSubscription.product_id : null;
  const resolvedProduct = resolveDodoProduct(productId);
  const plan =
    resolvedProduct?.plan ??
    normalizePlan(metadata.plan) ??
    normalizePlan(current.checkoutPlan) ??
    normalizePlan(current.plan) ??
    "STARTER";
  const interval =
    resolvedProduct?.interval ??
    normalizeInterval(metadata.interval) ??
    normalizeInterval(current.checkoutInterval) ??
    normalizeInterval(current.interval);

  const customerId =
    providerSubscription.customer?.customer_id ??
    payment.customer?.customer_id ??
    current.dodoCustomerId ??
    null;

  const snapshotIso =
    validIsoDate("updated_at" in providerSubscription ? providerSubscription.updated_at : null) ??
    nowIso;
  const sameSubscription = current.dodoSubscriptionId === subscriptionId;
  const isSnapshotStale = Boolean(
    sameSubscription && current.lastEventAt && current.lastEventAt > snapshotIso,
  );

  const rawPeriodEnd =
    "current_period_end" in providerSubscription ? providerSubscription.current_period_end : null;
  const status = isSnapshotStale
    ? subscriptionWebhookStatus("subscription.updated", {}, current.status)
    : subscriptionWebhookStatus(
        "subscription.updated",
        providerSubscription as { status?: unknown; cancel_at_next_billing_date?: unknown },
        current.status,
      );

  const nextPlan = status === "EXPIRED" || status === "FAILED" ? "NONE" : plan;
  const currentPeriodEnd =
    validIsoDate(providerSubscription.next_billing_date) ??
    validIsoDate(rawPeriodEnd) ??
    current.currentPeriodEnd;

  await db
    .update(workspaceSubscription)
    .set(
      isSnapshotStale
        ? {
            plan: nextPlan,
            interval: current.interval ?? interval,
            dodoCustomerId: customerId,
            dodoSubscriptionId: subscriptionId,
            dodoProductId: current.dodoProductId ?? productId,
            ...(intentId && current.checkoutIntentId === intentId ? clearedCheckoutFields() : {}),
            updatedAt: nowIso,
          }
        : {
            plan: nextPlan,
            status,
            interval,
            dodoCustomerId: customerId,
            dodoSubscriptionId: subscriptionId,
            dodoProductId: productId ?? current.dodoProductId,
            currentPeriodStart:
              validIsoDate(providerSubscription.previous_billing_date) ??
              validIsoDate(providerSubscription.created_at) ??
              current.currentPeriodStart ??
              nowIso,
            currentPeriodEnd,
            cancelAtPeriodEnd:
              typeof providerSubscription.cancel_at_next_billing_date === "boolean"
                ? providerSubscription.cancel_at_next_billing_date
                : current.cancelAtPeriodEnd,
            lastEventAt: snapshotIso,
            ...(intentId && current.checkoutIntentId === intentId ? clearedCheckoutFields() : {}),
            updatedAt: nowIso,
          },
    )
    .where(eq(workspaceSubscription.workspaceId, workspaceId));

  if (current.status !== "ACTIVE" && status === "ACTIVE" && nextPlan !== "NONE") {
    await sendBillingLifecycleEmail(db, {
      kind: "subscription-active",
      dedupeKey: `billing_active:${subscriptionId}`,
      workspaceId,
      planLabel: formatPlanLabel(nextPlan),
      intervalLabel: interval ? (interval === "ANNUAL" ? "Yearly" : "Monthly") : null,
      periodEnd: currentPeriodEnd,
    }).catch(() => {});
  }

  return {
    state:
      status === "EXPIRED" || status === "FAILED" || status === "CANCELLED" ? "terminal" : "active",
    customerId,
  };
}
