import { createFileRoute } from "@tanstack/react-router";

import { handleMcpJsonRpcMessage, type JsonRpcResponse } from "@/features/mcp/server/protocol";
import { authenticateMcpToken, extractBearerToken } from "@/features/mcp/server/tokens";
import { getWorkspaceEntitlement } from "@/lib/billing/access";
import { getPlanDefinition } from "@/lib/billing/plans";
import { logError } from "@/lib/logging/logger";
import { checkRateLimits, getTrustedClientIp, type RateLimitResult } from "@/lib/rate-limit/shared";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, MCP-Protocol-Version",
  "Access-Control-Max-Age": "86400",
} as const;

const MAX_BODY_BYTES = 512_000;

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS,
      ...headers,
    },
  });
}

function emptyResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, {
    status,
    headers: {
      ...CORS_HEADERS,
      ...headers,
    },
  });
}

function unauthorizedResponse(message = "Missing or invalid MCP token."): Response {
  return jsonResponse(
    {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32001, message },
    },
    401,
    { "WWW-Authenticate": 'Bearer realm="cogni-mcp"' },
  );
}

function rateLimitResponse(result: Extract<RateLimitResult, { allowed: false }>): Response {
  if (result.unavailable) {
    return jsonResponse(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32000, message: "Rate limiting is temporarily unavailable." },
      },
      503,
    );
  }
  const retryAfterSeconds = Math.max(1, Math.ceil(result.retryAfterMs / 1000));
  return jsonResponse(
    {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32029, message: "Rate limit exceeded. Try again shortly." },
    },
    429,
    { "Retry-After": String(retryAfterSeconds) },
  );
}

export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      OPTIONS: async () => emptyResponse(204),
      GET: async () =>
        jsonResponse(
          {
            jsonrpc: "2.0",
            id: null,
            error: {
              code: -32000,
              message: "This MCP server is stateless and only accepts POST requests.",
            },
          },
          405,
          { Allow: "POST, OPTIONS" },
        ),
      DELETE: async () => emptyResponse(405, { Allow: "POST, OPTIONS" }),
      POST: async ({ request }) => {
        const ipLimit = await checkRateLimits([
          { key: `mcp:ip:${getTrustedClientIp(request.headers)}`, limit: 300, windowMs: 60_000 },
        ]);
        if (!ipLimit.allowed) return rateLimitResponse(ipLimit);

        const rawToken = extractBearerToken(request);
        if (!rawToken) return unauthorizedResponse();

        let ctx: Awaited<ReturnType<typeof authenticateMcpToken>>;
        try {
          ctx = await authenticateMcpToken(rawToken);
        } catch (error) {
          logError("mcp.auth.error", {
            error: error instanceof Error ? error.message : "Unknown MCP auth error",
          });
          return jsonResponse(
            {
              jsonrpc: "2.0",
              id: null,
              error: { code: -32603, message: "Internal error." },
            },
            500,
          );
        }
        if (!ctx) return unauthorizedResponse();

        const entitlement = await getWorkspaceEntitlement(ctx.db, ctx.workspace.id);
        if (!entitlement.active) {
          return jsonResponse(
            {
              jsonrpc: "2.0",
              id: null,
              error: { code: -32001, message: "Activate a paid plan to use this workspace." },
            },
            402,
          );
        }
        const planDefinition = entitlement.selfHosted
          ? null
          : getPlanDefinition(entitlement.effectivePlan);
        if (planDefinition && !planDefinition.limits.mcpAccess) {
          return jsonResponse(
            {
              jsonrpc: "2.0",
              id: null,
              error: { code: -32001, message: "MCP access is available on the Growth plan." },
            },
            403,
          );
        }

        const tokenLimit = await checkRateLimits([
          { key: `mcp:token:${ctx.token.id}`, limit: 120, windowMs: 60_000 },
          { key: `mcp:workspace:${ctx.workspace.id}`, limit: 600, windowMs: 60_000 },
        ]);
        if (!tokenLimit.allowed) return rateLimitResponse(tokenLimit);

        const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
        if (!contentType.startsWith("application/json")) {
          return jsonResponse(
            {
              jsonrpc: "2.0",
              id: null,
              error: { code: -32600, message: "Content-Type must be application/json." },
            },
            415,
          );
        }

        const contentLength = Number(request.headers.get("content-length") ?? "0");
        if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
          return jsonResponse(
            {
              jsonrpc: "2.0",
              id: null,
              error: { code: -32600, message: "Request body is too large." },
            },
            413,
          );
        }

        const rawBody = await request.text();
        if (rawBody.length > MAX_BODY_BYTES) {
          return jsonResponse(
            {
              jsonrpc: "2.0",
              id: null,
              error: { code: -32600, message: "Request body is too large." },
            },
            413,
          );
        }

        let payload: unknown;
        try {
          payload = JSON.parse(rawBody) as unknown;
        } catch {
          return jsonResponse(
            {
              jsonrpc: "2.0",
              id: null,
              error: { code: -32700, message: "Parse error." },
            },
            400,
          );
        }

        if (Array.isArray(payload)) {
          if (payload.length === 0) {
            return jsonResponse(
              {
                jsonrpc: "2.0",
                id: null,
                error: { code: -32600, message: "Invalid Request." },
              },
              400,
            );
          }
          const responses = (
            await Promise.all(payload.map((message) => handleMcpJsonRpcMessage(ctx, message)))
          ).filter((response): response is JsonRpcResponse => response !== null);
          if (responses.length === 0) return emptyResponse(202);
          return jsonResponse(responses);
        }

        const response = await handleMcpJsonRpcMessage(ctx, payload);
        if (!response) return emptyResponse(202);
        return jsonResponse(response);
      },
    },
  },
});
