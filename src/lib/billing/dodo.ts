import DodoPayments from "dodopayments";

import type { BillingInterval, PaidPlanId } from "@/lib/billing/plans";
import { env } from "@/lib/env/server";
import { logInfo } from "@/lib/logging/logger";

export class DodoConfigurationError extends Error {
  constructor(message = "Dodo Payments is not configured for this environment.") {
    super(message);
    this.name = "DodoConfigurationError";
  }
}

export function isDodoBillingConfigured(): boolean {
  return Boolean(
    env.DODO_PAYMENTS_API_KEY &&
    env.DODO_STARTER_MONTHLY_PRODUCT_ID &&
    env.DODO_STARTER_ANNUAL_PRODUCT_ID &&
    env.DODO_GROWTH_MONTHLY_PRODUCT_ID &&
    env.DODO_GROWTH_ANNUAL_PRODUCT_ID,
  );
}

export function createDodoClient({
  requireWebhookKey = false,
}: { requireWebhookKey?: boolean } = {}) {
  const apiKey = env.DODO_PAYMENTS_API_KEY;
  if (!apiKey) {
    throw new DodoConfigurationError("Dodo Payments API credentials are not configured.");
  }
  const webhookKey = env.DODO_PAYMENTS_WEBHOOK_KEY;
  if (requireWebhookKey && !webhookKey) {
    throw new DodoConfigurationError("Dodo Payments webhook verification is not configured.");
  }
  const environment = env.DODO_PAYMENTS_ENVIRONMENT || "test_mode";
  if (
    (environment === "test_mode" && apiKey.startsWith("dodo_live_")) ||
    (environment === "live_mode" && apiKey.startsWith("dodo_test_"))
  ) {
    throw new DodoConfigurationError("Dodo API key does not match the configured environment.");
  }
  if (!apiKey.startsWith("dodo_test_") && !apiKey.startsWith("dodo_live_")) {
    logInfo("billing.dodo.nonstandard_key_prefix", { environment });
  }

  return new DodoPayments({
    bearerToken: apiKey,
    environment,
    ...(webhookKey ? { webhookKey } : {}),
  });
}

export function dodoProductId(plan: PaidPlanId, interval: BillingInterval): string {
  const map: Record<PaidPlanId, Record<BillingInterval, string | undefined>> = {
    STARTER: {
      monthly: env.DODO_STARTER_MONTHLY_PRODUCT_ID,
      annual: env.DODO_STARTER_ANNUAL_PRODUCT_ID,
    },
    GROWTH: {
      monthly: env.DODO_GROWTH_MONTHLY_PRODUCT_ID,
      annual: env.DODO_GROWTH_ANNUAL_PRODUCT_ID,
    },
  };
  const productId = map[plan][interval];
  if (!productId) {
    throw new DodoConfigurationError("This billing option is not configured yet.");
  }
  return productId;
}

export function resolveDodoProduct(
  productId: string | null | undefined,
): { plan: PaidPlanId; interval: "MONTHLY" | "ANNUAL" } | null {
  if (!productId) return null;
  if (productId === env.DODO_STARTER_MONTHLY_PRODUCT_ID) {
    return { plan: "STARTER", interval: "MONTHLY" };
  }
  if (productId === env.DODO_STARTER_ANNUAL_PRODUCT_ID) {
    return { plan: "STARTER", interval: "ANNUAL" };
  }
  if (productId === env.DODO_GROWTH_MONTHLY_PRODUCT_ID) {
    return { plan: "GROWTH", interval: "MONTHLY" };
  }
  if (productId === env.DODO_GROWTH_ANNUAL_PRODUCT_ID) {
    return { plan: "GROWTH", interval: "ANNUAL" };
  }
  return null;
}
