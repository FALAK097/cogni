import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Streamdown } from "streamdown";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import { ExternalLink, RotateCcw, Send, ThumbsDown, ThumbsUp } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Textarea } from "@/components/ui/textarea";
import { getPublicDemoConfig } from "@/features/demo/server-fn";
import {
  OpenUiCard,
  areaProgram,
  emergencyProgram,
  leadProgram,
  triageProgram,
  type OpenUiCardState,
} from "@/features/widget-chat/openui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/demo/$slug")({
  loader: async ({ params }) => getPublicDemoConfig({ data: { slug: params.slug } }),
  component: DemoPreviewPage,
});

type CitationItem = {
  documentId: string;
  title: string;
  excerpt: string;
  sourceUrl: string | null;
};

type FeedbackReason = "inaccurate" | "incomplete" | "wrong_tone" | "outdated";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  body: string;
  citations?: CitationItem[];
  feedback?: "positive" | "negative" | null;
  feedbackReason?: FeedbackReason | null;
  showReasons?: boolean;
};

const NEGATIVE_REASONS: { id: FeedbackReason; label: string }[] = [
  { id: "inaccurate", label: "Inaccurate" },
  { id: "incomplete", label: "Incomplete" },
  { id: "wrong_tone", label: "Wrong tone" },
  { id: "outdated", label: "Outdated" },
];

function safeExternalUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function readableInk(hex: string): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return "#ffffff";
  const value = Number.parseInt(match[1]!, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#121a36" : "#ffffff";
}

function DemoPreviewPage() {
  const demo = Route.useLoaderData();
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [activeCard, setActiveCard] = useState<OpenUiCardState | null>(null);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollEndRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "end",
    });
  }, [messages, isStreaming]);

  if (!demo) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-paper px-5 text-center text-foreground">
        <CogniMascot size={56} mood="idle" />
        <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-foreground">
          This demo isn&apos;t available
        </h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
          The link may have expired, or the business paused its public demo.
        </p>
        <Link
          to="/"
          className={cn(buttonVariants({ size: "lg", className: "mt-6 rounded-xl px-5" }))}
        >
          Back to Cogni
        </Link>
      </div>
    );
  }

  const accent = demo.widget.primaryColor;
  const accentInk = readableInk(accent);

  async function sendMessage(rawText: string) {
    if (!demo) return;
    const text = rawText.trim();
    if (!text || isStreaming) return;

    const historyPayload = messages.slice(-10).map((m) => ({
      role: m.role,
      content: m.body,
    }));

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      body: text,
    };
    const tempAssistantId = crypto.randomUUID();
    const placeholderAssistant: ChatMessage = {
      id: tempAssistantId,
      role: "assistant",
      body: "",
      citations: [],
    };

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    if (demo.widget.openUiEnabled) {
      if (
        /\b(gas leak|smell gas|smoke|fire|sparking|burst pipe|flooding|active leak|no heat|no ac)\b/i.test(
          text,
        )
      ) {
        setActiveCard({
          kind: "emergency",
          program: emergencyProgram(
            "If you smell gas, see sparks, or have active flooding, move to a safe place first. Call now or alert the on-call team.",
            demo.widget.emergencyPhone,
          ),
        });
      } else if (/\b(quote|estimate|inspection|book|schedule|callback|pricing)\b/i.test(text)) {
        setActiveCard({ kind: "lead", program: leadProgram() });
      }
    }
    setInput("");
    setIsStreaming(true);
    let activeAssistantId: string = tempAssistantId;

    try {
      const response = await fetch(`/api/demo/${demo.workspace.demoSlug}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          conversationId: conversationId ?? undefined,
          history: historyPayload,
        }),
      });

      if (!response.ok || !response.body) {
        const errPayload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errPayload?.error || "Could not reach assistant.");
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

        for (const chunk of parts) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          let evt: {
            type: "meta" | "delta" | "done" | "error";
            conversationId?: string;
            messageId?: string;
            citations?: CitationItem[];
            text?: string;
            message?: string;
          };
          try {
            evt = JSON.parse(jsonStr);
          } catch {
            continue;
          }

          if (evt.type === "meta") {
            if (evt.conversationId) setConversationId(evt.conversationId);
            const nextId = evt.messageId ?? activeAssistantId;
            const prevId = activeAssistantId;
            activeAssistantId = nextId;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === prevId ? { ...m, id: nextId, citations: evt.citations ?? [] } : m,
              ),
            );
          } else if (evt.type === "delta" && evt.text) {
            const deltaText = evt.text;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === activeAssistantId ? { ...m, body: m.body + deltaText } : m,
              ),
            );
          } else if (evt.type === "error") {
            throw new Error(evt.message || "Streaming error.");
          }
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      toast.error(message);
      const failedId = activeAssistantId;
      setMessages((prev) =>
        prev.map((m) =>
          (m.id === failedId || m.id === tempAssistantId) && !m.body
            ? { ...m, body: "I couldn't respond right now. Please try again." }
            : m,
        ),
      );
    } finally {
      setIsStreaming(false);
    }
  }

  async function submitFeedback(
    messageId: string,
    feedback: "positive" | "negative",
    reason?: FeedbackReason,
  ) {
    if (!demo || !conversationId) return;

    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? {
              ...m,
              feedback,
              feedbackReason: feedback === "negative" ? (reason ?? m.feedbackReason ?? null) : null,
              showReasons: feedback === "negative" && !reason,
            }
          : m,
      ),
    );

    try {
      const response = await fetch(`/api/demo/${demo.workspace.demoSlug}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          messageId,
          feedback,
          reason,
        }),
      });
      if (!response.ok) throw new Error("Feedback request failed.");
    } catch {
      toast.error("Could not save feedback.");
    }
  }

  function handleReset() {
    if (isStreaming) return;
    setMessages([]);
    setConversationId(null);
    setInput("");
    setActiveCard(null);
  }

  function handleCardAction(event: {
    type: string;
    humanFriendlyMessage?: string;
    params?: Record<string, unknown>;
  }) {
    if (event.type === "cogni:open_intake") {
      setActiveCard(null);
      void sendMessage("I'd like to share my details for a quote or callback.");
      return;
    }
    if (event.humanFriendlyMessage?.trim()) {
      setActiveCard(null);
      void sendMessage(event.humanFriendlyMessage);
    }
  }

  return (
    <div
      className="min-h-dvh bg-paper"
      style={
        {
          "--widget-primary": accent,
          "--widget-primary-ink": accentInk,
        } as CSSProperties
      }
    >
      <div className="mx-auto flex min-h-dvh max-w-2xl flex-col bg-background">
        {/* Flat Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 bg-background px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <ClientAvatar
              seed={demo.workspace.avatarSeed}
              imageUrl={demo.workspace.logo}
              alt=""
              size={36}
              variant="bauhaus"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-display text-sm font-semibold text-foreground sm:text-base">
                  {demo.workspace.name}
                </h1>
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: accent }}
                  aria-hidden="true"
                />
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {demo.widget.displayName}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {messages.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="New conversation"
                disabled={isStreaming}
                onClick={handleReset}
                className="size-11 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <RotateCcw className="size-4" />
              </Button>
            )}
            <Link
              to="/"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <CogniMascot size={18} mood="idle" trackCursor={false} />
              Cogni
            </Link>
          </div>
        </header>

        {/* Conversation Area */}
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {messages.length === 0 ? (
            <div className="flex min-h-[55dvh] flex-col items-center justify-center text-center">
              <ClientAvatar
                seed={demo.workspace.avatarSeed}
                imageUrl={demo.workspace.logo}
                alt=""
                size={56}
                variant="bauhaus"
              />
              <p className="mt-4 max-w-md text-base font-medium text-foreground sm:text-lg">
                {demo.widget.welcomeMessage}
              </p>

              {demo.widget.openUiEnabled && demo.widget.starterPrompts.length > 0 ? (
                <div className="mt-7 w-full max-w-md space-y-2.5 text-left">
                  <OpenUiCard
                    card={{
                      kind: "triage",
                      program: triageProgram(demo.widget.starterPrompts),
                    }}
                    onAction={handleCardAction}
                  />
                  <OpenUiCard
                    card={{ kind: "area", program: areaProgram() }}
                    onAction={handleCardAction}
                  />
                </div>
              ) : (
                <div className="mt-7 grid w-full max-w-lg gap-2 sm:grid-cols-2">
                  {demo.widget.starterPrompts.map((prompt) => (
                    <Button
                      key={prompt}
                      type="button"
                      variant="ghost"
                      onClick={() => void sendMessage(prompt)}
                      className="h-auto min-h-11 justify-start whitespace-normal rounded-xl bg-surface-subtle px-4 py-3 text-left text-sm leading-snug font-medium text-foreground hover:bg-muted active:scale-[0.98]"
                    >
                      {prompt}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5" role="log" aria-label="Conversation">
              {messages.map((message, index) => {
                const isLast = index === messages.length - 1;
                const activeStream = isStreaming && isLast && message.role === "assistant";

                if (message.role === "user") {
                  return (
                    <div key={message.id} className="flex justify-end">
                      <div
                        className="max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm leading-relaxed sm:max-w-[78%]"
                        style={{ backgroundColor: accent, color: accentInk }}
                      >
                        {message.body}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={message.id} className="flex items-start gap-2.5">
                    <ClientAvatar
                      seed={demo.workspace.avatarSeed}
                      imageUrl={demo.workspace.logo}
                      alt=""
                      size={28}
                      variant="bauhaus"
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="rounded-2xl rounded-tl-md bg-surface-subtle px-4 py-3 text-sm leading-relaxed text-foreground">
                        {message.body ? (
                          <Streamdown
                            mode={activeStream ? "streaming" : "static"}
                            isAnimating={activeStream}
                          >
                            {message.body}
                          </Streamdown>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground" />
                            <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground [animation-delay:120ms]" />
                            <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground [animation-delay:240ms]" />
                          </span>
                        )}
                      </div>

                      {!activeStream && message.citations && message.citations.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {message.citations.map((citation) => {
                            const href = safeExternalUrl(citation.sourceUrl);
                            if (href) {
                              return (
                                <a
                                  key={citation.documentId}
                                  href={href}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex min-h-8 max-w-56 items-center gap-1 rounded-lg bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                >
                                  <span className="truncate">{citation.title}</span>
                                  <ExternalLink className="size-3 shrink-0" />
                                </a>
                              );
                            }
                            return (
                              <span
                                key={citation.documentId}
                                className="inline-flex max-w-56 items-center rounded-lg bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
                              >
                                <span className="truncate">{citation.title}</span>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {!activeStream && message.body && conversationId && (
                        <div className="space-y-2">
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Helpful"
                              aria-pressed={message.feedback === "positive"}
                              onClick={() => void submitFeedback(message.id, "positive")}
                              className={cn(
                                "size-11 rounded-lg",
                                message.feedback === "positive"
                                  ? "bg-muted text-foreground"
                                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                              )}
                            >
                              <ThumbsUp className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Not helpful"
                              aria-pressed={message.feedback === "negative"}
                              onClick={() => void submitFeedback(message.id, "negative")}
                              className={cn(
                                "size-11 rounded-lg",
                                message.feedback === "negative"
                                  ? "bg-muted text-foreground"
                                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                              )}
                            >
                              <ThumbsDown className="size-3.5" />
                            </Button>
                          </div>

                          {message.feedback === "negative" && message.showReasons && (
                            <div className="flex flex-wrap gap-1.5">
                              {NEGATIVE_REASONS.map((item) => (
                                <Button
                                  key={item.id}
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-pressed={message.feedbackReason === item.id}
                                  onClick={() =>
                                    void submitFeedback(message.id, "negative", item.id)
                                  }
                                  className="h-auto min-h-11 rounded-lg bg-muted px-3 text-xs font-medium text-foreground hover:bg-accent sm:min-h-9"
                                >
                                  {item.label}
                                </Button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              {activeCard ? (
                <div className="max-w-[92%]">
                  <OpenUiCard card={activeCard} onAction={handleCardAction} />
                </div>
              ) : null}
              <div ref={scrollEndRef} className="h-px scroll-mb-24" />
            </div>
          )}
        </main>

        {/* Sticky Flat Composer */}
        <footer className="sticky bottom-0 bg-background px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-end gap-2 rounded-2xl bg-muted p-1.5 focus-within:ring-2 focus-within:ring-[color:var(--widget-primary)] focus-within:ring-offset-2 focus-within:ring-offset-background"
          >
            <Textarea
              rows={1}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage(input);
                }
              }}
              placeholder={demo.widget.inputPlaceholder}
              aria-label="Message"
              className="max-h-32 min-h-11 flex-1 resize-none border-0 bg-transparent px-3 py-2.5 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0 sm:text-sm"
            />
            <Button
              type="submit"
              size="icon"
              aria-label="Send message"
              disabled={isStreaming || !input.trim()}
              className="size-11 shrink-0 rounded-xl hover:opacity-90 active:scale-[0.97] disabled:opacity-40"
              style={{ backgroundColor: accent, color: accentInk }}
            >
              <Send className="size-4" />
            </Button>
          </form>
        </footer>
      </div>
    </div>
  );
}
