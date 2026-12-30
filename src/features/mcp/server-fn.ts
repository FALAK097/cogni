import { randomUUID } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import {
  MCP_SCOPES,
  normalizeMcpScopes,
  parseMcpScopes,
  type McpScope,
} from "@/features/mcp/constants";
import { createMcpTokenSecret } from "@/features/mcp/server/tokens";
import { canManageWorkspace } from "@/lib/auth/permissions";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { getPlanDefinition } from "@/lib/billing/plans";
import { mcpToken as mcpTokenTable, user as userTable } from "@/lib/db/schema";
import { env } from "@/lib/env/server";
import { emitDomainEvent } from "@/lib/events/domain-events";

export type McpTokenRow = {
  id: string;
  name: string;
  tokenPrefix: string;
  scopes: McpScope[];
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  active: boolean;
  createdByName: string;
  createdByEmail: string;
};

export type McpSettingsData = {
  canManage: boolean;
  endpointUrl: string;
  tokens: McpTokenRow[];
};

function resolveMcpEndpointUrl() {
  const baseUrl = (env.BETTER_AUTH_URL || "https://cogni.morrowoodstudio.dev").replace(/\/+$/, "");
  return `${baseUrl}/api/mcp`;
}

function requireMcpOwner(role: string) {
  if (!canManageWorkspace(role)) {
    throw new Error("Only workspace owners can manage API keys.");
  }
}

export const listMcpTokens = createServerFn({ method: "GET" }).handler(
  async (): Promise<McpSettingsData> => {
    const ctx = await requireDashboardContext();
    const canManage = canManageWorkspace(ctx.membership.role);
    if (!canManage) {
      return { canManage: false, endpointUrl: resolveMcpEndpointUrl(), tokens: [] };
    }

    const rows = await ctx.db
      .select({
        id: mcpTokenTable.id,
        name: mcpTokenTable.name,
        tokenPrefix: mcpTokenTable.tokenPrefix,
        scopes: mcpTokenTable.scopes,
        createdAt: mcpTokenTable.createdAt,
        lastUsedAt: mcpTokenTable.lastUsedAt,
        expiresAt: mcpTokenTable.expiresAt,
        revokedAt: mcpTokenTable.revokedAt,
        createdByName: userTable.name,
        createdByEmail: userTable.email,
      })
      .from(mcpTokenTable)
      .innerJoin(userTable, eq(mcpTokenTable.createdByUserId, userTable.id))
      .where(eq(mcpTokenTable.workspaceId, ctx.workspace.id))
      .orderBy(desc(mcpTokenTable.createdAt));

    const now = Date.now();
    return {
      canManage: true,
      endpointUrl: resolveMcpEndpointUrl(),
      tokens: rows.map((row) => ({
        id: row.id,
        name: row.name,
        tokenPrefix: row.tokenPrefix,
        scopes: parseMcpScopes(row.scopes),
        createdAt: row.createdAt,
        lastUsedAt: row.lastUsedAt,
        expiresAt: row.expiresAt,
        revokedAt: row.revokedAt,
        active: !row.revokedAt && (!row.expiresAt || Date.parse(row.expiresAt) > now),
        createdByName: row.createdByName,
        createdByEmail: row.createdByEmail,
      })),
    };
  },
);

const createTokenInputSchema = z.object({
  name: z.string().trim().min(1, "Enter a token name.").max(80),
  scopes: z.array(z.enum(MCP_SCOPES)).min(1).max(2),
});

export const createMcpToken = createServerFn({ method: "POST" })
  .validator(createTokenInputSchema)
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    requireMcpOwner(ctx.membership.role);
    const planDefinition = ctx.entitlement.selfHosted
      ? null
      : getPlanDefinition(ctx.entitlement.effectivePlan);
    if (planDefinition && !planDefinition.limits.mcpAccess) {
      throw new Error("API keys are available on the Growth plan.");
    }
    const { db, workspace, session } = ctx;

    const [activeCountRow] = await db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(mcpTokenTable)
      .where(and(eq(mcpTokenTable.workspaceId, workspace.id), isNull(mcpTokenTable.revokedAt)));
    if ((activeCountRow?.count ?? 0) >= 25) {
      throw new Error("Up to 25 active API keys are allowed. Revoke one first.");
    }

    const scopes = normalizeMcpScopes(data.scopes);
    const { token, tokenHash, tokenPrefix } = createMcpTokenSecret();
    const id = randomUUID();
    const nowIso = new Date().toISOString();

    await db.insert(mcpTokenTable).values({
      id,
      workspaceId: workspace.id,
      name: data.name,
      tokenHash,
      tokenPrefix,
      scopes: JSON.stringify(scopes),
      createdByUserId: session.user.id,
      createdAt: nowIso,
    });

    await emitDomainEvent({
      db,
      workspaceId: workspace.id,
      type: "mcp.token_created",
      entityId: id,
      payload: { name: data.name, tokenPrefix, scopes },
    });

    const record: McpTokenRow = {
      id,
      name: data.name,
      tokenPrefix,
      scopes,
      createdAt: nowIso,
      lastUsedAt: null,
      expiresAt: null,
      revokedAt: null,
      active: true,
      createdByName: session.user.name,
      createdByEmail: session.user.email,
    };

    return { token, record };
  });

export const revokeMcpToken = createServerFn({ method: "POST" })
  .validator(z.object({ tokenId: z.string().min(1).max(128) }))
  .handler(async ({ data }) => {
    const ctx = await requireDashboardContext();
    requireMcpOwner(ctx.membership.role);
    const { db, workspace } = ctx;

    const [existing] = await db
      .select({
        id: mcpTokenTable.id,
        name: mcpTokenTable.name,
        tokenPrefix: mcpTokenTable.tokenPrefix,
        revokedAt: mcpTokenTable.revokedAt,
      })
      .from(mcpTokenTable)
      .where(and(eq(mcpTokenTable.id, data.tokenId), eq(mcpTokenTable.workspaceId, workspace.id)))
      .limit(1);
    if (!existing) throw new Error("API key not found.");
    if (existing.revokedAt) {
      return { ok: true as const, revokedAt: existing.revokedAt };
    }

    const revokedAt = new Date().toISOString();
    await db
      .update(mcpTokenTable)
      .set({ revokedAt })
      .where(and(eq(mcpTokenTable.id, existing.id), eq(mcpTokenTable.workspaceId, workspace.id)));
    await emitDomainEvent({
      db,
      workspaceId: workspace.id,
      type: "mcp.token_revoked",
      entityId: existing.id,
      payload: { name: existing.name, tokenPrefix: existing.tokenPrefix },
    });

    return { ok: true as const, revokedAt };
  });
