import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { eq, and } from "drizzle-orm";
import { z } from "zod";
import type { AuthSchemeType, Composio } from "@composio/core";

import {
  createComposioClient,
  getComposioProviderBySlug,
  getComposioProviderKeyBySlug,
  getComposioToolkitSlug,
  getOrCreateAuthConfig,
  getComposioIntegrationSlug,
  getOrCreateManagedAuthConfig,
  createWorkspaceAuthConfig,
  parseComposioIntegrationConfig,
} from "@/features/integrations/server/composio-connections";
import {
  getComposioToolkitDetails,
  isAuthScheme,
  type ComposioAuthOption,
} from "@/features/integrations/server/composio-catalog";
import { getIntegrationBySlug } from "@/features/integrations/registry";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { canManageWorkspace } from "@/lib/auth/permissions";
import { integration as integrationTable } from "@/lib/db/schema";
import { logError } from "@/lib/logging/logger";

const authConfigRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("managed"),
    scheme: z.string().trim().min(1).max(80),
  }),
  z.object({
    mode: z.literal("custom"),
    scheme: z.string().trim().min(1).max(80),
    credentials: z.record(z.string(), z.string().max(8_000)).optional(),
    reuseSaved: z.boolean().optional(),
  }),
]);

const connectIntegrationSchema = z.object({
  slug: z.string().trim().min(1).max(108),
  auth: authConfigRequestSchema.optional(),
});

function getToolkitName(slug: string, provider: string, displayName?: string | null) {
  return (
    getIntegrationBySlug(slug)?.name ??
    displayName?.trim() ??
    provider.replace(/^COMPOSIO:/, "").replace(/[-_.]+/g, " ")
  );
}

function hasRequiredAuthValues(option: ComposioAuthOption, credentials: Record<string, string>) {
  const allowedFields = new Set(option.requiredFields.map((field) => field.name));
  if (Object.keys(credentials).some((key) => !allowedFields.has(key))) return false;
  return option.requiredFields.every((field) => credentials[field.name]?.trim().length);
}

function isConnectedAccountNotFound(error: unknown) {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: unknown; name?: unknown; statusCode?: unknown };
  return (
    candidate.code === "CONNECTED_ACCOUNT_NOT_FOUND" ||
    candidate.name === "ComposioConnectedAccountNotFoundError" ||
    candidate.statusCode === 404
  );
}

export async function GET() {
  const { db, workspace } = await requireDashboardContext();
  const integrations = await db.query.integration.findMany({
    where: (fields, { eq }) => eq(fields.workspaceId, workspace.id),
    orderBy: (fields, { asc }) => [asc(fields.provider)],
  });

  const composio = (() => {
    try {
      return createComposioClient();
    } catch {
      return null;
    }
  })();
  const verified = await Promise.all(
    integrations.map(async (integration) => {
      if (integration.status === "DISCONNECTING") return integration;
      const toolkit = getComposioToolkitSlug(integration.provider);
      if (!composio || !integration.connectedAccountId || !toolkit) {
        return integration.status === "DISCONNECTED"
          ? integration
          : { ...integration, status: "ERROR" };
      }
      try {
        const account = await composio.connectedAccounts.get(integration.connectedAccountId, {
          signal: AbortSignal.timeout(5_000),
        });
        if (account.toolkit.slug !== toolkit) {
          return { ...integration, status: "ERROR" };
        }
        if (account.status === "ACTIVE") {
          return { ...integration, status: "CONNECTED" };
        }
        if (account.status === "INITIATED" || account.status === "INITIALIZING") {
          return { ...integration, status: "CONNECTING" };
        }
        return { ...integration, status: "ERROR" };
      } catch {
        return { ...integration, status: "ERROR" };
      }
    }),
  );

  return NextResponse.json(
    verified.flatMap((integration) => {
      const slug = getComposioIntegrationSlug(integration.provider);
      if (!slug) return [];
      return [
        {
          id: integration.id,
          integrationSlug: slug,
          slug,
          name: getToolkitName(slug, integration.provider, integration.displayName),
          provider: integration.provider,
          status: integration.status,
          connectedAt: new Date(integration.updatedAt).toISOString(),
          metadata: {
            lastError: integration.lastError,
          },
        },
      ];
    }),
  );
}

export async function POST(request: Request) {
  const { db, workspace, membership } = await requireDashboardContext();
  if (!canManageWorkspace(membership.role)) {
    return NextResponse.json(
      { error: "Only workspace owners can manage connections." },
      { status: 403 },
    );
  }
  const body = connectIntegrationSchema.safeParse(await request.json().catch(() => null));
  const slug = body.success ? body.data.slug.toLowerCase() : "";
  const provider = getComposioProviderBySlug(slug);
  const providerKey = getComposioProviderKeyBySlug(slug);
  const toolkit = providerKey ? getComposioToolkitSlug(providerKey) : null;

  if (!body.success || !providerKey || !toolkit) {
    return NextResponse.json({ error: "Unsupported integration." }, { status: 400 });
  }

  const existing = await db.query.integration.findFirst({
    where: (fields, { and, eq }) =>
      and(eq(fields.workspaceId, workspace.id), eq(fields.provider, providerKey)),
  });
  if (existing?.status === "DISCONNECTING") {
    return NextResponse.json(
      { error: "This connection is being removed. Retry when disconnect finishes." },
      { status: 409 },
    );
  }
  const existingConfig = existing ? parseComposioIntegrationConfig(existing.config) : {};
  let provisionalWorkspaceAuthConfigId: string | null = null;

  try {
    const composio = createComposioClient();
    let staleConnectedAccountId: string | null = null;
    if (existing?.connectedAccountId) {
      let currentAccount: Awaited<ReturnType<Composio["connectedAccounts"]["get"]>> | null = null;
      try {
        currentAccount = await composio.connectedAccounts.get(existing.connectedAccountId, {
          signal: AbortSignal.timeout(8_000),
        });
      } catch (error) {
        if (!isConnectedAccountNotFound(error)) throw error;
      }
      if (currentAccount) {
        if (currentAccount.toolkit.slug !== toolkit) {
          return NextResponse.json(
            { error: "The saved connection belongs to another toolkit. Disconnect it first." },
            { status: 409 },
          );
        }
        if (currentAccount.status === "ACTIVE") {
          await db
            .update(integrationTable)
            .set({
              status: "CONNECTED",
              lastError: null,
              lastHealthCheckAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            })
            .where(
              and(
                eq(integrationTable.workspaceId, workspace.id),
                eq(integrationTable.provider, providerKey),
              ),
            );
          return NextResponse.json({ ok: true, alreadyConnected: true });
        }
        if (currentAccount.status === "INITIATED" || currentAccount.status === "INITIALIZING") {
          return NextResponse.json(
            { error: "A connection is already in progress. Finish it before starting another." },
            { status: 409 },
          );
        }
        staleConnectedAccountId = existing.connectedAccountId;
      }
    }

    let authConfigId: string;
    let authMode: "managed" | "custom";
    let authScheme: AuthSchemeType | undefined;
    let workspaceManagedAuthConfig = false;
    let createdWorkspaceAuthConfig = false;

    if (provider) {
      authConfigId = await getOrCreateAuthConfig(composio, toolkit);
      authMode = provider === "GCHAT" || provider === "DISCORD" ? "custom" : "managed";
    } else {
      const requestedAuth = body.data.auth;
      if (!requestedAuth) {
        return NextResponse.json(
          { error: "Choose an authentication method to connect this toolkit." },
          { status: 400 },
        );
      }

      const toolkitDetails = await getComposioToolkitDetails(toolkit);
      const authOption = toolkitDetails.authOptions.find(
        (option) => option.scheme === requestedAuth.scheme && option.mode === requestedAuth.mode,
      );
      if (!authOption?.canConnect || !isAuthScheme(requestedAuth.scheme)) {
        return NextResponse.json(
          { error: "That authentication method is not available for this toolkit." },
          { status: 400 },
        );
      }

      authMode = requestedAuth.mode;
      authScheme = requestedAuth.scheme;
      if (requestedAuth.mode === "managed") {
        if (!toolkitDetails.managedAuthSchemes.includes(requestedAuth.scheme)) {
          return NextResponse.json(
            { error: "Composio-managed authentication is not available for this toolkit." },
            { status: 400 },
          );
        }
        authConfigId = await getOrCreateManagedAuthConfig(composio, toolkit, requestedAuth.scheme);
      } else {
        const savedAuthConfigId = existingConfig.authConfigId;
        const canReuseSavedAuth =
          requestedAuth.reuseSaved === true &&
          existingConfig.authMode === "custom" &&
          existingConfig.authScheme === requestedAuth.scheme &&
          existingConfig.workspaceManagedAuthConfig === true &&
          typeof savedAuthConfigId === "string";

        if (canReuseSavedAuth) {
          const savedAuthConfig = await composio.authConfigs.get(savedAuthConfigId, {
            signal: AbortSignal.timeout(8_000),
          });
          if (
            savedAuthConfig.toolkit.slug !== toolkit ||
            savedAuthConfig.isComposioManaged ||
            savedAuthConfig.authScheme !== requestedAuth.scheme
          ) {
            return NextResponse.json(
              { error: "The saved authentication configuration no longer matches this toolkit." },
              { status: 409 },
            );
          }
          authConfigId = savedAuthConfigId;
          workspaceManagedAuthConfig = true;
        } else {
          const credentials = requestedAuth.credentials ?? {};
          if (!hasRequiredAuthValues(authOption, credentials)) {
            return NextResponse.json(
              { error: "Complete each required credential field to continue." },
              { status: 400 },
            );
          }
          authConfigId = await createWorkspaceAuthConfig({
            composio,
            toolkit,
            authScheme: requestedAuth.scheme,
            credentials,
            workspaceName: workspace.name,
          });
          workspaceManagedAuthConfig = true;
          createdWorkspaceAuthConfig = true;
          provisionalWorkspaceAuthConfigId = authConfigId;
        }
      }
    }

    const authCallbackToken = `${randomUUID()}${randomUUID()}`;
    const callbackUrl = new URL(
      "/api/dashboard/integrations/callback",
      new URL(request.url).origin,
    );
    callbackUrl.searchParams.set("slug", slug);
    callbackUrl.searchParams.set("token", authCallbackToken);
    const workspaceAlias = workspace.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    if (staleConnectedAccountId) {
      try {
        await composio.connectedAccounts.delete(staleConnectedAccountId, {
          signal: AbortSignal.timeout(10_000),
        });
      } catch (error) {
        if (!isConnectedAccountNotFound(error)) throw error;
      }
    }
    const connection = await composio.connectedAccounts.link(
      workspace.id,
      authConfigId,
      {
        callbackUrl: callbackUrl.toString(),
        alias: `cogni-${workspaceAlias || "workspace"}-${workspace.id.slice(0, 8)}-${slug}`,
      },
      { signal: AbortSignal.timeout(15_000) },
    );
    if (!connection.redirectUrl) {
      await composio.connectedAccounts.delete(connection.id).catch(() => undefined);
      if (createdWorkspaceAuthConfig) {
        await composio.authConfigs.delete(authConfigId).catch(() => undefined);
        provisionalWorkspaceAuthConfigId = null;
      }
      return NextResponse.json(
        { error: "Composio could not start the connection. Try again shortly." },
        { status: 502 },
      );
    }

    const supportsInboundWebhook = ["SLACK", "DISCORD", "GCHAT", "WHATSAPP", "TEAMS"].includes(
      provider ?? "",
    );
    const webhookToken = supportsInboundWebhook
      ? (existingConfig.webhookToken ?? `${randomUUID()}${randomUUID()}`)
      : undefined;
    const previousAuthConfigId =
      existingConfig.workspaceManagedAuthConfig === true &&
      existingConfig.authConfigId !== authConfigId
        ? existingConfig.authConfigId
        : existingConfig.previousWorkspaceManagedAuthConfig === true
          ? existingConfig.previousAuthConfigId
          : undefined;
    const pendingAuthConfigCleanupIds = new Set(existingConfig.pendingAuthConfigCleanupIds ?? []);
    if (existingConfig.workspaceManagedAuthConfig && existingConfig.authConfigId) {
      pendingAuthConfigCleanupIds.add(existingConfig.authConfigId);
    }
    if (existingConfig.previousWorkspaceManagedAuthConfig && existingConfig.previousAuthConfigId) {
      pendingAuthConfigCleanupIds.add(existingConfig.previousAuthConfigId);
    }
    pendingAuthConfigCleanupIds.delete(authConfigId);
    if (previousAuthConfigId) pendingAuthConfigCleanupIds.delete(previousAuthConfigId);
    const nextConfig = {
      toolkit,
      authConfigId,
      authMode,
      ...(authScheme ? { authScheme } : {}),
      workspaceManagedAuthConfig,
      ...(webhookToken ? { webhookToken } : {}),
      authCallbackToken,
      ...(pendingAuthConfigCleanupIds.size
        ? { pendingAuthConfigCleanupIds: [...pendingAuthConfigCleanupIds] }
        : {}),
      ...(previousAuthConfigId && previousAuthConfigId !== authConfigId
        ? {
            previousAuthConfigId,
            previousWorkspaceManagedAuthConfig: true,
          }
        : {}),
    };
    const now = new Date().toISOString();
    const values = {
      id: existing?.id ?? randomUUID(),
      workspaceId: workspace.id,
      provider: providerKey,
      displayName: getToolkitName(slug, providerKey),
      status: "CONNECTING",
      connectedAccountId: connection.id,
      config: JSON.stringify(nextConfig),
      lastError: null,
      updatedAt: now,
    };

    try {
      const persisted = existing
        ? await db
            .update(integrationTable)
            .set({
              displayName: values.displayName,
              status: values.status,
              connectedAccountId: values.connectedAccountId,
              config: values.config,
              lastError: values.lastError,
              updatedAt: values.updatedAt,
            })
            .where(
              and(
                eq(integrationTable.workspaceId, workspace.id),
                eq(integrationTable.provider, providerKey),
                eq(integrationTable.config, existing.config),
              ),
            )
            .returning({ id: integrationTable.id })
        : await db
            .insert(integrationTable)
            .values(values)
            .onConflictDoNothing({
              target: [integrationTable.workspaceId, integrationTable.provider],
            })
            .returning({ id: integrationTable.id });
      if (persisted.length === 0) {
        await composio.connectedAccounts.delete(connection.id).catch(() => undefined);
        if (createdWorkspaceAuthConfig) {
          await composio.authConfigs.delete(authConfigId).catch(() => undefined);
          provisionalWorkspaceAuthConfigId = null;
        }
        return NextResponse.json(
          { error: "Another connection attempt replaced this one. Reload and try again." },
          { status: 409 },
        );
      }
      provisionalWorkspaceAuthConfigId = null;
    } catch {
      await composio.connectedAccounts.delete(connection.id).catch(() => undefined);
      if (createdWorkspaceAuthConfig) {
        await composio.authConfigs.delete(authConfigId).catch(() => undefined);
        provisionalWorkspaceAuthConfigId = null;
      }
      logError("integrations.composio_connect.persistence_failed");
      return NextResponse.json(
        { error: "The connection could not be saved. Try again shortly." },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true, redirectUrl: connection.redirectUrl });
  } catch {
    if (provisionalWorkspaceAuthConfigId) {
      try {
        await createComposioClient().authConfigs.delete(provisionalWorkspaceAuthConfigId, {
          signal: AbortSignal.timeout(8_000),
        });
      } catch {
        logError("integrations.composio_auth_config.cleanup_failed");
      }
    }
    logError("integrations.composio_connect.failed");
    return NextResponse.json(
      { error: "Could not start the connection. Check the provider setup and try again." },
      { status: 502 },
    );
  }
}

export async function DELETE(request: Request) {
  const { db, workspace, membership } = await requireDashboardContext();
  if (!canManageWorkspace(membership.role)) {
    return NextResponse.json(
      { error: "Only workspace owners can manage connections." },
      { status: 403 },
    );
  }
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug")?.toLowerCase() ?? "";
  const providerKey = getComposioProviderKeyBySlug(slug);

  if (!providerKey) {
    return NextResponse.json({ error: "Integration slug is required." }, { status: 400 });
  }

  const existing = await db.query.integration.findFirst({
    where: (fields, { and, eq }) =>
      and(eq(fields.workspaceId, workspace.id), eq(fields.provider, providerKey)),
  });
  if (!existing) return NextResponse.json({ ok: true, cleanupPending: false });
  const config = parseComposioIntegrationConfig(existing.config);
  const disconnectToken = randomUUID();
  const claimedConfig = JSON.stringify({ ...config, disconnectToken });
  const claimed = await db
    .update(integrationTable)
    .set({
      status: "DISCONNECTING",
      config: claimedConfig,
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(integrationTable.workspaceId, workspace.id),
        eq(integrationTable.provider, providerKey),
        eq(integrationTable.config, existing.config),
      ),
    )
    .returning({ id: integrationTable.id });
  if (claimed.length === 0) {
    return NextResponse.json(
      { error: "This connection changed. Reload and try again." },
      { status: 409 },
    );
  }
  const composio = (() => {
    if (!existing?.connectedAccountId && !config.pendingAuthConfigCleanupIds?.length) return null;
    try {
      return createComposioClient();
    } catch {
      return null;
    }
  })();

  if (existing?.connectedAccountId) {
    try {
      if (!composio) throw new Error("Composio is unavailable.");
      await composio.connectedAccounts.delete(existing.connectedAccountId, {
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      if (!isConnectedAccountNotFound(error)) {
        try {
          await db
            .update(integrationTable)
            .set({ status: existing.status, config: existing.config })
            .where(
              and(
                eq(integrationTable.workspaceId, workspace.id),
                eq(integrationTable.provider, providerKey),
                eq(integrationTable.config, claimedConfig),
              ),
            );
        } catch {
          logError("integrations.composio_disconnect.restore_failed");
        }
        logError("integrations.composio_disconnect.failed");
        return NextResponse.json(
          { error: "Composio could not remove this connection. Retry before disconnecting it." },
          { status: 502 },
        );
      }
    }
  }

  const authConfigIds = new Set(config.pendingAuthConfigCleanupIds ?? []);
  if (config.workspaceManagedAuthConfig && config.authConfigId) {
    authConfigIds.add(config.authConfigId);
  }
  if (config.previousWorkspaceManagedAuthConfig && config.previousAuthConfigId) {
    authConfigIds.add(config.previousAuthConfigId);
  }
  const pendingAuthConfigCleanupIds: string[] = [];
  if (composio) {
    for (const authConfigId of authConfigIds) {
      try {
        await composio.authConfigs.delete(authConfigId, {
          signal: AbortSignal.timeout(8_000),
        });
      } catch {
        pendingAuthConfigCleanupIds.push(authConfigId);
      }
    }
  } else {
    pendingAuthConfigCleanupIds.push(...authConfigIds);
  }

  const toolkit = getComposioToolkitSlug(providerKey);
  const disconnected = await db
    .update(integrationTable)
    .set({
      status: "DISCONNECTED",
      connectedAccountId: null,
      externalAccountId: null,
      config: JSON.stringify({
        ...(toolkit ? { toolkit } : {}),
        ...(pendingAuthConfigCleanupIds.length > 0 ? { pendingAuthConfigCleanupIds } : {}),
      }),
      lastError:
        pendingAuthConfigCleanupIds.length > 0
          ? "Disconnected. Composio still needs to remove a saved custom authentication config."
          : null,
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(integrationTable.workspaceId, workspace.id),
        eq(integrationTable.provider, providerKey),
        eq(integrationTable.config, claimedConfig),
      ),
    )
    .returning({ id: integrationTable.id });
  if (disconnected.length === 0) {
    return NextResponse.json(
      { error: "This connection changed. Reload and try again." },
      { status: 409 },
    );
  }

  if (pendingAuthConfigCleanupIds.length > 0) {
    logError("integrations.composio_auth_config.cleanup_pending", {
      count: pendingAuthConfigCleanupIds.length,
    });
  }
  return NextResponse.json({ ok: true, cleanupPending: pendingAuthConfigCleanupIds.length > 0 });
}
