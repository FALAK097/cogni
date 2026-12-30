import { z } from "zod";

const inboxCursorSchema = z.object({
  lastMessageAt: z.string().datetime({ offset: true }),
  id: z.string().min(1).max(128),
});

export type InboxCursor = z.infer<typeof inboxCursorSchema>;

export const conversationLabelSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u);

export function encodeInboxCursor(cursor: InboxCursor) {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

export function decodeInboxCursor(value: string | null): InboxCursor | null {
  if (!value || value.length > 512) return null;

  try {
    const decoded = Buffer.from(value, "base64url").toString("utf8");
    const parsed = inboxCursorSchema.safeParse(JSON.parse(decoded) as unknown);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
