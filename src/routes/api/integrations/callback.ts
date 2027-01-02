import { timingSafeEqual } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { and, eq } from "drizzle-orm";

import {
  createComposioClient,
  getComposioProviderKeyBySlug,
  getComposioToolkitSlug,
  getIntegrationProviderCandidates,
  parseComposioIntegrationConfig,
} from "@/features/integrations/server/composio-connections";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { canManageWorkspace } from "@/lib/auth/permissions";
import { integration as integrationTable } from "@/lib/db/schema";
import { logError } from "@/lib/logging/logger";

function redirectTo(origin: string, result: string, slug?: string) {
  const destination = new URL("/integrations", origin);
  destination.searchParams.set("result", result);
  if (slug) destination.searchParams.set("slug", slug);
  return Response.redirect(destination.toString(), 302);
}

function tokensMatch(left: string, right: string) {
  if (left.length < 64 || right.length < 64 || left.length !== right.length) return false;
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export const Route = createFileRoute("/api/integrations/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const origin = url.origin;
        const slug = url.searchParams.get("slug")?.trim().toLowerCase() ?? "";
        const callbackToken = url.searchParams.get("token") ?? "";

        let ctx: Awaited<ReturnType<typeof requireDashboardContext>>;
        try {
          ctx = await requireDashboardContext();
        } catch {
          return Response.redirect(new URL("/sign-in", origin).toString(), 302);
        }
        const { db, workspace, membership } = ctx;

        if (!canManageWorkspace(membership.role)) {
          return redirectTo(origin, "owner-required", slug);
        }

        const provider = getComposioProviderKeyBySlug(slug);
        const toolkit = provider ? getComposioToolkitSlug(provider) : null;
        if (!provider || !toolkit || callbackToken.length < 64) {
          return redirectTo(origin, "unsupported", slug);
        }

        try {
          const record = await db.query.integration.findFirst({
            where: (fields, { and: andOp, eq: eqOp, inArray: inArrayOp }) =>
              andOp(
                eqOp(fields.workspaceId, workspace.id),
                inArrayOp(fields.provider, getIntegrationProviderCandidates(provider)),
              ),
          });
          if (!record?.connectedAccountId) {
            return redirectTo(origin, "missing", slug);
          }

          const config = parseComposioIntegrationConfig(record.config);
          if (!config.authCallbackToken || !tokensMatch(config.authCallbackToken, callbackToken)) {
            return redirectTo(origin, "expired", slug);
          }

          try {
            const composio = await createComposioClient();
            const account = await composio.connectedAccounts.get(record.connectedAccountId, {
              signal: AbortSignal.timeout(10_000),
            });
            const isValid = account.status === "ACTIVE" && account.toolkit.slug === toolkit;
            const nextConfig = { ...config };
            delete nextConfig.authCallbackToken;

            if (
              isValid &&
              config.previousWorkspaceManagedAuthConfig &&
              config.previousAuthConfigId
            ) {
              try {
                await composio.authConfigs.delete(config.previousAuthConfigId, {
                  signal: AbortSignal.timeout(8_000),
                });
                delete nextConfig.previousAuthConfigId;
                delete nextConfig.previousWorkspaceManagedAuthConfig;
              } catch {
                logError("integrations.composio_auth_config.cleanup_failed");
              }
            }

            const now = new Date().toISOString();
            await db
              .update(integrationTable)
              .set({
                status: isValid ? "CONNECTED" : "ERROR",
                externalAccountId: account.id,
                config: JSON.stringify(nextConfig),
                lastHealthCheckAt: now,
                lastError: isValid
                  ? null
                  : "Composio could not verify an active connection for this toolkit.",
                updatedAt: now,
              })
              .where(
                and(
                  eq(integrationTable.workspaceId, workspace.id),
                  eq(integrationTable.provider, provider),
                  eq(integrationTable.connectedAccountId, record.connectedAccountId),
                ),
              );
            return redirectTo(origin, isValid ? "connected" : "failed", slug);
          } catch {
            const nextConfig = { ...config };
            delete nextConfig.authCallbackToken;
            await db
              .update(integrationTable)
              .set({
                status: "ERROR",
                config: JSON.stringify(nextConfig),
                lastError: "Connection verification failed. Reconnect or try again.",
                updatedAt: new Date().toISOString(),
              })
              .where(
                and(
                  eq(integrationTable.workspaceId, workspace.id),
                  eq(integrationTable.provider, provider),
                  eq(integrationTable.connectedAccountId, record.connectedAccountId),
                ),
              )
              .catch(() => undefined);
            logError("integrations.composio_callback.verification_failed");
            return redirectTo(origin, "failed", slug);
          }
        } catch {
          logError("integrations.composio_callback.failed");
          return redirectTo(origin, "failed", slug);
        }
      },
    },
  },
});
