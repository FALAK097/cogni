import { randomUUID } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import {
  assertPublicWidgetAccess,
  requireAuthorizedVisitorSession,
} from "@/features/widget/server/widget-public";
import { validateEmbedOrigin } from "@/features/widget/server/widget-service";
import { getRequestOrigin, widgetPreflightResponse } from "@/features/widget/server/widget-utils";
import { getDb, isUniqueConstraintError } from "@/lib/db/client";
import { csatResponse } from "@/lib/db/schema";
import { checkRateLimits, getTrustedClientIp } from "@/lib/rate-limit/shared";

const csatBodySchema = z.object({
  sessionId: z.string().uuid(),
  conversationId: z.string().trim().min(1).max(120),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1_000).nullable().optional(),
});

function withCors(response: Response, request: Request, allowedDomains: string[]) {
  const origin = getRequestOrigin(request);
  if (!origin || !validateEmbedOrigin(origin, allowedDomains)) return response;
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Vary", "Origin");
  return new Response(response.body, { status: response.status, headers });
}

export const Route = createFileRoute("/api/widget/$publicKey/csat")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => widgetPreflightResponse(request),
      POST: async ({ request, params }) => {
        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return Response.json({ error: "Invalid feedback payload." }, { status: 400 });
        }
        const parsed = csatBodySchema.safeParse(raw);
        if (!parsed.success) {
          return Response.json({ error: "Invalid feedback payload." }, { status: 400 });
        }

        const db = getDb();
        const body = parsed.data;
        const hostname = request.headers.get("x-widget-hostname") ?? null;
        const access = await assertPublicWidgetAccess(db, params.publicKey, request, { hostname });
        if ("error" in access) return access.error;

        const authorized = await requireAuthorizedVisitorSession(db, params.publicKey, request);
        if ("error" in authorized) return authorized.error;

        if (authorized.session.id !== body.sessionId) {
          return Response.json({ error: "Session not found." }, { status: 404 });
        }

        const clientIp = getTrustedClientIp(request.headers);
        const rate = await checkRateLimits([
          { key: `widget-csat:ip:${clientIp}`, limit: 60, windowMs: 60_000 },
          { key: `widget-csat:visitor:${authorized.session.id}`, limit: 10, windowMs: 60_000 },
        ]);
        if (!rate.allowed) {
          const retryAfter = "retryAfterMs" in rate ? rate.retryAfterMs : 60_000;
          return Response.json(
            { error: "Too many requests. Wait a moment before trying again." },
            {
              status: 429,
              headers: { "Retry-After": String(Math.ceil(retryAfter / 1_000)) },
            },
          );
        }

        const conversationRow = await db.query.conversation.findFirst({
          where: (fields, { eq, and }) =>
            and(
              eq(fields.id, body.conversationId),
              eq(fields.workspaceId, access.widget.workspaceId),
              eq(fields.visitorSessionId, authorized.session.id),
              eq(fields.status, "CLOSED"),
            ),
          columns: { id: true },
        });
        if (!conversationRow) {
          return Response.json({ error: "Conversation not found." }, { status: 404 });
        }

        const comment = body.comment?.trim() ? body.comment.trim() : null;
        try {
          await db.insert(csatResponse).values({
            id: randomUUID(),
            workspaceId: access.widget.workspaceId,
            conversationId: conversationRow.id,
            rating: body.rating,
            comment,
            createdAt: new Date().toISOString(),
          });
        } catch (error) {
          if (!isUniqueConstraintError(error)) {
            return Response.json({ error: "Could not save feedback." }, { status: 500 });
          }
          const already = Response.json({
            ok: true,
            alreadySubmitted: true,
            rating: body.rating,
          });
          return withCors(already, request, access.allowedDomains);
        }

        const response = Response.json({ ok: true, rating: body.rating });
        return withCors(response, request, access.allowedDomains);
      },
    },
  },
});
