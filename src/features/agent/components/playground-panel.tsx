import { useEffect, useRef, useState } from "react";
import { Streamdown } from "streamdown";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { RotateCcw, Send } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AgentFormState } from "@/features/agent/form-types";
import { normalizeLogoUrl } from "@/features/widget/domain";
import { cn } from "@/lib/utils";

type PreviewMessage = {
  id: string;
  role: "user" | "assistant";
  body: string;
  sources?: string[];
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
  publishedVersion,
  className,
}: {
  publicKey: string;
  widget: AgentFormState;
  workspace: { name: string; slug: string; logo: string | null };
  hasUnpublishedChanges: boolean;
  publishedVersion: number | null;
  className?: string;
}) {
  const [styled, setStyled] = useState(true);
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
          draft: {
            displayName: widget.displayName,
            instructions: widget.instructions,
            emergencyPhone: widget.emergencyPhone,
          },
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

      let completed = false;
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
            } else if (event.type === "done") {
              completed = true;
              const sources: string[] = [];
              if (Array.isArray(event.citations)) {
                for (const entry of event.citations) {
                  if (
                    entry &&
                    typeof entry === "object" &&
                    "title" in entry &&
                    typeof entry.title === "string" &&
                    entry.title.trim()
                  )
                    sources.push(entry.title);
                }
              }
              setMessages((previous) =>
                previous.map((message) =>
                  message.id === assistantId ? { ...message, sources } : message,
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
      if (!completed) throw new Error("The response was interrupted. Send your question again.");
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

  const starterPrompts = [
    ...new Set(widget.starterPrompts.map((prompt) => prompt.trim()).filter(Boolean)),
  ].slice(0, 6);
  const botStyle = styled
    ? { backgroundColor: widget.botBubbleColor, color: widget.botBubbleTextColor }
    : undefined;
  const avatar = styled
    ? widget.avatarStyle === "LOGO"
      ? normalizeLogoUrl(widget.logoUrl)
      : null
    : workspace.logo;
  const composerDisabled = isStarting || isStreaming || !sessionId;
  const isDraft = hasUnpublishedChanges || !publishedVersion;
  const previewStatus = isDraft ? "Draft" : `Published v${publishedVersion}`;

  return (
    <section
      aria-labelledby="agent-playground-heading"
      className={cn("flex min-h-0 flex-col", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="agent-playground-heading"
            className="font-display text-sm font-semibold text-foreground"
          >
            Live preview
          </h2>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{widget.displayName}</p>
        </div>
        <span
          className={cn(
            "inline-flex min-h-6 shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium",
            isDraft ? "bg-muted text-muted-foreground" : "bg-accent text-foreground",
          )}
        >
          {previewStatus}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <fieldset
          className="inline-flex w-fit gap-0.5 rounded-full bg-muted p-1"
          aria-label="Preview mode"
        >
          {[true, false].map((mode) => (
            <Button
              key={String(mode)}
              type="button"
              variant="ghost"
              aria-pressed={styled === mode}
              onClick={() => setStyled(mode)}
              className={cn(
                "min-h-11 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-8",
                styled === mode
                  ? "bg-background text-foreground hover:bg-background"
                  : "text-muted-foreground hover:bg-transparent hover:text-foreground",
              )}
            >
              {mode ? "Widget" : "Chat"}
            </Button>
          ))}
        </fieldset>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isStreaming || isStarting}
          onClick={handleRestart}
          className="min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:min-h-9"
        >
          <RotateCcw
            className={cn("size-3.5", isStarting && "animate-spin motion-reduce:animate-none")}
          />
          Restart
        </Button>
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2 rounded-2xl bg-muted p-2">
        <div
          style={
            styled
              ? { backgroundColor: widget.backgroundColor, color: widget.textColor }
              : undefined
          }
          ref={scrollRef}
          role="log"
          aria-label="Preview conversation"
          aria-busy={isStreaming || isStarting}
          className="chat-scrollbar flex min-h-[240px] flex-1 flex-col gap-3 overflow-y-auto rounded-xl bg-muted p-3"
        >
          {messages.length === 0 ? (
            <>
              <div className="flex items-start gap-2.5">
                <ClientAvatar
                  seed={workspace.slug}
                  imageUrl={avatar}
                  alt={workspace.name}
                  size={26}
                  variant="bauhaus"
                  className="mt-0.5"
                />
                <p
                  style={botStyle}
                  className="min-w-0 flex-1 rounded-xl px-3 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground"
                >
                  {widget.welcomeMessage}
                </p>
              </div>

              {isStarting ? (
                <ThinkingDots className="pl-9" />
              ) : (
                starterPrompts.length > 0 && (
                  <div className="grid gap-1.5 pl-9">
                    {starterPrompts.map((prompt) => (
                      <Button
                        key={prompt}
                        type="button"
                        variant="ghost"
                        disabled={composerDisabled}
                        onClick={() => void sendMessage(prompt)}
                        className={cn(
                          "h-auto min-h-11 justify-start rounded-xl px-3 py-2 text-left text-xs font-medium whitespace-normal text-foreground hover:text-foreground sm:min-h-9",
                          styled ? "bg-muted hover:bg-accent" : "bg-background hover:bg-accent",
                        )}
                      >
                        {prompt}
                      </Button>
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
                    <div
                      style={
                        styled
                          ? {
                              backgroundColor: widget.userBubbleColor,
                              color: widget.userBubbleTextColor,
                            }
                          : undefined
                      }
                      className={cn(
                        "max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground",
                        styled ? "bg-muted" : "bg-background",
                      )}
                    >
                      {message.body}
                    </div>
                  </div>
                );
              }

              return (
                <div key={message.id} className="flex items-start gap-2.5">
                  <ClientAvatar
                    seed={workspace.slug}
                    imageUrl={avatar}
                    alt={workspace.name}
                    size={26}
                    variant="bauhaus"
                    className="mt-0.5"
                  />
                  <div
                    style={botStyle}
                    className="min-w-0 flex-1 rounded-xl px-3 py-2.5 text-sm leading-relaxed text-foreground"
                  >
                    {message.body ? (
                      <>
                        <Streamdown
                          mode={activeStream ? "streaming" : "static"}
                          isAnimating={activeStream}
                        >
                          {message.body}
                        </Streamdown>
                        {!!message.sources?.length && (
                          <details className="mt-2 text-xs">
                            <summary className="min-h-8 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                              Sources ({message.sources.length})
                            </summary>
                            <ul>
                              {[...new Set(message.sources)].map((source) => (
                                <li key={source}>{source}</li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </>
                    ) : activeStream ? (
                      <ThinkingDots />
                    ) : (
                      <span className="text-muted-foreground">No response.</span>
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
            className="flex items-center justify-between gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-[#b23a33]"
          >
            <span className="min-w-0 break-words">{error}</span>
            {!sessionId && !isStarting && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void startSession(null)}
                className="min-h-11 shrink-0 rounded-lg px-2 font-medium text-foreground hover:bg-destructive/15 sm:min-h-8"
              >
                Retry
              </Button>
            )}
          </div>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-end gap-2 rounded-xl bg-background p-1.5 transition-[box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-ring/50 motion-reduce:transition-none"
        >
          <Textarea
            rows={1}
            value={input}
            disabled={composerDisabled}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void sendMessage(input);
              }
            }}
            placeholder={widget.inputPlaceholder}
            aria-label="Message"
            className="max-h-28 min-h-11 w-auto flex-1 resize-none rounded-xl border-0 bg-transparent px-3 py-2.5 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0 disabled:opacity-50 sm:text-sm md:text-sm"
          />
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="submit"
                  size="icon"
                  style={styled ? { backgroundColor: widget.primaryColor } : undefined}
                  aria-label="Send message"
                  disabled={composerDisabled || !input.trim()}
                  className="size-11 min-h-11 min-w-11 shrink-0 rounded-xl"
                >
                  <Send className="size-4" />
                </Button>
              }
            />
            <TooltipContent side="top">Send message</TooltipContent>
          </Tooltip>
        </form>
      </div>
    </section>
  );
}

function ThinkingDots({ className }: { className?: string }) {
  return (
    <output aria-label="Thinking" className={cn("inline-flex items-center gap-1", className)}>
      <span
        aria-hidden="true"
        className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none"
      />
      <span
        aria-hidden="true"
        className="size-1.5 animate-pulse rounded-full bg-current [animation-delay:120ms] motion-reduce:animate-none"
      />
      <span
        aria-hidden="true"
        className="size-1.5 animate-pulse rounded-full bg-current [animation-delay:240ms] motion-reduce:animate-none"
      />
    </output>
  );
}
