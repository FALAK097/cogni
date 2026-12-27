import { createHmac } from "node:crypto";
import { and, eq } from "drizzle-orm";

import type { Db } from "@/lib/db/client";
import { workspaceWebhook } from "@/lib/db/schema";

export function isPrivateWebhookTarget(url: URL): boolean {
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  if (host.startsWith("127.") || host.startsWith("10.") || host.startsWith("192.168.")) {
    return true;
  }
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (host.startsWith("169.254.") || host.startsWith("fc") || host.startsWith("fd")) return true;
  return false;
}

export function signWebhookBody(secret: string, body: string) {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

export async function deliverWebhook({
  url,
  secret,
  event,
  payload,
  workspaceId,
}: {
  url: string;
  secret: string;
  event: string;
  payload: Record<string, unknown>;
  workspaceId: string;
}) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { status: 400, error: "Invalid webhook URL." };
  }
  if (
    (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
    isPrivateWebhookTarget(parsed)
  ) {
    return { status: 400, error: "Webhook URL is not allowed." };
  }

  const body = JSON.stringify({
    event,
    workspaceId,
    timestamp: new Date().toISOString(),
    data: payload,
  });

  try {
    const response = await fetch(parsed.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Cogni-Webhooks/1.0",
        "x-cogni-event": event,
        "x-cogni-signature": signWebhookBody(secret, body),
      },
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(8_000),
    });
    return { status: response.status, error: response.ok ? null : `HTTP ${response.status}` };
  } catch (error) {
    return {
      status: 0,
      error: error instanceof Error ? error.message.slice(0, 240) : "Webhook delivery failed.",
    };
  }
}

export async function dispatchWorkspaceWebhooks({
  db,
  workspaceId,
  event,
  payload,
}: {
  db: Db;
  workspaceId: string;
  event: string;
  payload: Record<string, unknown>;
}) {
  const hooks = await db.query.workspaceWebhook.findMany({
    where: (fields, { and: andOp, eq: eqOp }) =>
      andOp(eqOp(fields.workspaceId, workspaceId), eqOp(fields.enabled, true)),
    limit: 20,
  });
  const matching = hooks.filter((hook) => {
    try {
      const events = JSON.parse(hook.events || "[]") as unknown;
      return Array.isArray(events) && events.includes(event);
    } catch {
      return false;
    }
  });
  await Promise.all(
    matching.map(async (hook) => {
      const result = await deliverWebhook({
        url: hook.url,
        secret: hook.secretHash,
        event,
        payload,
        workspaceId,
      });
      await db
        .update(workspaceWebhook)
        .set({
          lastStatus: result.status,
          lastError: result.error,
          updatedAt: new Date().toISOString(),
        })
        .where(and(eq(workspaceWebhook.id, hook.id), eq(workspaceWebhook.workspaceId, workspaceId)))
        .catch(() => {});
    }),
  );
}
