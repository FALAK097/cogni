import { randomBytes, randomUUID } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { getRequestUrl } from "@tanstack/react-start/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { assertPublicHttpUrl } from "@/features/knowledge/server/safe-fetch";
import {
  ACTION_OUTCOME_UNKNOWN_MESSAGE,
  getActionStatusForDisplay,
} from "@/features/integrations/action-recovery";
import { WEBHOOK_EVENTS, type WebhookEvent } from "@/features/integrations/actions/webhook-events";
import { deliverWebhook, isPrivateWebhookTarget } from "@/features/integrations/actions/webhooks";
import {
  COMPOSIO_PROVIDER_PREFIX,
  createComposioClient,
  getComposioProviderKeyBySlug,
  getComposioToolkitSlug,
  getIntegrationProviderCandidates,
  getOrCreateAuthConfig,
  parseComposioIntegrationConfig,
} from "@/features/integrations/server/composio-connections";
import { getIntegrationTool, integrationTools } from "@/features/integrations/server/tool-registry";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { canManageWorkspace } from "@/lib/auth/permissions";
import {
  approvalRequest,
  integration as integrationTable,
  integrationToolPolicy,
  workspaceWebhook,
} from "@/lib/db/schema";
import { env } from "@/lib/env/server";
import { logError } from "@/lib/logging/logger";

export type IntegrationPackCategory = "universal" | "field-service";

type CuratedPack = {
  slug: string;
  name: string;
  category: IntegrationPackCategory;
};

const CURATED_PACKS: readonly CuratedPack[] = [
  { slug: "googlecalendar", name: "Google Calendar", category: "universal" },
  { slug: "gmail", name: "Gmail", category: "universal" },
  { slug: "slack", name: "Slack", category: "universal" },
  { slug: "discordbot", name: "Discord", category: "universal" },
  { slug: "whatsapp", name: "WhatsApp", category: "universal" },
  { slug: "googlesheets", name: "Google Sheets", category: "universal" },
  { slug: "resend", name: "Resend", category: "universal" },
  { slug: "hubspot", name: "HubSpot", category: "universal" },
  { slug: "notion", name: "Notion", category: "universal" },
  { slug: "airtable", name: "Airtable", category: "universal" },
  { slug: "linear", name: "Linear", category: "universal" },
  { slug: "typeform", name: "Typeform", category: "universal" },
  { slug: "cal", name: "Cal.com", category: "universal" },
];

const TOOLKIT_SLUG_PATTERN = /^[a-z0-9_][a-z0-9._-]{0,99}$/;
const webhookEventsSchema = z.array(z.enum(WEBHOOK_EVENTS)).min(1).max(WEBHOOK_EVENTS.length);
const executionModeSchema = z.enum(["AUTO", "APPROVAL"]);

function resolveToolkitSlug(rawSlug: string) {
  const slug = rawSlug.trim().toLowerCase();
  if (!TOOLKIT_SLUG_PATTERN.test(slug)) throw new Error("Unsupported integration.");
  const providerKey = getComposioProviderKeyBySlug(slug) ?? `${COMPOSIO_PROVIDER_PREFIX}${slug}`;
  const toolkit = getComposioToolkitSlug(providerKey);
  if (!toolkit) throw new Error("Unsupported integration.");
  return { slug, providerKey, toolkit };
}

function getCuratedPack(slug: string) {
  return CURATED_PACKS.find((pack) => pack.slug === slug) ?? null;
}

function prettifyToolkit(toolkit: string) {
  return toolkit
    .replace(/[-_.]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .trim();
}

function requireOwner(role: string) {
  if (!canManageWorkspace(role)) {
    throw new Error("Only workspace owners can manage integrations.");
  }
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

async function safeCreateComposioClient() {
  if (!env.COMPOSIO_API_KEY) return null;
  try {
    return await createComposioClient();
  } catch {
    return null;
  }
}

function parseEvents(value: string): WebhookEvent[] {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is WebhookEvent =>
      WEBHOOK_EVENTS.includes(entry as WebhookEvent),
    );
  } catch {
    return [];
  }
}

function serializeWebhook(row: typeof workspaceWebhook.$inferSelect) {
  return {
    id: row.id,
    url: row.url,
    events: parseEvents(row.events),
    enabled: row.enabled,
    lastStatus: row.lastStatus,
    lastError: row.lastError,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function validateWebhookUrl(value: string) {
  try {
    const parsed = assertPublicHttpUrl(value);
    if (isPrivateWebhookTarget(parsed)) {
      throw new Error("Private or local URLs are not supported.");
    }
    return parsed.toString();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Enter a valid webhook URL.";
    throw new Error(message.replace(/website/gi, "webhook"));
  }
}

function normalizeEvents(events: WebhookEvent[]) {
  return [...new Set(events)];
}

// ---------------------------------------------------------------------------
// Integrations overview
// ---------------------------------------------------------------------------

export type IntegrationPackRow = {
  slug: string;
  name: string;
  category: IntegrationPackCategory;
  providerKey: string;
  toolkit: string;
  status: string;
  displayName: string | null;
  connectedAccountId: string | null;
  connectedAt: string | null;
  lastError: string | null;
  lastHealthCheckAt: string | null;
};

export type IntegrationActionRow = {
  id: string;
  provider: string;
  actionType: string;
  status: string;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
};

export const listIntegrations = createServerFn({ method: "GET" }).handler(async () => {
  const ctx = await requireDashboardContext();
  const { db, workspace, membership } = ctx;
  const configured = Boolean(env.COMPOSIO_API_KEY);
  const isOwner = canManageWorkspace(membership.role);

  const [rows, actions, pendingApprovalsResult] = await Promise.all([
    db.query.integration.findMany({
      where: (fields, { eq: eqOp }) => eqOp(fields.workspaceId, workspace.id),
      orderBy: (fields, { asc }) => [asc(fields.provider)],
    }),
    db.query.integrationAction.findMany({
      where: (fields, { eq: eqOp }) => eqOp(fields.workspaceId, workspace.id),
      orderBy: (fields, { desc: descOp }) => [descOp(fields.createdAt)],
      limit: 15,
      columns: {
        id: true,
        provider: true,
        actionType: true,
        status: true,
        errorMessage: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    db
      .select({ count: sql<number>`count(*)` })
      .from(approvalRequest)
      .where(
        and(eq(approvalRequest.workspaceId, workspace.id), eq(approvalRequest.status, "PENDING")),
      ),
  ]);

  const rowByProvider = new Map(rows.map((row) => [row.provider, row]));
  const composio = configured ? await safeCreateComposioClient() : null;

  const packs: IntegrationPackRow[] = await Promise.all(
    CURATED_PACKS.map(async (pack) => {
      const resolved = resolveToolkitSlug(pack.slug);
      const row =
        getIntegrationProviderCandidates(resolved.providerKey)
          .map((providerKey) => rowByProvider.get(providerKey))
          .find((candidate) => candidate !== undefined) ?? null;
      if (!row) {
        return {
          slug: pack.slug,
          name: pack.name,
          category: pack.category,
          providerKey: resolved.providerKey,
          toolkit: resolved.toolkit,
          status: "DISCONNECTED",
          displayName: null,
          connectedAccountId: null,
          connectedAt: null,
          lastError: null,
          lastHealthCheckAt: null,
        };
      }

      let status = row.status;
      let lastError = row.lastError;
      let lastHealthCheckAt = row.lastHealthCheckAt;
      const shouldVerify =
        Boolean(composio) &&
        Boolean(row.connectedAccountId) &&
        status !== "DISCONNECTED" &&
        status !== "DISCONNECTING";

      if (shouldVerify && composio && row.connectedAccountId) {
        const now = new Date().toISOString();
        lastHealthCheckAt = now;
        try {
          const account = await composio.connectedAccounts.get(row.connectedAccountId, {
            signal: AbortSignal.timeout(4_000),
          });
          if (account.toolkit.slug !== resolved.toolkit) {
            status = "ERROR";
            lastError = "Connected account toolkit does not match this app.";
          } else if (account.status === "ACTIVE") {
            status = "CONNECTED";
            lastError = null;
          } else if (account.status === "INITIATED" || account.status === "INITIALIZING") {
            status = "CONNECTING";
            lastError = null;
          } else {
            status = "ERROR";
            lastError = `Provider connection is ${String(account.status).toLowerCase()}.`;
          }
        } catch {
          status = "ERROR";
          lastError = "Could not verify the provider connection.";
        }

        await db
          .update(integrationTable)
          .set({
            status,
            lastError,
            lastHealthCheckAt: now,
            updatedAt: now,
          })
          .where(
            and(eq(integrationTable.id, row.id), eq(integrationTable.workspaceId, workspace.id)),
          )
          .catch(() => undefined);
      }

      return {
        slug: pack.slug,
        name: pack.name,
        category: pack.category,
        providerKey: resolved.providerKey,
        toolkit: resolved.toolkit,
        status,
        displayName: row.displayName,
        connectedAccountId: row.connectedAccountId,
        connectedAt: row.updatedAt,
        lastError,
        lastHealthCheckAt,
      };
    }),
  );

  const recentActions: IntegrationActionRow[] = actions.map((action) => {
    const displayStatus = getActionStatusForDisplay(
      action.status,
      action.provider,
      action.actionType,
    );
    return {
      id: action.id,
      provider: action.provider,
      actionType: action.actionType,
      status: displayStatus,
      errorMessage:
        displayStatus === "UNKNOWN" ? ACTION_OUTCOME_UNKNOWN_MESSAGE : action.errorMessage,
      createdAt: action.createdAt,
      updatedAt: action.updatedAt,
    };
  });

  return {
    configured,
    isOwner,
    packs,
    recentActions,
    pendingApprovals: Number(pendingApprovalsResult[0]?.count ?? 0),
  };
});

// ---------------------------------------------------------------------------
// Connect / disconnect
// ---------------------------------------------------------------------------

export const startIntegrationConnect = createServerFn({ method: "POST" })
  .validator(z.object({ toolkit: z.string().trim().min(1).max(100) }))
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    const { db, workspace, membership } = ctx;
    requireOwner(membership.role);

    if (!env.COMPOSIO_API_KEY) {
      throw new Error("Composio is not configured.");
    }

    const resolved = resolveToolkitSlug(data.toolkit);
    const pack = getCuratedPack(resolved.slug);
    const composio = await createComposioClient();

    const existing = await db.query.integration.findFirst({
      where: (fields, { and: andOp, eq: eqOp, inArray: inArrayOp }) =>
        andOp(
          eqOp(fields.workspaceId, workspace.id),
          inArrayOp(fields.provider, getIntegrationProviderCandidates(resolved.providerKey)),
        ),
    });
    if (existing?.status === "DISCONNECTING") {
      throw new Error("This connection is being removed. Retry shortly.");
    }

    const existingConfig = existing ? parseComposioIntegrationConfig(existing.config) : {};
    let staleConnectedAccountId: string | null = null;

    if (existing?.connectedAccountId) {
      let currentAccount: Awaited<ReturnType<typeof composio.connectedAccounts.get>> | null = null;
      try {
        currentAccount = await composio.connectedAccounts.get(existing.connectedAccountId, {
          signal: AbortSignal.timeout(8_000),
        });
      } catch (error) {
        if (!isConnectedAccountNotFound(error)) {
          throw new Error("Could not check the saved connection. Try again shortly.");
        }
      }

      if (currentAccount) {
        if (currentAccount.toolkit.slug !== resolved.toolkit) {
          throw new Error("The saved connection belongs to another app. Disconnect it first.");
        }
        if (currentAccount.status === "ACTIVE") {
          const now = new Date().toISOString();
          await db
            .update(integrationTable)
            .set({
              status: "CONNECTED",
              lastError: null,
              lastHealthCheckAt: now,
              updatedAt: now,
            })
            .where(
              and(
                eq(integrationTable.workspaceId, workspace.id),
                eq(integrationTable.provider, resolved.providerKey),
              ),
            );
          return { ok: true, redirectUrl: null, alreadyConnected: true };
        }
        if (currentAccount.status === "INITIATED" || currentAccount.status === "INITIALIZING") {
          throw new Error("A connection is already in progress. Finish it first.");
        }
        staleConnectedAccountId = existing.connectedAccountId;
      }
    }

    let authConfigId: string;
    try {
      authConfigId = await getOrCreateAuthConfig(composio, resolved.toolkit);
    } catch {
      logError("integrations.composio_auth_config.failed", { toolkit: resolved.toolkit });
      throw new Error("Managed authentication is not available for this app.");
    }

    const authCallbackToken = randomBytes(32).toString("hex");
    const requestUrl = getRequestUrl();
    const callbackUrl = new URL("/api/integrations/callback", requestUrl.origin);
    callbackUrl.searchParams.set("slug", resolved.slug);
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
        if (!isConnectedAccountNotFound(error)) {
          throw new Error("Could not replace the previous connection. Try again shortly.");
        }
      }
    }

    let connection: Awaited<ReturnType<typeof composio.connectedAccounts.link>>;
    try {
      connection = await composio.connectedAccounts.link(
        workspace.id,
        authConfigId,
        {
          callbackUrl: callbackUrl.toString(),
          alias: `cogni-${workspaceAlias || "workspace"}-${workspace.id.slice(0, 8)}-${resolved.slug}`,
        },
        { signal: AbortSignal.timeout(15_000) },
      );
    } catch {
      logError("integrations.composio_connect.link_failed", { toolkit: resolved.toolkit });
      throw new Error("Could not start the connection. Try again shortly.");
    }

    if (!connection.redirectUrl) {
      await composio.connectedAccounts
        .delete(connection.id, { signal: AbortSignal.timeout(8_000) })
        .catch(() => undefined);
      throw new Error("Composio could not start the connection. Try again shortly.");
    }

    const nextConfig = {
      ...existingConfig,
      toolkit: resolved.toolkit,
      authConfigId,
      authMode: "managed" as const,
      workspaceManagedAuthConfig: false,
      authCallbackToken,
    };
    const displayName = pack?.name ?? existing?.displayName ?? prettifyToolkit(resolved.toolkit);
    const now = new Date().toISOString();

    try {
      if (existing) {
        await db
          .update(integrationTable)
          .set({
            displayName,
            status: "CONNECTING",
            connectedAccountId: connection.id,
            config: JSON.stringify(nextConfig),
            lastError: null,
            updatedAt: now,
          })
          .where(
            and(
              eq(integrationTable.id, existing.id),
              eq(integrationTable.workspaceId, workspace.id),
            ),
          );
      } else {
        await db.insert(integrationTable).values({
          id: randomUUID(),
          workspaceId: workspace.id,
          provider: resolved.providerKey,
          displayName,
          status: "CONNECTING",
          connectedAccountId: connection.id,
          config: JSON.stringify(nextConfig),
          lastError: null,
          createdAt: now,
          updatedAt: now,
        });
      }
    } catch {
      await composio.connectedAccounts
        .delete(connection.id, { signal: AbortSignal.timeout(8_000) })
        .catch(() => undefined);
      logError("integrations.composio_connect.persistence_failed");
      throw new Error("The connection could not be saved. Try again shortly.");
    }

    return { ok: true, redirectUrl: connection.redirectUrl, alreadyConnected: false };
  });

export const disconnectIntegration = createServerFn({ method: "POST" })
  .validator(z.object({ toolkit: z.string().trim().min(1).max(100) }))
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    const { db, workspace, membership } = ctx;
    requireOwner(membership.role);

    const resolved = resolveToolkitSlug(data.toolkit);
    const existing = await db.query.integration.findFirst({
      where: (fields, { and: andOp, eq: eqOp, inArray: inArrayOp }) =>
        andOp(
          eqOp(fields.workspaceId, workspace.id),
          inArrayOp(fields.provider, getIntegrationProviderCandidates(resolved.providerKey)),
        ),
    });
    if (!existing) return { ok: true, alreadyDisconnected: true };

    if (existing.connectedAccountId) {
      const composio = await safeCreateComposioClient();
      if (composio) {
        try {
          await composio.connectedAccounts.delete(existing.connectedAccountId, {
            signal: AbortSignal.timeout(10_000),
          });
        } catch (error) {
          if (!isConnectedAccountNotFound(error)) {
            logError("integrations.composio_disconnect.failed", {
              toolkit: resolved.toolkit,
            });
          }
        }
      }
    }

    await db
      .update(integrationTable)
      .set({
        status: "DISCONNECTED",
        connectedAccountId: null,
        externalAccountId: null,
        credentials: null,
        config: JSON.stringify({ toolkit: resolved.toolkit }),
        lastError: null,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(eq(integrationTable.id, existing.id), eq(integrationTable.workspaceId, workspace.id)),
      );

    return { ok: true, alreadyDisconnected: false };
  });

export const testIntegrationConnection = createServerFn({ method: "POST" })
  .validator(z.object({ toolkit: z.string().trim().min(1).max(100) }))
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    const { db, workspace, membership } = ctx;
    requireOwner(membership.role);

    if (!env.COMPOSIO_API_KEY) {
      throw new Error("Composio is not configured.");
    }

    const resolved = resolveToolkitSlug(data.toolkit);
    const existing = await db.query.integration.findFirst({
      where: (fields, { and: andOp, eq: eqOp, inArray: inArrayOp }) =>
        andOp(
          eqOp(fields.workspaceId, workspace.id),
          inArrayOp(fields.provider, getIntegrationProviderCandidates(resolved.providerKey)),
        ),
    });
    if (!existing?.connectedAccountId) {
      throw new Error("Connect this app first.");
    }

    const composio = await createComposioClient();
    const checkedAt = new Date().toISOString();
    let status = "ERROR";
    let lastError: string | null = null;
    let accountStatus: string | null = null;

    try {
      const account = await composio.connectedAccounts.get(existing.connectedAccountId, {
        signal: AbortSignal.timeout(8_000),
      });
      accountStatus = account.status;
      if (account.toolkit.slug !== resolved.toolkit) {
        status = "ERROR";
        lastError = "Connected account toolkit does not match this app.";
      } else if (account.status === "ACTIVE") {
        status = "CONNECTED";
        lastError = null;
      } else if (account.status === "INITIATED" || account.status === "INITIALIZING") {
        status = "CONNECTING";
        lastError = null;
      } else {
        status = "ERROR";
        lastError = `Provider connection is ${String(account.status).toLowerCase()}.`;
      }
    } catch (error) {
      status = "ERROR";
      lastError = isConnectedAccountNotFound(error)
        ? "Connected account was not found. Reconnect this app."
        : "Could not verify the provider connection.";
    }

    await db
      .update(integrationTable)
      .set({
        status,
        lastError,
        lastHealthCheckAt: checkedAt,
        updatedAt: checkedAt,
      })
      .where(
        and(eq(integrationTable.id, existing.id), eq(integrationTable.workspaceId, workspace.id)),
      );

    return { ok: status === "CONNECTED", status, lastError, checkedAt, accountStatus };
  });

// ---------------------------------------------------------------------------
// Workspace webhooks
// ---------------------------------------------------------------------------

export const listWebhooks = createServerFn({ method: "GET" }).handler(async () => {
  const ctx = await requireDashboardContext();
  const { db, workspace, membership } = ctx;

  const rows = await db.query.workspaceWebhook.findMany({
    where: (fields, { eq: eqOp }) => eqOp(fields.workspaceId, workspace.id),
    orderBy: (fields, { desc: descOp }) => [descOp(fields.createdAt)],
  });

  return {
    isOwner: canManageWorkspace(membership.role),
    webhooks: rows.map(serializeWebhook),
  };
});

export const createWebhook = createServerFn({ method: "POST" })
  .validator(
    z.object({
      url: z.string().trim().min(8).max(2048),
      events: webhookEventsSchema,
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    const { db, workspace, membership } = ctx;
    requireOwner(membership.role);

    const url = validateWebhookUrl(data.url);
    const events = normalizeEvents(data.events);
    const existingCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(workspaceWebhook)
      .where(eq(workspaceWebhook.workspaceId, workspace.id));
    if (Number(existingCount[0]?.count ?? 0) >= 20) {
      throw new Error("Webhook limit reached.");
    }

    const secret = randomBytes(32).toString("hex");
    const now = new Date().toISOString();
    const row: typeof workspaceWebhook.$inferInsert = {
      id: randomUUID(),
      workspaceId: workspace.id,
      url,
      events: JSON.stringify(events),
      secretHash: secret,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    };
    const [created] = await db.insert(workspaceWebhook).values(row).returning();
    if (!created) throw new Error("Could not create webhook.");

    return { webhook: serializeWebhook(created), secret };
  });

export const updateWebhook = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().min(1).max(100),
      url: z.string().trim().min(8).max(2048).optional(),
      events: webhookEventsSchema.optional(),
      enabled: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    const { db, workspace, membership } = ctx;
    requireOwner(membership.role);

    const existing = await db.query.workspaceWebhook.findFirst({
      where: (fields, { and: andOp, eq: eqOp }) =>
        andOp(eqOp(fields.id, data.id), eqOp(fields.workspaceId, workspace.id)),
    });
    if (!existing) throw new Error("Webhook not found.");

    const nextUrl = data.url !== undefined ? validateWebhookUrl(data.url) : existing.url;
    const nextEvents =
      data.events !== undefined ? normalizeEvents(data.events) : parseEvents(existing.events);
    const nextEnabled = data.enabled ?? existing.enabled;

    const [updated] = await db
      .update(workspaceWebhook)
      .set({
        url: nextUrl,
        events: JSON.stringify(nextEvents),
        enabled: nextEnabled,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(eq(workspaceWebhook.id, existing.id), eq(workspaceWebhook.workspaceId, workspace.id)),
      )
      .returning();
    if (!updated) throw new Error("Could not update webhook.");

    return { webhook: serializeWebhook(updated) };
  });

export const deleteWebhook = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(100) }))
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    const { db, workspace, membership } = ctx;
    requireOwner(membership.role);

    const existing = await db.query.workspaceWebhook.findFirst({
      where: (fields, { and: andOp, eq: eqOp }) =>
        andOp(eqOp(fields.id, data.id), eqOp(fields.workspaceId, workspace.id)),
    });
    if (!existing) throw new Error("Webhook not found.");

    await db
      .delete(workspaceWebhook)
      .where(
        and(eq(workspaceWebhook.id, existing.id), eq(workspaceWebhook.workspaceId, workspace.id)),
      );
    return { ok: true };
  });

export const testWebhook = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1).max(100) }))
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    const { db, workspace, membership } = ctx;
    requireOwner(membership.role);

    const existing = await db.query.workspaceWebhook.findFirst({
      where: (fields, { and: andOp, eq: eqOp }) =>
        andOp(eqOp(fields.id, data.id), eqOp(fields.workspaceId, workspace.id)),
    });
    if (!existing) throw new Error("Webhook not found.");

    const result = await deliverWebhook({
      url: existing.url,
      secret: existing.secretHash,
      event: "webhook.test",
      payload: {},
      workspaceId: workspace.id,
    });
    const status = result.status > 0 ? result.status : null;

    await db
      .update(workspaceWebhook)
      .set({
        lastStatus: status,
        lastError: result.error,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(eq(workspaceWebhook.id, existing.id), eq(workspaceWebhook.workspaceId, workspace.id)),
      );

    return { ok: result.error === null, status, error: result.error };
  });

// ---------------------------------------------------------------------------
// Tool policies
// ---------------------------------------------------------------------------

export type ToolPolicyRow = {
  provider: string;
  toolName: string;
  label: string;
  description: string;
  riskLevel: string;
  requiresConnection: boolean;
  enabled: boolean;
  executionMode: "AUTO" | "APPROVAL";
};

export const listToolPolicies = createServerFn({ method: "GET" }).handler(async () => {
  const ctx = await requireDashboardContext();
  const { db, workspace, membership } = ctx;

  const rows = await db.query.integrationToolPolicy.findMany({
    where: (fields, { eq: eqOp }) => eqOp(fields.workspaceId, workspace.id),
  });
  const rowByKey = new Map(rows.map((row) => [`${row.provider}:${row.toolName}`, row]));

  const tools: ToolPolicyRow[] = integrationTools.map((tool) => {
    const row = rowByKey.get(`${tool.provider}:${tool.actionType}`);
    const executionMode: "AUTO" | "APPROVAL" =
      row?.executionMode === "AUTO" || row?.executionMode === "APPROVAL"
        ? row.executionMode
        : tool.requiresApproval
          ? "APPROVAL"
          : "AUTO";
    return {
      provider: tool.provider,
      toolName: tool.actionType,
      label: tool.label,
      description: tool.description,
      riskLevel: tool.riskLevel,
      requiresConnection: tool.requiresConnection,
      enabled: row?.enabled ?? true,
      executionMode,
    };
  });

  return {
    isOwner: canManageWorkspace(membership.role),
    tools,
  };
});

export const saveToolPolicy = createServerFn({ method: "POST" })
  .validator(
    z.object({
      provider: z.string().trim().min(1).max(60),
      toolName: z.string().trim().min(1).max(120),
      enabled: z.boolean(),
      executionMode: executionModeSchema,
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    const { db, workspace, membership } = ctx;
    requireOwner(membership.role);

    const tool = getIntegrationTool(data.toolName);
    if (!tool) throw new Error("Unknown tool.");
    if (tool.provider !== data.provider) throw new Error("Tool provider mismatch.");

    const now = new Date().toISOString();
    await db
      .insert(integrationToolPolicy)
      .values({
        id: randomUUID(),
        workspaceId: workspace.id,
        provider: tool.provider,
        toolName: tool.actionType,
        enabled: data.enabled,
        executionMode: data.executionMode,
        config: "{}",
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          integrationToolPolicy.workspaceId,
          integrationToolPolicy.provider,
          integrationToolPolicy.toolName,
        ],
        set: {
          enabled: data.enabled,
          executionMode: data.executionMode,
          updatedAt: now,
        },
      });

    return {
      ok: true,
      provider: tool.provider,
      toolName: tool.actionType,
      enabled: data.enabled,
      executionMode: data.executionMode,
    };
  });
