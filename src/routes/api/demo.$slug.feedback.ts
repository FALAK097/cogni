import { createFileRoute } from "@tanstack/react-router";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import type { MessageJson } from "@/features/conversations/server/conversation-service";
import { getPublicDemoRecord } from "@/features/demo/server/demo-service";
import { getDb } from "@/lib/db/client";
import { conversation as conversationTable } from "@/lib/db/schema";
import { checkRateLimits, getTrustedClientIp } from "@/lib/rate-limit/shared";

const feedbackSchema = z.object({
  conversationId: z.string().uuid(),
  messageId: z.string().min(1).max(120),
  feedback: z.enum(["positive", "negative"]),
  reason: z.enum(["inaccurate", "incomplete", "wrong_tone", "outdated"]).optional(),
});

function parseMessages(raw: string): MessageJson[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as MessageJson[]) : [];
  } catch {
    return [];
  }
}

export const Route = createFileRoute("/api/demo/$slug/feedback")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const db = getDb();
        const demo = await getPublicDemoRecord(db, params.slug);
        if (!demo) {
          return Response.json({ error: "Demo not found." }, { status: 404 });
        }

        const clientIp = getTrustedClientIp(request.headers);
        const rate = await checkRateLimits([
          { key: `demo-feedback:ip:${clientIp}`, limit: 30, windowMs: 10 * 60 * 1_000 },
        ]);
        if (!rate.allowed) {
          return Response.json({ error: "Too many feedback requests." }, { status: 429 });
        }

        let payload: z.infer<typeof feedbackSchema>;
        try {
          payload = feedbackSchema.parse(await request.json());
        } catch {
          return Response.json({ error: "Invalid feedback payload." }, { status: 400 });
        }

        const [existing] = await db
          .select({ id: conversationTable.id, messages: conversationTable.messages })
          .from(conversationTable)
          .where(
            and(
              eq(conversationTable.id, payload.conversationId),
              eq(conversationTable.workspaceId, demo.workspace.id),
              eq(conversationTable.isDemo, true),
            ),
          )
          .limit(1);

        if (!existing) {
          return Response.json({ error: "Conversation not found." }, { status: 404 });
        }

        const messages = parseMessages(existing.messages);
        let found = false;
        const nowIso = new Date().toISOString();
        const updated = messages.map((msg) => {
          if (msg.id !== payload.messageId) return msg;
          found = true;
          return {
            ...msg,
            feedback: payload.feedback,
            feedbackReason: payload.feedback === "negative" ? (payload.reason ?? null) : null,
            feedbackAt: nowIso,
          };
        });

        if (!found) {
          return Response.json({ error: "Message not found." }, { status: 404 });
        }

        await db
          .update(conversationTable)
          .set({
            messages: JSON.stringify(updated),
            updatedAt: nowIso,
          })
          .where(
            and(
              eq(conversationTable.id, existing.id),
              eq(conversationTable.workspaceId, demo.workspace.id),
            ),
          );

        return Response.json({ ok: true });
      },
    },
  },
});
