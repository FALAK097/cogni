import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { BookOpen, Loader2, Send, Sparkles } from "@/components/icons";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { isInboxShortcutBlocked } from "../keyboard";
import type { InboxMacro } from "../types";
import { inboxKeys } from "../query";
import { draftReply, replyToConversation } from "../server-fn";

export function Composer({
  conversationId,
  macros,
}: {
  conversationId: string;
  macros: InboxMacro[];
}) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"reply" | "note">("reply");
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [savedRepliesOpen, setSavedRepliesOpen] = useState(false);
  const [slashMode, setSlashMode] = useState(false);
  const [replyQuery, setReplyQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const savedReplies = macros.filter((macro) => macro.content.trim().length > 0);
  const hasSavedReplies = savedReplies.length > 0;
  const normalizedQuery = slashMode ? replyQuery.trim().toLowerCase() : "";
  const filteredReplies = normalizedQuery
    ? savedReplies.filter((macro) => macro.name.toLowerCase().includes(normalizedQuery))
    : savedReplies;
  const activeReplyIndex =
    filteredReplies.length === 0 ? -1 : Math.min(activeIndex, filteredReplies.length - 1);
  const showSavedRepliesPanel = savedRepliesOpen && hasSavedReplies;

  const sendMutation = useMutation({
    mutationFn: (payload: { body: string; kind: "reply" | "note" }) =>
      replyToConversation({
        data: { conversationId, body: payload.body, kind: payload.kind },
      }),
    onSuccess: async (_result, payload) => {
      setText("");
      setSavedRepliesOpen(false);
      setSlashMode(false);
      setReplyQuery("");
      setActiveIndex(0);
      if (payload.kind === "reply") setDraft(null);
      toast.success(payload.kind === "reply" ? "Reply sent." : "Note added.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inboxKeys.detail(conversationId) }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.lists() }),
      ]);
      textareaRef.current?.focus();
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not send message.");
    },
  });

  const draftMutation = useMutation({
    mutationFn: () => draftReply({ data: { conversationId } }),
    onSuccess: (result) => {
      const nextDraft = result.draft.trim();
      setDraft(nextDraft || null);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not draft a reply.");
    },
  });

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  useEffect(() => {
    if (!savedRepliesOpen) return;
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setSavedRepliesOpen(false);
        setSlashMode(false);
        setReplyQuery("");
        setActiveIndex(0);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setSavedRepliesOpen(false);
      if (slashMode) {
        setText((previous) => (previous.startsWith("/") ? "" : previous));
      }
      setSlashMode(false);
      setReplyQuery("");
      setActiveIndex(0);
    }
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [savedRepliesOpen, slashMode]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "r") return;
      if (isInboxShortcutBlocked(event)) return;
      event.preventDefault();
      textareaRef.current?.focus();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function submit() {
    const body = text.trim();
    if (!body || sendMutation.isPending) return;
    sendMutation.mutate({ body, kind: mode });
  }

  function applySavedReply(macro: InboxMacro) {
    const content = macro.content.trim();
    if (!content) return;
    const wasSlash = slashMode;
    const element = textareaRef.current;
    const start = element?.selectionStart ?? text.length;
    const end = element?.selectionEnd ?? text.length;
    const nextText = wasSlash ? content : text.slice(0, start) + content + text.slice(end);
    setMode("reply");
    setText(nextText);
    setSavedRepliesOpen(false);
    setSlashMode(false);
    setReplyQuery("");
    setActiveIndex(0);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const caret = wasSlash ? content.length : start + content.length;
      el.setSelectionRange(caret, caret);
    });
  }

  function handleTextChange(event: React.ChangeEvent<HTMLTextAreaElement>) {
    const next = event.target.value;
    const startsSlash = next.startsWith("/") && !next.includes("\n");
    const shouldOpenSlash = hasSavedReplies && startsSlash && (slashMode || text.length === 0);
    if (shouldOpenSlash) {
      setSlashMode(true);
      setSavedRepliesOpen(true);
      setReplyQuery(next.slice(1));
      setActiveIndex(0);
    } else if (slashMode) {
      setSlashMode(false);
      setReplyQuery("");
      setSavedRepliesOpen(false);
      setActiveIndex(0);
    } else if (savedRepliesOpen) {
      setSavedRepliesOpen(false);
      setActiveIndex(0);
    }
    setText(next);
  }

  function toggleSavedReplies() {
    if (!hasSavedReplies) return;
    if (savedRepliesOpen) {
      setSavedRepliesOpen(false);
      setSlashMode(false);
      setReplyQuery("");
      setActiveIndex(0);
      return;
    }
    setSavedRepliesOpen(true);
    setSlashMode(false);
    setReplyQuery("");
    setActiveIndex(0);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (showSavedRepliesPanel) {
      if (event.key === "ArrowDown" && filteredReplies.length > 0) {
        event.preventDefault();
        setActiveIndex((index) => (index + 1) % filteredReplies.length);
        return;
      }
      if (event.key === "ArrowUp" && filteredReplies.length > 0) {
        event.preventDefault();
        setActiveIndex((index) => (index - 1 + filteredReplies.length) % filteredReplies.length);
        return;
      }
      if (
        event.key === "Enter" &&
        !event.shiftKey &&
        filteredReplies.length > 0 &&
        activeReplyIndex >= 0
      ) {
        event.preventDefault();
        const macro = filteredReplies[activeReplyIndex];
        if (macro) applySavedReply(macro);
        return;
      }
    }
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  function handleUseDraft() {
    if (!draft) return;
    setMode("reply");
    setText(draft);
    setDraft(null);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }

  return (
    <div className="shrink-0 bg-background px-3 pt-2 pb-3 md:px-6 md:pb-4">
      <div ref={containerRef} className="relative mx-auto flex w-full max-w-3xl flex-col gap-2">
        {showSavedRepliesPanel && (
          <dialog
            open
            id="composer-saved-replies"
            data-inbox-overlay="true"
            aria-label="Saved replies"
            className="absolute right-0 bottom-full left-auto z-30 m-0 mb-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border-0 bg-popover p-2 shadow-popover"
          >
            {filteredReplies.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">No matching saved replies</p>
            ) : (
              <ul aria-label="Saved replies" className="chat-scrollbar max-h-56 overflow-y-auto">
                {filteredReplies.map((macro, index) => {
                  const active = index === activeReplyIndex;
                  return (
                    <li key={macro.id}>
                      <button
                        type="button"
                        id={`saved-reply-${macro.id}`}
                        aria-current={active ? "true" : undefined}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => applySavedReply(macro)}
                        className={cn(
                          "flex min-h-11 w-full cursor-pointer flex-col items-start justify-center rounded-xl px-3 py-2 text-left transition-[background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-9",
                          active
                            ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                            : "text-foreground hover:bg-muted",
                        )}
                      >
                        <span className="w-full truncate text-xs font-medium">{macro.name}</span>
                        <span
                          className={cn(
                            "w-full truncate text-xs",
                            active ? "text-primary-foreground/80" : "text-muted-foreground",
                          )}
                        >
                          {macro.content}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </dialog>
        )}

        {draftMutation.isError && (
          <p role="alert" className="px-1 text-xs text-destructive-foreground">
            Draft unavailable. Try again.
          </p>
        )}

        {draft && (
          <div aria-live="polite" className="rounded-2xl bg-surface-subtle px-4 py-3">
            <p className="text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]">
              {draft}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={handleUseDraft}
                className="min-h-11 cursor-pointer rounded-full bg-primary px-4 text-xs font-medium text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100 md:min-h-8"
              >
                Use draft
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="min-h-11 cursor-pointer rounded-full px-3 text-xs font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-hover-subtle hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100 md:min-h-8"
              >
                Discard
              </button>
            </div>
          </div>
        )}

        <div
          className={cn(
            "rounded-2xl p-2 transition-[background-color,box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-ring/30",
            mode === "reply" ? "bg-surface-subtle" : "bg-warning-muted/60",
          )}
        >
          <div className="flex items-center justify-between gap-2 px-1 pb-2">
            <fieldset
              aria-label="Message type"
              className="m-0 inline-flex min-w-0 items-center gap-1 rounded-full bg-muted p-1"
            >
              <button
                type="button"
                aria-pressed={mode === "reply"}
                onClick={() => setMode("reply")}
                className={cn(
                  "inline-flex min-h-9 cursor-pointer items-center rounded-full px-3 text-xs transition-[background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-7",
                  mode === "reply"
                    ? "bg-background font-semibold text-foreground"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                Reply
              </button>
              <button
                type="button"
                aria-pressed={mode === "note"}
                onClick={() => setMode("note")}
                className={cn(
                  "inline-flex min-h-9 cursor-pointer items-center rounded-full px-3 text-xs transition-[background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-7",
                  mode === "note"
                    ? "bg-background font-semibold text-foreground"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                Note
              </button>
            </fieldset>

            <div className="flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      aria-label="Saved replies"
                      aria-haspopup="dialog"
                      aria-expanded={showSavedRepliesPanel}
                      aria-controls={showSavedRepliesPanel ? "composer-saved-replies" : undefined}
                      disabled={!hasSavedReplies}
                      onClick={toggleSavedReplies}
                      className="inline-flex h-11 w-11 cursor-pointer items-center justify-center gap-2 rounded-full text-xs font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-hover-subtle hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:active:scale-100 md:h-8 md:w-auto md:px-3"
                    >
                      <BookOpen className="size-4" aria-hidden="true" />
                      <span className="hidden md:inline">Saved replies</span>
                    </button>
                  }
                />
                <TooltipContent side="top">
                  {hasSavedReplies ? "Saved replies" : "No saved replies"}
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      disabled={draftMutation.isPending || sendMutation.isPending}
                      aria-label={draftMutation.isPending ? "Drafting reply" : "Draft reply"}
                      aria-busy={draftMutation.isPending}
                      onClick={() => draftMutation.mutate()}
                      className="inline-flex h-11 w-11 cursor-pointer items-center justify-center gap-2 rounded-full text-xs font-medium text-muted-foreground transition-[background-color,color,transform,opacity] duration-150 ease-out hover:bg-hover-subtle hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:active:scale-100 md:h-8 md:w-auto md:px-3"
                    >
                      {draftMutation.isPending ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles className="size-4" aria-hidden="true" />
                      )}
                      <span className="hidden md:inline">
                        {draftMutation.isPending ? "Drafting…" : "Draft reply"}
                      </span>
                    </button>
                  }
                />
                <TooltipContent side="top">
                  {draftMutation.isPending ? "Drafting reply" : "Draft reply"}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>

          <div className="flex items-end gap-2 rounded-xl bg-background px-3 py-2">
            <Textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={handleTextChange}
              onKeyDown={handleKeyDown}
              placeholder={mode === "reply" ? "Write a reply…" : "Write an internal note…"}
              aria-label={mode === "reply" ? "Reply to customer" : "Internal note"}
              aria-controls={showSavedRepliesPanel ? "composer-saved-replies" : undefined}
              aria-activedescendant={
                showSavedRepliesPanel && activeReplyIndex >= 0
                  ? `saved-reply-${filteredReplies[activeReplyIndex]?.id ?? ""}`
                  : undefined
              }
              className="chat-scrollbar max-h-40 min-h-9 flex-1 resize-none overflow-y-auto border-0 bg-transparent p-0 text-base leading-relaxed text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0 md:text-sm"
            />
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    disabled={!text.trim() || sendMutation.isPending}
                    aria-busy={sendMutation.isPending}
                    onClick={submit}
                    aria-label={mode === "reply" ? "Send reply" : "Add internal note"}
                    className={cn(
                      "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-[background-color,transform,opacity] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:active:scale-100",
                      mode === "reply"
                        ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                        : "bg-warning-muted text-warning-foreground hover:bg-warning-muted/80",
                    )}
                  >
                    {sendMutation.isPending ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="size-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />
              <TooltipContent side="top">
                {mode === "reply" ? "Send reply" : "Add internal note"}
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>
    </div>
  );
}
