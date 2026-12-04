import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";

import {
  createComposioClient,
  getComposioProviderKeyBySlug,
  getComposioToolkitSlug,
  parseComposioIntegrationConfig,
} from "@/features/integrations/server/composio-connections";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { canManageWorkspace } from "@/lib/auth/permissions";
import { integration as integrationTable } from "@/lib/db/schema";
import { logError } from "@/lib/logging/logger";

export async function GET(request: Request) {
  const { db, workspace, membership } = await requireDashboardContext();
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug")?.toLowerCase() ?? "";
  const callbackToken = url.searchParams.get("token") ?? "";
  const destination = new URL("/settings", url.origin);
  destination.searchParams.set("section", "integrations");

  if (!canManageWorkspace(membership.role)) {
    destination.searchParams.set("integration", "owner-required");
    return NextResponse.redirect(destination);
  }

  const provider = getComposioProviderKeyBySlug(slug);
  const toolkit = provider ? getComposioToolkitSlug(provider) : null;
  if (!provider || !toolkit || callbackToken.length < 64) {
    destination.searchParams.set("integration", "unsupported");
    return NextResponse.redirect(destination);
  }

  const record = await db.query.integration.findFirst({
    where: (fields, { and, eq }) =>
      and(eq(fields.workspaceId, workspace.id), eq(fields.provider, provider)),
  });
  if (!record?.connectedAccountId) {
    destination.searchParams.set("integration", "missing");
    return NextResponse.redirect(destination);
  }

  const config = parseComposioIntegrationConfig(record.config);
  if (!config.authCallbackToken || config.authCallbackToken !== callbackToken) {
    destination.searchParams.set("integration", "expired");
    return NextResponse.redirect(destination);
  }

  try {
    const account = await createComposioClient().connectedAccounts.get(record.connectedAccountId, {
      signal: AbortSignal.timeout(10_000),
    });
    const isValid = account.status === "ACTIVE" && account.toolkit.slug === toolkit;
    const nextConfig = { ...config };
    delete nextConfig.authCallbackToken;

    if (isValid && config.previousWorkspaceManagedAuthConfig && config.previousAuthConfigId) {
      try {
        await createComposioClient().authConfigs.delete(config.previousAuthConfigId, {
          signal: AbortSignal.timeout(8_000),
        });
        delete nextConfig.previousAuthConfigId;
        delete nextConfig.previousWorkspaceManagedAuthConfig;
      } catch {
        logError("integrations.composio_auth_config.cleanup_failed");
      }
    }

    await db
      .update(integrationTable)
      .set({
        status: isValid ? "CONNECTED" : "ERROR",
        externalAccountId: account.id,
        config: JSON.stringify(nextConfig),
        lastHealthCheckAt: new Date().toISOString(),
        lastError: isValid
          ? null
          : "Composio could not verify an active connection for this toolkit.",
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(integrationTable.workspaceId, workspace.id),
          eq(integrationTable.provider, provider),
          eq(integrationTable.connectedAccountId, record.connectedAccountId),
        ),
      );
    destination.searchParams.set("integration", isValid ? "connected" : "failed");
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
      );
    logError("integrations.composio_callback.verification_failed");
    destination.searchParams.set("integration", "failed");
  }

  return NextResponse.redirect(destination);
}
