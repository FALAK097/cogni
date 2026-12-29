import { createFileRoute } from "@tanstack/react-router";

import { getAuth } from "@/lib/auth/server";
import { getDb } from "@/lib/db/client";
import { parseAttachmentPath, readObject, verifyStorageKeySignature } from "@/lib/storage/index";

const contentTypes: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
};

export const Route = createFileRoute("/api/files/$")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const parsedPath = parseAttachmentPath(url.pathname);
        if (!parsedPath) return new Response("Invalid path", { status: 400 });
        const storageKey = parsedPath.storageKey;
        if (
          !storageKey ||
          storageKey.includes("..") ||
          storageKey.startsWith("/") ||
          storageKey.includes("\\") ||
          storageKey.length > 400
        ) {
          return new Response("Invalid path", { status: 400 });
        }

        const signature = parsedPath.signature ?? url.searchParams.get("sig");
        const signedValid = signature ? verifyStorageKeySignature(storageKey, signature) : false;

        let sessionUserId: string | null = null;
        if (!signedValid) {
          try {
            const session = await getAuth().api.getSession({ headers: request.headers });
            sessionUserId = session?.user.id ?? null;
          } catch {
            sessionUserId = null;
          }
          if (!sessionUserId) {
            return new Response("Unauthorized", { status: signature ? 403 : 401 });
          }
        }

        const db = getDb();
        const record = await db.query.attachment.findFirst({
          where: (fields, { eq: eqOp }) => eqOp(fields.storageKey, storageKey),
        });
        if (!record) return new Response("Not found", { status: 404 });

        if (!signedValid && sessionUserId) {
          const membership = await db.query.workspaceMember.findFirst({
            where: (fields, { and, eq: eqOp }) =>
              and(eqOp(fields.workspaceId, record.workspaceId), eqOp(fields.userId, sessionUserId)),
            columns: { id: true },
          });
          if (!membership) return new Response("Forbidden", { status: 403 });
        }

        try {
          const bytes = await readObject(storageKey);
          const ext = record.filename.split(".").pop()?.toLowerCase() ?? "";
          const contentType =
            contentTypes[ext] ??
            (record.mimeType === "application/pdf" ? "application/pdf" : record.mimeType);
          const buffer = bytes as unknown as ArrayBufferView;
          const body = new Uint8Array(
            buffer.buffer.slice(
              buffer.byteOffset,
              buffer.byteOffset + buffer.byteLength,
            ) as ArrayBuffer,
          );
          return new Response(body as unknown as BodyInit, {
            status: 200,
            headers: {
              "Content-Type": contentType,
              "Content-Length": String(body.byteLength),
              "Content-Disposition": `inline; filename="${record.filename.replace(/["\\\r\n]/g, "_")}"`,
              "Cache-Control": "private, max-age=300",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } catch {
          return new Response("Not found", { status: 404 });
        }
      },
    },
  },
});
