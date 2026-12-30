import { randomUUID } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { recordAiMessage } from "@/features/conversations/server/conversation-service";
import { runAutomationRules } from "@/features/automations/server/engine";
import type { Db } from "@/lib/db/client";
import {
  assertPublicWidgetAccess,
  requireAuthorizedVisitorSession,
} from "@/features/widget/server/widget-public";
import { validateEmbedOrigin } from "@/features/widget/server/widget-service";
import { getRequestOrigin, widgetPreflightResponse } from "@/features/widget/server/widget-utils";
import { getDb } from "@/lib/db/client";
import { contact, conversation, visitorSession } from "@/lib/db/schema";
import { checkRateLimits, getTrustedClientIp } from "@/lib/rate-limit/shared";
import { emitDomainEvent } from "@/lib/events/domain-events";
import { sendLeadCapturedEmails } from "@/lib/email/lifecycle";
import { logError } from "@/lib/logging/logger";
import { notifyWorkspaceMembers } from "@/lib/notifications/create-notification";
import { dispatchWorkspaceWebhooks } from "@/features/integrations/actions/webhooks";

const leadSchema = z.object({
  sessionId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  email: z.email().max(254).nullable().optional(),
  phone: z.string().trim().min(3).max(32).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  zipCode: z.string().trim().max(20).nullable().optional(),
  serviceType: z.string().trim().max(120).nullable().optional(),
  urgency: z.enum(["LOW", "NORMAL", "URGENT", "EMERGENCY"]).optional(),
  customFields: z.record(z.string().max(60), z.string().max(500)).optional().default({}),
  triggerType: z.string().trim().max(40).optional(),
  triggerValue: z.string().trim().max(120).nullable().optional(),
  messageCount: z.number().int().min(0).max(1000).optional(),
});

async function upsertContact(
  db: Db,
  input: {
    workspaceId: string;
    sessionId: string;
    existingContactId: string | null;
    data: z.infer<typeof leadSchema>;
  },
) {
  const { workspaceId, data } = input;
  const nowIso = new Date().toISOString();
  const email = data.email?.trim().toLowerCase() || null;
  const phone = data.phone?.trim() || null;

  let target = input.existingContactId
    ? await db.query.contact.findFirst({
        where: (fields, { eq: eqOp, and: andOp }) =>
          andOp(eqOp(fields.id, input.existingContactId!), eqOp(fields.workspaceId, workspaceId)),
      })
    : undefined;

  if (!target && email) {
    target = await db.query.contact.findFirst({
      where: (fields, { eq: eqOp, and: andOp }) =>
        andOp(eqOp(fields.workspaceId, workspaceId), eqOp(fields.email, email)),
    });
  }

  const customFields = JSON.stringify(data.customFields ?? {});
  const captureContext = JSON.stringify({
    triggerType: data.triggerType ?? "manual",
    triggerValue: data.triggerValue ?? null,
    messageCount: data.messageCount ?? 0,
  });

  if (target) {
    const [saved] = await db
      .update(contact)
      .set({
        name: data.name,
        email: email ?? target.email,
        phone: phone ?? target.phone,
        address: data.address?.trim() || target.address,
        zipCode: data.zipCode?.trim() || target.zipCode,
        serviceType: data.serviceType?.trim() || target.serviceType,
        urgency: data.urgency ?? target.urgency,
        customFields,
        source: target.source === "DEMO" ? "DEMO" : "WIDGET",
        capturedAt: target.capturedAt ?? nowIso,
        captureContext,
        updatedAt: nowIso,
        lastSeenAt: nowIso,
      })
      .where(and(eq(contact.id, target.id), eq(contact.workspaceId, workspaceId)))
      .returning();
    return saved ?? target;
  }

  const [saved] = await db
    .insert(contact)
    .values({
      id: randomUUID(),
      workspaceId,
      name: data.name,
      email,
      phone,
      address: data.address?.trim() || null,
      zipCode: data.zipCode?.trim() || null,
      serviceType: data.serviceType?.trim() || null,
      urgency: data.urgency ?? "NORMAL",
      leadStatus: "NEW",
      customFields,
      source: "WIDGET",
      capturedAt: nowIso,
      captureContext,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastSeenAt: nowIso,
    })
    .returning();
  return saved;
}

function findLastVisitorMessageId(messagesJson: string | null): string | null {
  try {
    const parsed = JSON.parse(messagesJson || "[]") as unknown;
    if (!Array.isArray(parsed)) return null;
    for (let index = parsed.length - 1; index >= 0; index -= 1) {
      const entry = parsed[index] as {
        id?: unknown;
        authorType?: unknown;
        visibility?: unknown;
      } | null;
      if (
        entry &&
        entry.authorType === "VISITOR" &&
        typeof entry.id === "string" &&
        (entry.visibility === "PUBLIC" || entry.visibility === undefined)
      ) {
        return entry.id;
      }
    }
  } catch {
    // Ignore malformed message JSON.
  }
  return null;
}

export const Route = createFileRoute("/api/widget/$publicKey/lead-capture")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => widgetPreflightResponse(request),
      POST: async ({ request, params }) => {
        const clientIp = getTrustedClientIp(request.headers);
        const rate = await checkRateLimits([
          { key: `widget-lead-capture:ip:${clientIp}`, limit: 15, windowMs: 60_000 },
          { key: `widget-lead-capture:key:${params.publicKey}`, limit: 60, windowMs: 60_000 },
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
          return Response.json({ error: "Invalid lead capture payload." }, { status: 400 });
        }
        const parsed = leadSchema.safeParse(raw);
        if (!parsed.success) {
          return Response.json({ error: "Invalid lead capture payload." }, { status: 400 });
        }
        const body = parsed.data;
        const db = getDb();
        const hostname = request.headers.get("x-widget-hostname") ?? null;
        const access = await assertPublicWidgetAccess(db, params.publicKey, request, { hostname });
        if ("error" in access) return access.error;
        const authorized = await requireAuthorizedVisitorSession(db, params.publicKey, request);
        if ("error" in authorized) return authorized.error;

        if (authorized.session.id !== body.sessionId) {
          return Response.json({ error: "Session not found." }, { status: 404 });
        }

        const savedContact = await upsertContact(db, {
          workspaceId: access.widget.workspaceId,
          sessionId: body.sessionId,
          existingContactId: authorized.session.contactId,
          data: body,
        });
        if (!savedContact) {
          return Response.json({ error: "Lead capture failed." }, { status: 500 });
        }

        const nowIso = new Date().toISOString();
        await db
          .update(visitorSession)
          .set({
            contactId: savedContact.id,
            name: body.name,
            email: body.email ?? null,
            phone: body.phone ?? null,
            leadCapturedAt: nowIso,
            updatedAt: nowIso,
          })
          .where(
            and(
              eq(visitorSession.id, authorized.session.id),
              eq(visitorSession.widgetId, access.widget.id),
            ),
          );

        // Fix the lead -> conversation link so the Inbox shows the real contact.
        await db
          .update(conversation)
          .set({ contactId: savedContact.id, updatedAt: nowIso })
          .where(
            and(
              eq(conversation.workspaceId, access.widget.workspaceId),
              eq(conversation.visitorSessionId, authorized.session.id),
            ),
          );

        await notifyWorkspaceMembers({
          db,
          workspaceId: access.widget.workspaceId,
          type: "lead.captured",
          title: "New lead captured",
          body: `${body.name}${body.phone ? ` · ${body.phone}` : ""}${body.zipCode ? ` · ${body.zipCode}` : ""}`,
        }).catch(() => {});
        void sendLeadCapturedEmails(db, access.widget.workspaceId, savedContact).catch(() => {});
        await emitDomainEvent({
          db,
          workspaceId: access.widget.workspaceId,
          type: "lead.captured",
          entityId: savedContact.id,
          payload: {
            name: body.name,
            phone: body.phone ?? null,
            email: body.email ?? null,
            urgency: savedContact.urgency,
          },
        }).catch(() => {});

        void dispatchWorkspaceWebhooks({
          db,
          workspaceId: access.widget.workspaceId,
          event: "lead.created",
          payload: {
            contactId: savedContact.id,
            name: body.name,
            email: body.email ?? null,
            phone: body.phone ?? null,
            address: body.address ?? null,
            zipCode: body.zipCode ?? null,
            urgency: savedContact.urgency,
            serviceType: body.serviceType ?? null,
            customFields: body.customFields ?? {},
          },
        }).catch(() => {});

        let responseContact = savedContact;
        try {
          const latestConversation = await db.query.conversation.findFirst({
            where: (fields, { eq, and }) =>
              and(
                eq(fields.workspaceId, access.widget.workspaceId),
                eq(fields.visitorSessionId, authorized.session.id),
              ),
            orderBy: (fields, { desc }) => [desc(fields.updatedAt), desc(fields.lastMessageAt)],
            columns: { id: true, messages: true },
          });
          if (latestConversation) {
            const workspaceRow = await db.query.workspace.findFirst({
              where: (fields, { eq }) => eq(fields.id, access.widget.workspaceId),
              columns: { timezone: true, tradeVertical: true },
            });
            const automation = await runAutomationRules({
              db,
              workspaceId: access.widget.workspaceId,
              event: "LEAD_CAPTURED",
              conversationId: latestConversation.id,
              contactId: savedContact.id,
              timezone: workspaceRow?.timezone,
              workspaceTrade: workspaceRow?.tradeVertical,
            });
            const replyText = automation.replyText?.trim();
            if (replyText) {
              const replyToMessageId =
                findLastVisitorMessageId(latestConversation.messages) ?? randomUUID();
              await recordAiMessage({
                db,
                workspaceId: access.widget.workspaceId,
                conversationId: latestConversation.id,
                text: replyText,
                replyToMessageId,
              });
            }
            const refreshedContact = await db.query.contact.findFirst({
              where: (fields, { eq, and }) =>
                and(
                  eq(fields.id, savedContact.id),
                  eq(fields.workspaceId, access.widget.workspaceId),
                ),
              columns: {
                id: true,
                name: true,
                email: true,
                phone: true,
                address: true,
                zipCode: true,
                urgency: true,
              },
            });
            if (refreshedContact) responseContact = { ...savedContact, ...refreshedContact };
          }
        } catch (error) {
          logError("widget.lead_capture.automation_failed", {
            workspaceId: access.widget.workspaceId,
            contactId: savedContact.id,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }

        const response = Response.json({
          ok: true,
          contact: {
            id: responseContact.id,
            name: responseContact.name,
            email: responseContact.email,
            phone: responseContact.phone,
            address: responseContact.address,
            zipCode: responseContact.zipCode,
            urgency: responseContact.urgency,
          },
        });
        const origin = getRequestOrigin(request);
        if (origin && validateEmbedOrigin(origin, access.allowedDomains)) {
          const headers = new Headers(response.headers);
          headers.set("Access-Control-Allow-Origin", origin);
          headers.set("Vary", "Origin");
          return new Response(response.body, { status: response.status, headers });
        }
        return response;
      },
    },
  },
});
