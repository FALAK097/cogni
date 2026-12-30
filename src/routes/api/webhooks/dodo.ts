import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";

import { createDodoClient, DodoConfigurationError, resolveDodoProduct } from "@/lib/billing/dodo";
import { formatPlanLabel, type PaidPlanId, type WorkspacePlan } from "@/lib/billing/plans";
import { subscriptionWebhookStatus } from "@/lib/billing/webhook-status";
import { getDb } from "@/lib/db/client";
import {
  dodoWebhookReceipt,
  workspace as workspaceTable,
  workspaceSubscription,
} from "@/lib/db/schema";
import { sendBillingLifecycleEmail } from "@/lib/email/lifecycle";
import { emitDomainEvent } from "@/lib/events/domain-events";
import { logError } from "@/lib/logging/logger";

const MAX_WEBHOOK_BODY_BYTES = 1024 * 1024;

const SUBSCRIPTION_EVENTS = new Set([
  "subscription.active",
  "subscription.updated",
  "subscription.past_due",
  "subscription.on_hold",
  "subscription.paused",
  "subscription.unpaused",
  "subscription.renewed",
  "subscription.plan_changed",
  "subscription.cancelled",
  "subscription.failed",
  "subscription.expired",
]);

function validIsoDate(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf()) ? null : parsed.toISOString();
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function eventWorkspaceId(data: Record<string, unknown>): string | null {
  const metadata = asRecord(data.metadata);
  const value = metadata.workspaceId ?? metadata.workspace_id;
  return typeof value === "string" && value ? value : null;
}

function normalizePlan(raw: unknown): PaidPlanId | null {
  if (typeof raw !== "string") return null;
  const upper = raw.toUpperCase();
  return upper === "STARTER" || upper === "GROWTH" ? upper : null;
}

function normalizeInterval(raw: unknown): "MONTHLY" | "ANNUAL" | null {
  if (typeof raw !== "string") return null;
  const lower = raw.toLowerCase();
  if (lower === "monthly") return "MONTHLY";
  if (lower === "annual" || lower === "yearly") return "ANNUAL";
  return null;
}

async function readRawBody(request: Request): Promise<string> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_WEBHOOK_BODY_BYTES) {
    throw new RangeError("Webhook body is too large.");
  }
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let byteLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    byteLength += value.byteLength;
    if (byteLength > MAX_WEBHOOK_BODY_BYTES) {
      await reader.cancel();
      throw new RangeError("Webhook body is too large.");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(byteLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export const Route = createFileRoute("/api/webhooks/dodo")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let client: ReturnType<typeof createDodoClient>;
        try {
          client = createDodoClient({ requireWebhookKey: true });
        } catch (error) {
          const message =
            error instanceof DodoConfigurationError
              ? error.message
              : "Dodo webhook verification is not configured.";
          return Response.json({ error: message }, { status: 503 });
        }

        const webhookId = request.headers.get("webhook-id");
        const signature = request.headers.get("webhook-signature");
        const timestamp = request.headers.get("webhook-timestamp");
        if (!webhookId || !signature || !timestamp) {
          return Response.json({ error: "Missing webhook signature headers." }, { status: 400 });
        }

        let unwrapped: { type?: unknown; timestamp?: unknown; data?: unknown };
        try {
          const rawBody = await readRawBody(request);
          unwrapped = client.webhooks.unwrap(rawBody, {
            headers: {
              "webhook-id": webhookId,
              "webhook-signature": signature,
              "webhook-timestamp": timestamp,
            },
          }) as { type?: unknown; timestamp?: unknown; data?: unknown };
        } catch (error) {
          if (error instanceof RangeError) {
            return Response.json({ error: "Webhook body is too large." }, { status: 413 });
          }
          return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
        }

        const type = String(unwrapped.type ?? "unknown");
        const data = asRecord(unwrapped.data);
        const metadata = asRecord(data.metadata);
        const db = getDb();
        let receiptClaimed = false;

        try {
          const inserted = await db
            .insert(dodoWebhookReceipt)
            .values({
              webhookId,
              eventType: type,
              workspaceId: eventWorkspaceId(data),
              processedAt: new Date().toISOString(),
            })
            .onConflictDoNothing()
            .returning({ webhookId: dodoWebhookReceipt.webhookId });

          if (inserted.length === 0) {
            return Response.json({ received: true, duplicate: true });
          }
          receiptClaimed = true;

          // Handle refund & payment failure events cleanly.
          if (type === "refund.succeeded" || type === "payment.refunded") {
            const wsId = eventWorkspaceId(data);
            if (wsId) {
              const [sub] = await db
                .select()
                .from(workspaceSubscription)
                .where(eq(workspaceSubscription.workspaceId, wsId))
                .limit(1);
              if (sub) {
                const nowIso = new Date().toISOString();
                await db
                  .update(workspaceSubscription)
                  .set({
                    plan: "NONE",
                    status: "CANCELLED",
                    cancelAtPeriodEnd: false,
                    lastEventAt: nowIso,
                    updatedAt: nowIso,
                  })
                  .where(eq(workspaceSubscription.workspaceId, wsId));
                await emitDomainEvent({
                  db,
                  workspaceId: wsId,
                  type: "billing.refund_processed",
                  entityId: sub.dodoSubscriptionId ?? webhookId,
                }).catch(() => {});
                await sendBillingLifecycleEmail(db, {
                  kind: "refund-processed",
                  dedupeKey: `billing_refund:${webhookId}`,
                  workspaceId: wsId,
                  planLabel: formatPlanLabel(sub.plan as WorkspacePlan),
                  intervalLabel:
                    sub.interval === "ANNUAL"
                      ? "Yearly"
                      : sub.interval === "MONTHLY"
                        ? "Monthly"
                        : null,
                }).catch(() => {});
              }
            }
            return Response.json({ received: true });
          }

          if (type === "payment.failed") {
            const wsId = eventWorkspaceId(data);
            if (wsId) {
              const [sub] = await db
                .select()
                .from(workspaceSubscription)
                .where(eq(workspaceSubscription.workspaceId, wsId))
                .limit(1);
              if (sub) {
                await sendBillingLifecycleEmail(db, {
                  kind: "payment-failed",
                  dedupeKey: `billing_payment_failed:${webhookId}`,
                  workspaceId: wsId,
                  planLabel: formatPlanLabel(sub.plan as WorkspacePlan),
                  intervalLabel:
                    sub.interval === "ANNUAL"
                      ? "Yearly"
                      : sub.interval === "MONTHLY"
                        ? "Monthly"
                        : null,
                }).catch(() => {});
              }
            }
            return Response.json({ received: true });
          }

          if (!SUBSCRIPTION_EVENTS.has(type)) {
            return Response.json({ received: true, skipped: true });
          }

          const subscriptionId =
            typeof data.subscription_id === "string" ? data.subscription_id : null;
          if (!subscriptionId) {
            return Response.json({ received: true, skipped: true });
          }

          const [existingBySub] = await db
            .select()
            .from(workspaceSubscription)
            .where(eq(workspaceSubscription.dodoSubscriptionId, subscriptionId))
            .limit(1);
          const workspaceId = eventWorkspaceId(data) ?? existingBySub?.workspaceId ?? null;
          if (!workspaceId) {
            throw new TypeError("Subscription webhook is missing workspace metadata.");
          }

          const [wsExists] = await db
            .select({ id: workspaceTable.id })
            .from(workspaceTable)
            .where(eq(workspaceTable.id, workspaceId))
            .limit(1);
          if (!wsExists) {
            return Response.json({ received: true, skipped: true });
          }

          const [current] = await db
            .select()
            .from(workspaceSubscription)
            .where(eq(workspaceSubscription.workspaceId, workspaceId))
            .limit(1);

          const eventIso = validIsoDate(unwrapped.timestamp) ?? new Date().toISOString();
          if (current?.lastEventAt && current.lastEventAt > eventIso) {
            return Response.json({ received: true, skipped: true });
          }

          const productId =
            typeof data.product_id === "string"
              ? data.product_id
              : (current?.dodoProductId ?? null);
          const resolvedProduct = resolveDodoProduct(productId);
          const planFromEvent =
            resolvedProduct?.plan ??
            normalizePlan(metadata.plan) ??
            normalizePlan(current?.checkoutPlan) ??
            normalizePlan(current?.plan) ??
            "STARTER";
          const interval =
            resolvedProduct?.interval ??
            normalizeInterval(metadata.interval) ??
            normalizeInterval(current?.checkoutInterval) ??
            normalizeInterval(current?.interval);

          const customerObj = asRecord(data.customer);
          const customerId =
            typeof customerObj.customer_id === "string"
              ? customerObj.customer_id
              : (current?.dodoCustomerId ?? null);
          const currentPeriodStart =
            validIsoDate(data.previous_billing_date) ??
            validIsoDate(data.created_at) ??
            current?.currentPeriodStart ??
            eventIso;
          const currentPeriodEnd =
            validIsoDate(data.next_billing_date) ??
            validIsoDate(data.current_period_end) ??
            current?.currentPeriodEnd ??
            null;
          const cancelAtPeriodEnd =
            typeof data.cancel_at_next_billing_date === "boolean"
              ? data.cancel_at_next_billing_date
              : (current?.cancelAtPeriodEnd ?? false);
          const status = subscriptionWebhookStatus(type, data, current?.status);
          const pastDueEndsAt =
            status === "PAST_DUE" || status === "ON_HOLD"
              ? (validIsoDate(data.past_due_ends_at) ?? current?.pastDueEndsAt ?? null)
              : null;
          const isTerminal = type === "subscription.failed" || type === "subscription.expired";
          const effectiveStoredPlan: WorkspacePlan = isTerminal ? "NONE" : planFromEvent;

          const eventCheckoutIntentId =
            typeof metadata.checkoutIntentId === "string" ? metadata.checkoutIntentId : null;
          const clearCheckout =
            Boolean(eventCheckoutIntentId) && current?.checkoutIntentId === eventCheckoutIntentId;
          const nowIso = new Date().toISOString();

          if (current) {
            await db
              .update(workspaceSubscription)
              .set({
                plan: effectiveStoredPlan,
                status,
                interval,
                dodoSubscriptionId: subscriptionId,
                dodoCustomerId: customerId,
                dodoProductId: productId,
                currentPeriodStart,
                currentPeriodEnd,
                pastDueEndsAt,
                cancelAtPeriodEnd,
                lastEventAt: eventIso,
                ...(clearCheckout
                  ? {
                      checkoutIntentId: null,
                      checkoutPlan: null,
                      checkoutInterval: null,
                      checkoutUrl: null,
                      checkoutSessionId: null,
                      checkoutUrlExpiresAt: null,
                      checkoutCreationStartedAt: null,
                      checkoutPendingUntil: null,
                    }
                  : {}),
                updatedAt: nowIso,
              })
              .where(eq(workspaceSubscription.workspaceId, workspaceId));
          } else {
            await db.insert(workspaceSubscription).values({
              id: crypto.randomUUID(),
              workspaceId,
              plan: effectiveStoredPlan,
              status,
              interval,
              dodoSubscriptionId: subscriptionId,
              dodoCustomerId: customerId,
              dodoProductId: productId,
              currentPeriodStart,
              currentPeriodEnd,
              pastDueEndsAt,
              cancelAtPeriodEnd,
              lastEventAt: eventIso,
              createdAt: nowIso,
              updatedAt: nowIso,
            });
          }

          await emitDomainEvent({
            db,
            workspaceId,
            type: `billing.${type}`,
            entityId: subscriptionId,
            payload: { plan: effectiveStoredPlan, status, interval },
          }).catch(() => {});

          const planLabel = formatPlanLabel(
            effectiveStoredPlan === "NONE" ? planFromEvent : effectiveStoredPlan,
          );
          const intervalLabel =
            interval === "ANNUAL" ? "Yearly" : interval === "MONTHLY" ? "Monthly" : null;

          if (type === "subscription.active") {
            await sendBillingLifecycleEmail(db, {
              kind: "subscription-active",
              dedupeKey: `billing_active:${subscriptionId}:${webhookId}`,
              workspaceId,
              planLabel,
              intervalLabel,
              periodEnd: currentPeriodEnd,
            }).catch(() => {});
          } else if (type === "subscription.renewed") {
            await sendBillingLifecycleEmail(db, {
              kind: "subscription-renewed",
              dedupeKey: `billing_renewed:${webhookId}`,
              workspaceId,
              planLabel,
              intervalLabel,
              periodEnd: currentPeriodEnd,
            }).catch(() => {});
          } else if (type === "subscription.past_due" || type === "subscription.failed") {
            await sendBillingLifecycleEmail(db, {
              kind: "payment-failed",
              dedupeKey: `billing_failed:${webhookId}`,
              workspaceId,
              planLabel,
              intervalLabel,
            }).catch(() => {});
          } else if (type === "subscription.cancelled" || type === "subscription.expired") {
            await sendBillingLifecycleEmail(db, {
              kind: "subscription-cancelled",
              dedupeKey: `billing_cancelled:${webhookId}`,
              workspaceId,
              planLabel,
              intervalLabel,
              periodEnd: currentPeriodEnd,
            }).catch(() => {});
          }

          return Response.json({ received: true });
        } catch (error) {
          if (receiptClaimed) {
            await db
              .delete(dodoWebhookReceipt)
              .where(eq(dodoWebhookReceipt.webhookId, webhookId))
              .catch(() => {});
          }
          logError("billing.dodo.webhook_failed", {
            webhookId,
            eventType: type,
            error: error instanceof Error ? error.message : "Unknown webhook error",
          });
          return Response.json({ error: "Could not process this webhook." }, { status: 500 });
        }
      },
    },
  },
});
