export type SubscriptionStatus =
  | "INACTIVE"
  | "ACTIVE"
  | "PAST_DUE"
  | "ON_HOLD"
  | "CANCELLED"
  | "EXPIRED"
  | "FAILED";

export function subscriptionWebhookStatus(
  type: string,
  data: { status?: unknown; cancel_at_next_billing_date?: unknown },
  existingStatus?: string | null,
): SubscriptionStatus {
  if (type === "subscription.past_due") return "PAST_DUE";
  if (type === "subscription.on_hold" || type === "subscription.paused") return "ON_HOLD";
  if (type === "subscription.expired") return "EXPIRED";
  if (type === "subscription.failed") return "FAILED";
  if (type === "subscription.cancelled") {
    return data.cancel_at_next_billing_date ? "ACTIVE" : "CANCELLED";
  }

  const status = String(data.status || "").toLowerCase();
  if (status === "past_due") return "PAST_DUE";
  if (status === "on_hold" || status === "paused") return "ON_HOLD";
  if (status === "expired") return "EXPIRED";
  if (status === "failed") return "FAILED";
  if (status === "active" || status === "trialing") return "ACTIVE";
  if (status === "cancelled" || status === "canceled") {
    return data.cancel_at_next_billing_date ? "ACTIVE" : "CANCELLED";
  }
  if (
    type === "subscription.active" ||
    type === "subscription.unpaused" ||
    type === "subscription.renewed" ||
    type === "subscription.plan_changed"
  ) {
    return "ACTIVE";
  }
  if (
    existingStatus === "INACTIVE" ||
    existingStatus === "ACTIVE" ||
    existingStatus === "PAST_DUE" ||
    existingStatus === "ON_HOLD" ||
    existingStatus === "CANCELLED" ||
    existingStatus === "EXPIRED" ||
    existingStatus === "FAILED"
  ) {
    return existingStatus;
  }
  throw new TypeError("Subscription webhook is missing a recognized status.");
}
