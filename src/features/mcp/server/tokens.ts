import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";

import {
  MCP_TOKEN_DISPLAY_PREFIX_LENGTH,
  MCP_TOKEN_PREFIX,
  parseMcpScopes,
  type McpScope,
} from "@/features/mcp/constants";
import { getDb, type Db } from "@/lib/db/client";
import {
  mcpToken as mcpTokenTable,
  user as userTable,
  workspace as workspaceTable,
  workspaceMember as workspaceMemberTable,
} from "@/lib/db/schema";

export type McpAuthContext = {
  db: Db;
  token: typeof mcpTokenTable.$inferSelect;
  workspace: typeof workspaceTable.$inferSelect;
  scopes: McpScope[];
  membershipId: string;
  memberRole: string;
  createdByName: string;
  createdByEmail: string;
  actorName: string;
};

const MCP_TOKEN_LAST_USED_THROTTLE_MS = 60_000;

export function hashMcpToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createMcpTokenSecret() {
  const token = `${MCP_TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
  return {
    token,
    tokenHash: hashMcpToken(token),
    tokenPrefix: token.slice(0, MCP_TOKEN_DISPLAY_PREFIX_LENGTH),
  };
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization")?.trim();
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();
  if (!token || !token.startsWith(MCP_TOKEN_PREFIX)) return null;
  return token;
}

export function hasMcpScope(scopes: readonly McpScope[], required: McpScope) {
  return required === "read" ? scopes.includes("read") : scopes.includes("write");
}

export async function authenticateMcpToken(
  rawToken: string,
  db: Db = getDb(),
): Promise<McpAuthContext | null> {
  const tokenHash = hashMcpToken(rawToken);
  const [row] = await db
    .select({
      token: mcpTokenTable,
      workspace: workspaceTable,
      createdByName: userTable.name,
      createdByEmail: userTable.email,
      membershipId: workspaceMemberTable.id,
      memberRole: workspaceMemberTable.role,
    })
    .from(mcpTokenTable)
    .innerJoin(workspaceTable, eq(mcpTokenTable.workspaceId, workspaceTable.id))
    .innerJoin(userTable, eq(mcpTokenTable.createdByUserId, userTable.id))
    .innerJoin(
      workspaceMemberTable,
      and(
        eq(workspaceMemberTable.workspaceId, mcpTokenTable.workspaceId),
        eq(workspaceMemberTable.userId, mcpTokenTable.createdByUserId),
      ),
    )
    .where(and(eq(mcpTokenTable.tokenHash, tokenHash), isNull(mcpTokenTable.revokedAt)))
    .limit(1);

  if (!row) return null;
  if (row.token.expiresAt && Date.parse(row.token.expiresAt) <= Date.now()) return null;

  const nowMs = Date.now();
  const lastUsedAtMs = row.token.lastUsedAt ? Date.parse(row.token.lastUsedAt) : Number.NaN;
  const lastUsedAtIsRecent =
    Number.isFinite(lastUsedAtMs) && nowMs - lastUsedAtMs < MCP_TOKEN_LAST_USED_THROTTLE_MS;
  if (!lastUsedAtIsRecent) {
    await db
      .update(mcpTokenTable)
      .set({ lastUsedAt: new Date(nowMs).toISOString() })
      .where(eq(mcpTokenTable.id, row.token.id))
      .catch(() => undefined);
  }

  const scopes = parseMcpScopes(row.token.scopes);
  const actorName = `${row.createdByName} via MCP`.slice(0, 120);

  return {
    db,
    token: row.token,
    workspace: row.workspace,
    scopes,
    membershipId: row.membershipId,
    memberRole: row.memberRole,
    createdByName: row.createdByName,
    createdByEmail: row.createdByEmail,
    actorName,
  };
}
