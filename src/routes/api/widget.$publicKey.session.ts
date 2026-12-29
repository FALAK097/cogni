import { randomUUID } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { getConversationHandoffStatus } from "@/features/conversations/handoff-expectations";
import { getVisitorConversationMessages } from "@/features/conversations/server/conversation-service";
import { getHasWidgetConversationCond } from "@/features/widget/server/widget-data-filters";
import {
  createWidgetBootstrapToken,
  verifyWidgetBootstrapToken,
} from "@/features/widget/server/widget-bootstrap";
import {
  assertPreviewWidgetAccess,
  assertPublicWidgetAccess,
  bearerToken,
  resolveRequestHostname,
} from "@/features/widget/server/widget-public";
import { validateEmbedOrigin } from "@/features/widget/server/widget-service";
import {
  getRequestOrigin,
  toWidgetHistoryMessages,
  widgetPreflightResponse,
} from "@/features/widget/server/widget-utils";
import { normalizeHostnameForMatch } from "@/features/widget/domain";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { getDb } from "@/lib/db/client";
import { checkRateLimits, getTrustedClientIp } from "@/lib/rate-limit/shared";

const metadataSchema = z
  .object({
    hostname: z.string().trim().min(1).max(253).nullable().default(null),
    pageUrl: z.string().max(2_000).nullable().default(null),
    referrer: z.string().max(2_000).nullable().default(null),
    browser: z.string().max(100).nullable().default(null),
    deviceType: z.string().max(50).nullable().default(null),
    os: z.string().max(100).nullable().default(null),
    country: z.string().max(100).nullable().default(null),
    city: z.string().max(100).nullable().default(null),
    timezone: z.string().max(100).nullable().default(null),
    language: z.string().max(50).nullable().default(null),
    screenSize: z.string().max(50).nullable().default(null),
  })
  .partial()
  .default({});

const sessionBodySchema = z.object({
  preview: z.boolean().default(false),
  sessionId: z.string().uuid().nullable().optional(),
  browserSessionId: z.string().uuid().nullable().optional(),
  visitorId: z.string().uuid().nullable().optional(),
  hostname: z.string().trim().min(1).max(253).nullable().optional(),
  metadata: metadataSchema,
});

function withCors(response: Response, request: Request, allowedDomains: string[]) {
  const origin = getRequestOrigin(request);
  if (!origin || !validateEmbedOrigin(origin, allowedDomains)) return response;
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  headers.set("Access-Control-Expose-Headers", "X-Widget-Session-Id, X-Widget-Session-Token");
  headers.set("Vary", "Origin");
  return new Response(response.body, { status: response.status, headers });
}

export const Route = createFileRoute("/api/widget/$publicKey/session")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => widgetPreflightResponse(request),
      POST: async ({ request, params }) => {
        const clientIp = getTrustedClientIp(request.headers);
        const rate = await checkRateLimits([
          { key: `widget-session:ip:${clientIp}`, limit: 120, windowMs: 60_000 },
          { key: `widget-session:key:${params.publicKey}`, limit: 900, windowMs: 60_000 },
        ]);
        if (!rate.allowed) {
          if (rate.unavailable) {
            return Response.json(
              { error: "Rate limiting is temporarily unavailable." },
              { status: 503, headers: { "Retry-After": "5" } },
            );
          }
          return Response.json(
            { error: "Too many session requests. Wait a moment before trying again." },
            {
              status: 429,
              headers: { "Retry-After": String(Math.max(1, Math.ceil(rate.retryAfterMs / 1_000))) },
            },
          );
        }

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return Response.json({ error: "Invalid widget session request." }, { status: 400 });
        }
        const parsed = sessionBodySchema.safeParse(rawBody);
        if (!parsed.success) {
          return Response.json({ error: "Invalid widget session request." }, { status: 400 });
        }

        const db = getDb();
        const { publicKey } = params;
        const body = parsed.data;

        if (body.preview) {
          try {
            const ctx = await requireDashboardContext();
            const access = await assertPreviewWidgetAccess(db, publicKey, request);
            if (!("error" in access) && access.widget.workspaceId !== ctx.workspace.id) {
              return Response.json({ error: "Preview access denied." }, { status: 403 });
            }
            if ("error" in access) return access.error;
            const browserSessionId = body.sessionId ?? body.browserSessionId ?? randomUUID();
            return Response.json({
              sessionId: null,
              browserSessionId,
              token: null,
              preview: true,
              workspaceId: access.widget.workspaceId,
              publicKey,
              isNew: true,
              enableLeadCapture: false,
              leadCaptureKeywords: [],
              enableBrochure: access.settings.enableBrochure,
              brochureSuggestionText: access.settings.brochureSuggestionText,
              visitor: null,
              handoff: null,
              pendingCsat: null,
              messages: [],
            });
          } catch {
            return Response.json({ error: "Preview access denied." }, { status: 403 });
          }
        }

        const resolvedHostname = normalizeHostnameForMatch(
          body.hostname ??
            body.metadata.hostname ??
            resolveRequestHostname(request) ??
            request.headers.get("x-widget-hostname"),
        );
        const access = await assertPublicWidgetAccess(db, publicKey, request, {
          hostname: resolvedHostname,
        });
        if ("error" in access) return access.error;

        const { widget, settings, allowedDomains } = access;
        const hostname = resolvedHostname ?? "unknown";

        const token = bearerToken(request);
        const nowIso = new Date().toISOString();

        const visitorSession = token
          ? await db.query.visitorSession.findFirst({
              where: (fields, { eq, and, gt }) =>
                and(
                  eq(fields.widgetId, widget.id),
                  eq(fields.token, token),
                  gt(fields.messageCount, 0),
                  gt(fields.expiresAt, nowIso),
                  getHasWidgetConversationCond(fields),
                ),
            })
          : null;

        const bootstrapClaims = !visitorSession && token ? verifyWidgetBootstrapToken(token) : null;
        if (
          token &&
          !visitorSession &&
          (!bootstrapClaims ||
            bootstrapClaims.widgetId !== widget.id ||
            bootstrapClaims.publicKey !== publicKey ||
            bootstrapClaims.hostname !== hostname ||
            bootstrapClaims.browserSessionId !== (body.sessionId ?? body.browserSessionId))
        ) {
          return Response.json({ error: "Widget session is invalid or expired." }, { status: 401 });
        }

        const requestedBrowserSessionId = body.sessionId ?? body.browserSessionId ?? null;
        let browserSessionId =
          visitorSession?.browserSessionId ?? requestedBrowserSessionId ?? randomUUID();

        if (
          visitorSession &&
          (visitorSession.hostname !== hostname ||
            visitorSession.browserSessionId !== requestedBrowserSessionId)
        ) {
          return Response.json({ error: "Widget session is invalid or expired." }, { status: 401 });
        }

        if (!visitorSession) {
          const existingForBrowserSession = await db.query.visitorSession.findFirst({
            where: (fields, { eq, and }) =>
              and(eq(fields.widgetId, widget.id), eq(fields.browserSessionId, browserSessionId)),
            columns: { id: true },
          });
          if (existingForBrowserSession) {
            browserSessionId = randomUUID();
          }
        }

        const messages = visitorSession
          ? await getVisitorConversationMessages({
              db,
              workspaceId: widget.workspaceId,
              visitorSessionId: visitorSession.id,
            })
          : [];

        const linkedConversation = visitorSession
          ? await db.query.conversation.findFirst({
              where: (fields, { eq, and, ne }) =>
                and(
                  eq(fields.workspaceId, widget.workspaceId),
                  eq(fields.visitorSessionId, visitorSession.id),
                  ne(fields.status, "CLOSED"),
                ),
              orderBy: (fields, { desc }) => [desc(fields.updatedAt)],
              with: {
                workspaceMember: {
                  with: { user: { columns: { name: true } } },
                },
              },
            })
          : null;

        const handoff = linkedConversation
          ? getConversationHandoffStatus({
              status: linkedConversation.status,
              aiPaused: linkedConversation.aiPaused,
              assigneeName: linkedConversation.workspaceMember?.user?.name ?? null,
            })
          : null;

        let pendingCsat: { conversationId: string } | null = null;
        if (visitorSession) {
          const closedConversation = await db.query.conversation.findFirst({
            where: (fields, { eq, and }) =>
              and(
                eq(fields.workspaceId, widget.workspaceId),
                eq(fields.visitorSessionId, visitorSession.id),
                eq(fields.status, "CLOSED"),
                eq(fields.channel, "WIDGET"),
              ),
            orderBy: (fields, { desc }) => [desc(fields.updatedAt)],
            columns: { id: true },
          });
          if (closedConversation) {
            const existingCsat = await db.query.csatResponse.findFirst({
              where: (fields, { eq, and }) =>
                and(
                  eq(fields.workspaceId, widget.workspaceId),
                  eq(fields.conversationId, closedConversation.id),
                ),
              columns: { id: true },
            });
            if (!existingCsat) {
              pendingCsat = { conversationId: closedConversation.id };
            }
          }
        }

        const responseToken =
          visitorSession?.token ??
          createWidgetBootstrapToken({
            widgetId: widget.id,
            publicKey: widget.publicKey,
            browserSessionId,
            visitorId: body.visitorId ?? bootstrapClaims?.visitorId ?? randomUUID(),
            hostname,
          });

        const response = Response.json(
          {
            sessionId: visitorSession?.id ?? null,
            browserSessionId,
            token: responseToken,
            preview: false,
            workspaceId: widget.workspaceId,
            publicKey: widget.publicKey,
            isNew: visitorSession === null,
            enableLeadCapture: settings.enableLeadCapture,
            leadCaptureKeywords: settings.leadCaptureKeywords,
            enableBrochure: settings.enableBrochure,
            brochureSuggestionText: settings.brochureSuggestionText,
            visitor: visitorSession
              ? {
                  name: visitorSession.name,
                  email: visitorSession.email,
                  phone: visitorSession.phone,
                  leadCapturedAt: visitorSession.leadCapturedAt,
                }
              : null,
            handoff: handoff
              ? {
                  state: handoff.state,
                  label: handoff.label,
                  description: handoff.description,
                  assigneeName: handoff.assigneeName,
                }
              : null,
            pendingCsat,
            messages: toWidgetHistoryMessages(messages),
          },
          { headers: { "Cache-Control": "no-store" } },
        );

        return withCors(response, request, allowedDomains);
      },
    },
  },
});
