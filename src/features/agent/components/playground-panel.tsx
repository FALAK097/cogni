import { useEffect, useRef, useState } from "react";
import { Streamdown } from "streamdown";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { RotateCcw, Send } from "@/components/icons";
import type { WidgetWidgetConfig } from "@/features/widget/domain";
import { cn } from "@/lib/utils";

type PreviewMessage = {
  id: string;
  role: "user" | "assistant";
  body: string;
};

type SessionPayload = {
  sessionId?: unknown;
  browserSessionId?: unknown;
  messages?: unknown;
};

const MAX_HISTORY_MESSAGES = 10;

function normalizeSessionMessages(raw: unknown): PreviewMessage[] {
  if (!Array.isArray(raw)) return [];
  const messages: PreviewMessage[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;

    let role: PreviewMessage["role"] | null = null;
    if (record.role === "user" || record.role === "visitor") {
      role = "user";
    } else if (record.role === "assistant" || record.role === "bot") {
      role = "assistant";
    } else if (record.authorType === "VISITOR") {
      role = "user";
    } else if (record.authorType === "AI" || record.authorType === "AGENT") {
      role = "assistant";
    }

    const content =
      typeof record.content === "string"
        ? record.content
        : typeof record.body === "string"
          ? record.body
          : typeof record.text === "string"
            ? record.text
            : "";

    if (!role || !content.trim()) continue;

    messages.push({
      id: typeof record.id === "string" ? record.id : crypto.randomUUID(),
      role,
      body: content,
    });
  }

  return messages;
}

export function PlaygroundPanel({
  publicKey,
  widget,
  workspace,
  hasUnpublishedChanges,
}: {
  publicKey: string;
  widget: WidgetWidgetConfig;
  workspace: { name: string; slug: string; logo: string | null };
  hasUnpublishedChanges: boolean;
}) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<PreviewMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStarting, setIsStarting] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionRequestRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, isStreaming]);

  async function startSession(sessionIdParam: string | null) {
    const requestId = sessionRequestRef.current + 1;
    sessionRequestRef.current = requestId;
    setIsStarting(true);
    setError(null);

    try {
      const response = await fetch(`/api/widget/${encodeURIComponent(publicKey)}/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preview: true, sessionId: sessionIdParam }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(
          payload?.error ||
            (response.status === 404
              ? "Playground unavailable."
              : "Could not start preview session."),
        );
      }

      const payload = (await response.json().catch(() => null)) as SessionPayload | null;
      const nextSessionId =
        payload && typeof payload.browserSessionId === "string" && payload.browserSessionId
          ? payload.browserSessionId
          : payload && typeof payload.sessionId === "string" && payload.sessionId
            ? payload.sessionId
            : null;

      if (!nextSessionId) {
        throw new Error("Could not start preview session.");
      }
      if (sessionRequestRef.current !== requestId) return;

      setSessionId(nextSessionId);
      setMessages(normalizeSessionMessages(payload?.messages));
    } catch (caught) {
      if (sessionRequestRef.current !== requestId) return;
      setSessionId(null);
      setError(caught instanceof Error ? caught.message : "Playground unavailable.");
    } finally {
      if (sessionRequestRef.current === requestId) {
        setIsStarting(false);
      }
    }
  }

  useEffect(() => {
    setMessages([]);
    setInput("");
    setIsStreaming(false);
    void startSession(null);
    return () => {
      sessionRequestRef.current += 1;
    };
    // Restart only when the widget identity changes (workspace switch).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicKey]);

  async function sendMessage(rawText: string) {
    if (!sessionId || isStreaming || isStarting) return;
    const text = rawText.trim();
    if (!text) return;

    const history = messages.slice(-MAX_HISTORY_MESSAGES).map((message) => ({
      role: message.role,
      content: message.body,
    }));

    const userMessage: PreviewMessage = {
      id: crypto.randomUUID(),
      role: "user",
      body: text,
    };
    const assistantId = crypto.randomUUID();

    setMessages((prev) => [...prev, userMessage, { id: assistantId, role: "assistant", body: "" }]);
    setInput("");
    setError(null);
    setIsStreaming(true);

    try {
      const response = await fetch(`/api/widget/${encodeURIComponent(publicKey)}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preview: true,
          sessionId,
          interactionId: crypto.randomUUID(),
          message: text,
          history,
        }),
      });

      if (!response.ok || !response.body) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(
          payload?.error ||
            (response.status === 404 ? "Playground unavailable." : "Could not reach agent."),
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          const lines = part.split("\n");
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;

            let parsed: unknown;
            try {
              parsed = JSON.parse(jsonStr);
            } catch {
              continue;
            }
            if (!parsed || typeof parsed !== "object") continue;
            const event = parsed as Record<string, unknown>;

            if (event.type === "delta" && typeof event.text === "string" && event.text) {
              const delta = event.text;
              setMessages((prev) =>
                prev.map((message) =>
                  message.id === assistantId ? { ...message, body: message.body + delta } : message,
                ),
              );
            } else if (event.type === "error") {
              throw new Error(
                typeof event.message === "string" && event.message
                  ? event.message
                  : "Could not generate a response.",
              );
            }
          }
        }
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Could not reach agent.";
      setError(message);
      setMessages((prev) => prev.filter((entry) => !(entry.id === assistantId && !entry.body)));
    } finally {
      setIsStreaming(false);
    }
  }

  function handleRestart() {
    if (isStreaming || isStarting) return;
    setInput("");
    setMessages([]);
    void startSession(crypto.randomUUID());
  }

  const starterPrompts = (
    widget.starterPrompts.length > 0 ? widget.starterPrompts : widget.suggestions
  ).slice(0, 4);

  const composerDisabled = isStarting || isStreaming || !sessionId;

  return (
    <section
      aria-labelledby="agent-playground-heading"
      className="flex flex-col gap-3 rounded-2xl bg-surface-subtle p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <h2
            id="agent-playground-heading"
            className="font-display text-sm font-semibold text-foreground"
          >
            Playground
          </h2>
          <span className="truncate text-xs text-muted-foreground">{widget.displayName}</span>
        </div>
        {hasUnpublishedChanges && (
          <span className="shrink-0 rounded-md bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            Using saved draft
          </span>
        )}
      </div>

      <div
        ref={scrollRef}
        className="chat-scrollbar flex max-h-80 min-h-48 flex-col gap-3 overflow-y-auto pr-1"
      >
        {messages.length === 0 ? (
          <>
            <div className="flex items-start gap-2.5">
              <ClientAvatar
                seed={workspace.slug}
                imageUrl={workspace.logo}
                alt={workspace.name}
                size={24}
                variant="bauhaus"
                className="mt-0.5"
              />
              <p className="min-w-0 flex-1 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                {widget.welcomeMessage}
              </p>
            </div>

            {isStarting ? (
              <ThinkingDots className="pl-8" />
            ) : (
              starterPrompts.length > 0 && (
                <div className="grid gap-1.5 pl-8">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={composerDisabled}
                      onClick={() => void sendMessage(prompt)}
                      className="min-h-11 rounded-xl bg-background px-3 py-2 text-left text-xs font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 sm:min-h-9"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )
            )}
          </>
        ) : (
          messages.map((message, index) => {
            const activeStream =
              isStreaming && index === messages.length - 1 && message.role === "assistant";

            if (message.role === "user") {
              return (
                <div key={message.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-md bg-muted px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground">
                    {message.body}
                  </div>
                </div>
              );
            }

            return (
              <div key={message.id} className="flex items-start gap-2.5">
                <ClientAvatar
                  seed={workspace.slug}
                  imageUrl={workspace.logo}
                  alt={workspace.name}
                  size={24}
                  variant="bauhaus"
                  className="mt-0.5"
                />
                <div className="min-w-0 flex-1 text-sm leading-relaxed text-foreground">
                  {message.body ? (
                    <Streamdown
                      mode={activeStream ? "streaming" : "static"}
                      isAnimating={activeStream}
                    >
                      {message.body}
                    </Streamdown>
                  ) : (
                    <ThinkingDots />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl bg-background px-3 py-2 text-xs text-destructive"
        >
          <span className="min-w-0">{error}</span>
          {!sessionId && !isStarting && (
            <button
              type="button"
              onClick={() => void startSession(null)}
              className="min-h-9 shrink-0 rounded-lg px-2 font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97]"
            >
              Retry
            </button>
          )}
        </div>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void sendMessage(input);
        }}
        className="flex items-end gap-2 rounded-xl bg-background p-1.5"
      >
        <textarea
          rows={1}
          value={input}
          disabled={composerDisabled}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void sendMessage(input);
            }
          }}
          placeholder={widget.inputPlaceholder}
          aria-label="Message"
          className="max-h-28 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none disabled:opacity-50 sm:text-sm"
        />
        <button
          type="submit"
          aria-label="Send message"
          disabled={composerDisabled || !input.trim()}
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-[opacity,transform] duration-150 ease-out hover:opacity-90 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
        >
          <Send className="size-4" />
        </button>
      </form>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={isStreaming || isStarting}
          onClick={handleRestart}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-xs font-medium text-muted-foreground transition-[color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 sm:min-h-9"
        >
          <RotateCcw className={cn("size-3.5", isStarting && "animate-spin")} />
          Restart
        </button>
      </div>
    </section>
  );
}

function ThinkingDots({ className }: { className?: string }) {
  return (
    <span aria-label="Thinking" className={cn("inline-flex items-center gap-1", className)}>
      <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground" />
      <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground [animation-delay:120ms]" />
      <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground [animation-delay:240ms]" />
    </span>
  );
}
