import { NextResponse } from "next/server";

import {
  createComposioClient,
  getComposioProviderBySlug,
  getComposioProviderKeyBySlug,
  getComposioToolkitSlug,
  parseComposioIntegrationConfig,
} from "@/features/integrations/server/composio-connections";
import { getComposioToolkitDetails } from "@/features/integrations/server/composio-catalog";
import { getIntegrationBySlug } from "@/features/integrations/registry";
import { integrationTools } from "@/features/integrations/server/tool-registry";
import {
  ACTION_OUTCOME_UNKNOWN_MESSAGE,
  getActionStatusForDisplay,
} from "@/features/integrations/action-recovery";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { canManageWorkspace } from "@/lib/auth/permissions";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { db, workspace, membership } = await requireDashboardContext();
  const { slug } = await context.params;
  const provider = getComposioProviderKeyBySlug(slug);
  const toolkitSlug = provider ? getComposioToolkitSlug(provider) : null;
  if (!provider || !toolkitSlug) {
    return NextResponse.json({ error: "Integration not found." }, { status: 404 });
  }

  const integration = await db.query.integration.findFirst({
    where: (fields, { and, eq }) =>
      and(eq(fields.workspaceId, workspace.id), eq(fields.provider, provider)),
  });
  if (!integration) {
    return NextResponse.json({ error: "Integration is not connected." }, { status: 404 });
  }

  let providerStatus: string | null = null;
  let healthError = integration.lastError;
  if (integration.connectedAccountId) {
    try {
      const account = await createComposioClient().connectedAccounts.get(
        integration.connectedAccountId,
        { signal: AbortSignal.timeout(5_000) },
      );
      const toolkitMatches = account.toolkit.slug === toolkitSlug;
      providerStatus = account.status;
      if (!toolkitMatches) healthError = "Connected account toolkit does not match this app.";
      else if (account.status === "ACTIVE") healthError = null;
      else healthError = `Provider connection is ${account.status.toLowerCase()}.`;
    } catch {
      healthError = "Provider health check failed. Reconnect the integration or try again.";
    }
  } else {
    healthError = "Connected account is missing. Reconnect the integration.";
  }
  const checkedAt = new Date().toISOString();
  const healthStatus = healthError ? "ERROR" : "CONNECTED";

  const actions = await db.query.integrationAction.findMany({
    where: (fields, { and, eq }) =>
      and(eq(fields.workspaceId, workspace.id), eq(fields.provider, provider)),
    orderBy: (fields, { desc }) => [desc(fields.createdAt)],
    limit: 100,
    columns: {
      id: true,
      actionType: true,
      provider: true,
      status: true,
      errorMessage: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  const visibleActions = actions.map(({ provider: actionProvider, ...action }) => {
    const status = getActionStatusForDisplay(action.status, actionProvider, action.actionType);
    return {
      ...action,
      status,
      errorMessage: status === "UNKNOWN" ? ACTION_OUTCOME_UNKNOWN_MESSAGE : action.errorMessage,
    };
  });
  const config = parseComposioIntegrationConfig(integration.config);
  const webhookToken =
    typeof config.webhookToken === "string" && config.webhookToken.length >= 64
      ? config.webhookToken
      : null;
  const curatedProvider = getComposioProviderBySlug(slug);
  const manifest = getIntegrationBySlug(slug);
  let toolkitName = manifest?.name ?? integration.displayName ?? slug;
  let logoUrl: string | null = null;
  if (!manifest) {
    try {
      const details = await getComposioToolkitDetails(toolkitSlug);
      toolkitName = details.name;
      logoUrl = details.logoUrl;
    } catch {
      // Connection status and action history remain available if catalog metadata is down.
    }
  }
  const supportsInboundWebhook =
    curatedProvider !== null &&
    ["SLACK", "DISCORD", "GCHAT", "WHATSAPP", "TEAMS"].includes(curatedProvider);
  const inboundWebhookUrl =
    webhookToken && supportsInboundWebhook
      ? `${new URL(request.url).origin}/api/channels/${provider.toLowerCase()}/${integration.id}/webhook?token=${webhookToken}`
      : null;

  return NextResponse.json({
    integration: {
      id: integration.id,
      slug,
      name: toolkitName,
      logoUrl,
      provider,
      status: healthStatus,
      providerStatus,
      toolkit: toolkitSlug,
      connectedAt: integration.updatedAt,
      lastHealthCheckAt: checkedAt,
      lastError: healthError,
      inboundWebhookUrl: canManageWorkspace(membership.role) ? inboundWebhookUrl : null,
      capabilities: integrationTools
        .filter((tool) => tool.provider === provider)
        .map((tool) => ({
          actionType: tool.actionType,
          label: tool.label,
          riskLevel: tool.riskLevel,
          requiresApproval: tool.requiresApproval,
        })),
    },
    actions: visibleActions,
  });
}
