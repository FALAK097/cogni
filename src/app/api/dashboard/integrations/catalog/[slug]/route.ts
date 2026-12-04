import { NextResponse } from "next/server";
import { z } from "zod";

import { getComposioToolkitDetails } from "@/features/integrations/server/composio-catalog";
import {
  COMPOSIO_CATALOG_SLUG_PREFIX,
  getComposioProviderKeyBySlug,
  parseComposioIntegrationConfig,
} from "@/features/integrations/server/composio-connections";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { canManageWorkspace } from "@/lib/auth/permissions";
import { logError } from "@/lib/logging/logger";

const toolkitSlugSchema = z.string().regex(/^[a-z0-9_][a-z0-9._-]{0,99}$/);

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { db, workspace, membership } = await requireDashboardContext();
  const { slug } = await context.params;
  const parsedSlug = toolkitSlugSchema.safeParse(slug);
  if (!parsedSlug.success) {
    return NextResponse.json({ error: "Invalid Composio toolkit." }, { status: 400 });
  }

  try {
    const toolkit = await getComposioToolkitDetails(parsedSlug.data);
    const providerKey = getComposioProviderKeyBySlug(
      `${COMPOSIO_CATALOG_SLUG_PREFIX}${parsedSlug.data}`,
    );
    const integration = providerKey
      ? await db.query.integration.findFirst({
          where: (fields, { and, eq }) =>
            and(eq(fields.workspaceId, workspace.id), eq(fields.provider, providerKey)),
        })
      : null;
    const config = integration ? parseComposioIntegrationConfig(integration.config) : {};
    const canManage = canManageWorkspace(membership.role);

    return NextResponse.json(
      {
        ...toolkit,
        hasSavedCustomAuthConfig:
          canManage &&
          config.workspaceManagedAuthConfig === true &&
          typeof config.authConfigId === "string",
        savedAuthScheme:
          canManage && config.authMode === "custom" ? (config.authScheme ?? null) : null,
      },
      {
        headers: { "Cache-Control": "private, no-store, max-age=0" },
      },
    );
  } catch {
    logError("integrations.composio_toolkit.fetch_failed");
    return NextResponse.json(
      { error: "Toolkit details are unavailable. Try again shortly." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
