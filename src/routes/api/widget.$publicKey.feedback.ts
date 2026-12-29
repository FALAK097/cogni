import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { setAiMessageFeedback } from "@/features/conversations/server/conversation-service";
import {
  assertPublicWidgetAccess,
  requireAuthorizedVisitorSession,
} from "@/features/widget/server/widget-public";
import { validateEmbedOrigin } from "@/features/widget/server/widget-service";
import { getRequestOrigin, widgetPreflightResponse } from "@/features/widget/server/widget-utils";
import { getDb } from "@/lib/db/client";
import { checkRateLimits, getTrustedClientIp } from "@/lib/rate-limit/shared";

const feedbackSchema = z.object({
  messageId: z.string().min(1).max(120),
  sessionId: z.string().uuid(),
  feedback: z.enum(["positive", "negative"]),
  reason: z.string().trim().max(500).nullable().optional().default(null),
});

export const Route = createFileRoute("/api/widget/$publicKey/feedback")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => widgetPreflightResponse(request),
      POST: async ({ request, params }) => {
        const { publicKey } = params;
        const clientIp = getTrustedClientIp(request.headers);
        const rate = await checkRateLimits([
          { key: `widget-feedback:ip:${clientIp}`, limit: 30, windowMs: 60_000 },
          { key: `widget-feedback:key:${publicKey}`, limit: 120, windowMs: 60_000 },
        ]);
        if (!rate.allowed) {
          if (rate.unavailable) {
            return Response.json(
              { error: "Rate limiting is temporarily unavailable." },
              { status: 503, headers: { "Retry-After": "5" } },
            );
          }
          return Response.json(
            { error: "Too many requests. Wait a moment before trying again." },
            {
              status: 429,
              headers: { "Retry-After": String(Math.max(1, Math.ceil(rate.retryAfterMs / 1_000))) },
            },
          );
        }

        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return Response.json({ error: "Invalid feedback payload." }, { status: 400 });
        }
        const parsed = feedbackSchema.safeParse(raw);
        if (!parsed.success) {
          return Response.json({ error: "Invalid feedback payload." }, { status: 400 });
        }

        const body = parsed.data;
        const db = getDb();
        const hostname = request.headers.get("x-widget-hostname") ?? null;
        const access = await assertPublicWidgetAccess(db, publicKey, request, { hostname });
        if ("error" in access) return access.error;

        const authorized = await requireAuthorizedVisitorSession(db, publicKey, request);
        if ("error" in authorized) return authorized.error;

        const conversation = await db.query.conversation.findFirst({
          where: (fields, { eq, and, ne }) =>
            and(
              eq(fields.visitorSessionId, authorized.session.id),
              eq(fields.workspaceId, access.widget.workspaceId),
              eq(fields.widgetId, access.widget.id),
              ne(fields.status, "CLOSED"),
            ),
          orderBy: (fields, { desc }) => [desc(fields.updatedAt)],
        });

        if (!conversation) {
          return Response.json({ error: "Active conversation not found." }, { status: 404 });
        }

        const updated = await setAiMessageFeedback({
          db,
          conversationId: conversation.id,
          workspaceId: access.widget.workspaceId,
          visitorSessionId: authorized.session.id,
          messageId: body.messageId,
          feedback: body.feedback,
          reason: body.reason ?? null,
          feedbackAt: new Date().toISOString(),
        });

        if (!updated) {
          return Response.json({ error: "Message not found." }, { status: 404 });
        }

        const origin = getRequestOrigin(request);
        if (origin && validateEmbedOrigin(origin, access.allowedDomains)) {
          return new Response(null, {
            status: 204,
            headers: { "Access-Control-Allow-Origin": origin, Vary: "Origin" },
          });
        }
        return new Response(null, { status: 204 });
      },
    },
  },
});
