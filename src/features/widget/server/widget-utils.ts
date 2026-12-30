import type { TextStreamPart, ToolSet } from "ai";

import type { MessageJson } from "@/features/conversations/server/conversation-service";
import { resignAttachmentFileUrl } from "@/lib/storage/index";

export type WidgetHistoryMessage = {
  id: string;
  role: "user" | "assistant";
  origin?: "VISITOR" | "AI" | "TEAM";
  authorType?: "TEAM";
  authorName?: string;
  content: string;
  metadata?: Record<string, unknown>;
  citations?: MessageJson["citations"];
  feedback?: MessageJson["feedback"];
  feedbackReason?: MessageJson["feedbackReason"];
  createdAt?: string;
};

function resignAttachmentMetadata(metadata: Record<string, unknown> | undefined) {
  if (!metadata || !Array.isArray(metadata.documents)) return metadata;
  let changed = false;
  const documents = metadata.documents.map((entry) => {
    if (!entry || typeof entry !== "object") return entry;
    const document = entry as Record<string, unknown>;
    if (typeof document.fileUrl !== "string" || !document.fileUrl.startsWith("/api/files/")) {
      return entry;
    }
    const fileUrl = resignAttachmentFileUrl(document.fileUrl);
    if (fileUrl === document.fileUrl) return entry;
    changed = true;
    return { ...document, fileUrl };
  });
  if (!changed) return metadata;
  return { ...metadata, documents };
}

export function toWidgetHistoryMessages(messages: MessageJson[]): WidgetHistoryMessage[] {
  return messages
    .filter((message) => message.visibility === "PUBLIC" || !message.visibility)
    .map((message) => {
      const metadata = resignAttachmentMetadata(message.metadata);
      return {
        id: message.id,
        role: message.authorType === "VISITOR" ? "user" : "assistant",
        origin: message.authorType,
        ...(message.authorType === "TEAM"
          ? {
              authorType: "TEAM" as const,
              ...(message.authorName ? { authorName: message.authorName } : {}),
            }
          : {}),
        content: message.body,
        createdAt: message.createdAt,
        ...(message.citations ? { citations: message.citations } : {}),
        ...(message.feedback ? { feedback: message.feedback } : {}),
        ...(message.feedbackReason ? { feedbackReason: message.feedbackReason } : {}),
        ...(metadata ? { metadata } : {}),
      };
    });
}

/** The SDK's textStream drops error/abort events; retain them until completion. */
export function createWidgetCompletion() {
  const completion = Promise.withResolvers<Error | null>();
  return {
    succeed: () => completion.resolve(null),
    fail: (error: unknown) =>
      completion.resolve(error instanceof Error ? error : new Error(String(error))),
    waitForCompletion: async () => {
      const error = await completion.promise;
      if (error) throw error;
    },
  };
}

/** Preserve model failures that the SDK omits from its text-only stream. */
export async function* readWidgetModelText<TOOLS extends ToolSet>(
  events: AsyncIterable<TextStreamPart<TOOLS>>,
): AsyncGenerator<string> {
  let completed = false;
  for await (const event of events) {
    if (event.type === "error") throw event.error;
    if (event.type === "abort") throw new Error("The assistant response was interrupted.");
    if (event.type === "text-delta") yield event.text;
    if (event.type === "finish") {
      if (event.finishReason === "error") throw new Error("The assistant response failed.");
      completed = true;
    }
  }
  if (!completed) throw new Error("The assistant stream ended before completion.");
}

export function widgetPreflightResponse(request: Request) {
  const origin = request.headers.get("origin");
  const response = new Response(null, { status: 204 });

  if (!origin) return response;

  response.headers.set("Access-Control-Allow-Origin", origin);
  response.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  response.headers.set(
    "Access-Control-Expose-Headers",
    "X-Widget-Session-Id, X-Widget-Session-Token, X-Widget-Preview-Evidence",
  );
  response.headers.set("Access-Control-Max-Age", "86400");
  response.headers.set("Vary", "Origin");

  return response;
}

export function getRequestOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) return origin;

  const referer = request.headers.get("referer");
  if (!referer) return null;

  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}
