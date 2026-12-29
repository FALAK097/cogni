import { randomUUID } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";

import { appendConversationMessage } from "@/features/conversations/server/conversation-service";
import { isOversizedUploadRequest } from "@/features/widget/upload-limits";
import {
  assertPublicWidgetAccess,
  requireAuthorizedVisitorSession,
} from "@/features/widget/server/widget-public";
import { validateEmbedOrigin } from "@/features/widget/server/widget-service";
import { getRequestOrigin, widgetPreflightResponse } from "@/features/widget/server/widget-utils";
import { getDb } from "@/lib/db/client";
import { attachment } from "@/lib/db/schema";
import { checkRateLimits, getTrustedClientIp } from "@/lib/rate-limit/shared";
import { saveObject, signedAttachmentPath } from "@/lib/storage/index";

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
]);

function sniffMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return "image/gif";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return "application/pdf";
  }
  return null;
}

function safeFilename(name: string) {
  const cleaned = name
    .replace(/[^\w.\-() ]+/g, "_")
    .trim()
    .slice(0, 120);
  return cleaned || "upload";
}

export const Route = createFileRoute("/api/widget/$publicKey/upload")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => widgetPreflightResponse(request),
      POST: async ({ request, params }) => {
        const clientIp = getTrustedClientIp(request.headers);
        const rate = await checkRateLimits([
          { key: `widget-upload:ip:${clientIp}`, limit: 30, windowMs: 60_000 },
          { key: `widget-upload:key:${params.publicKey}`, limit: 120, windowMs: 60_000 },
        ]);
        if (!rate.allowed) {
          if (rate.unavailable) {
            return Response.json(
              { error: "Rate limiting is temporarily unavailable." },
              { status: 503, headers: { "Retry-After": "5" } },
            );
          }
          return Response.json(
            { error: "Too many uploads. Wait a moment before trying again." },
            {
              status: 429,
              headers: { "Retry-After": String(Math.max(1, Math.ceil(rate.retryAfterMs / 1_000))) },
            },
          );
        }

        if (isOversizedUploadRequest(request.headers.get("content-length"))) {
          return Response.json({ error: "This upload exceeds the allowed size." }, { status: 413 });
        }

        const db = getDb();
        const hostname = request.headers.get("x-widget-hostname") ?? null;
        const access = await assertPublicWidgetAccess(db, params.publicKey, request, { hostname });
        if ("error" in access) return access.error;
        const authorized = await requireAuthorizedVisitorSession(db, params.publicKey, request);
        if ("error" in authorized) return authorized.error;

        let form: FormData;
        try {
          form = await request.formData();
        } catch {
          return Response.json({ error: "Invalid upload request." }, { status: 400 });
        }
        const file = form.get("file");
        const sessionId = form.get("sessionId");
        if (!(file instanceof File) || typeof sessionId !== "string") {
          return Response.json({ error: "Invalid upload request." }, { status: 400 });
        }
        if (sessionId !== authorized.session.id) {
          return Response.json({ error: "Session not found." }, { status: 404 });
        }
        if (!allowedMimeTypes.has(file.type)) {
          return Response.json({ error: "This file type is not supported." }, { status: 400 });
        }

        const bytes = new Uint8Array(await file.arrayBuffer());
        const sniffed = sniffMime(bytes);
        if (!sniffed || sniffed !== file.type) {
          return Response.json(
            { error: "File contents do not match the file type." },
            { status: 400 },
          );
        }

        const activeConversation = await db.query.conversation.findFirst({
          where: (fields, { eq: eqOp, and: andOp, ne: neOp }) =>
            andOp(
              eqOp(fields.visitorSessionId, authorized.session.id),
              eqOp(fields.workspaceId, access.widget.workspaceId),
              eqOp(fields.widgetId, access.widget.id),
              neOp(fields.status, "CLOSED"),
            ),
          orderBy: (fields, { desc }) => [desc(fields.updatedAt)],
          columns: { id: true },
        });
        if (!activeConversation) {
          return Response.json(
            { error: "Start a conversation before uploading files." },
            { status: 404 },
          );
        }

        try {
          const saved = await saveObject({
            workspaceId: access.widget.workspaceId,
            filename: safeFilename(file.name),
            mimeType: sniffed,
            bytes: Buffer.from(bytes),
          });

          const attachmentId = randomUUID();
          await db.insert(attachment).values({
            id: attachmentId,
            filename: saved.filename,
            mimeType: saved.mimeType,
            size: saved.size,
            storageKey: saved.storageKey,
            workspaceId: access.widget.workspaceId,
            conversationId: activeConversation.id,
          });

          const url = signedAttachmentPath(saved.storageKey);
          await appendConversationMessage({
            db,
            workspaceId: access.widget.workspaceId,
            conversationId: activeConversation.id,
            message: {
              id: randomUUID(),
              body: `Attached ${saved.filename}`,
              authorType: "VISITOR",
              visibility: "PUBLIC",
              createdAt: new Date().toISOString(),
              metadata: {
                type: "documents",
                documents: [{ fileName: saved.filename, fileUrl: url }],
              },
            },
          });

          const response = Response.json({
            attachment: {
              id: attachmentId,
              filename: saved.filename,
              mimeType: saved.mimeType,
              size: saved.size,
              url,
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
        } catch (error) {
          return Response.json(
            { error: error instanceof Error ? error.message : "Upload failed." },
            { status: 400 },
          );
        }
      },
    },
  },
});
