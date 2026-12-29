import { Fragment, useEffect, useRef } from "react";
import { Streamdown } from "streamdown";

import { ChevronDown, ExternalLink, FileText, ThumbsDown, ThumbsUp } from "@/components/icons";

import { formatDayLabel, formatMessageTime, isImageFile, safeHttpUrl } from "../format";
import type { MessageJson } from "../types";

type MessageCitation = NonNullable<MessageJson["citations"]>[number];

export function MessageTimeline({ messages, aiName }: { messages: MessageJson[]; aiName: string }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastMessageId = messages.at(-1)?.id ?? "";

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [lastMessageId, messages.length]);

  return (
    <div
      ref={scrollRef}
      className="chat-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-6"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3.5">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No messages yet.</p>
        ) : (
          messages.map((message, index) => {
            const previous = messages[index - 1];
            const dayLabel = formatDayLabel(message.createdAt);
            const previousDayLabel = previous ? formatDayLabel(previous.createdAt) : null;
            const showDay = dayLabel !== previousDayLabel;
            return (
              <Fragment key={message.id}>
                {showDay && dayLabel && (
                  <div className="flex justify-center py-1">
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {dayLabel}
                    </span>
                  </div>
                )}
                <MessageItem message={message} aiName={aiName} />
              </Fragment>
            );
          })
        )}
      </div>
    </div>
  );
}

function MessageItem({ message, aiName }: { message: MessageJson; aiName: string }) {
  const isInternal = (message.visibility ?? "PUBLIC") === "INTERNAL";
  const isVisitor = message.authorType === "VISITOR";

  if (isInternal) {
    return (
      <div className="flex justify-start">
        <div className="max-w-[88%] rounded-xl bg-tag-bg px-3.5 py-2.5 text-tag-fg">
          <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium">
            <span>Internal note</span>
            <span className="opacity-75">{message.authorName?.trim() || "Team"}</span>
            <span className="opacity-75 tabular-nums">{formatMessageTime(message.createdAt)}</span>
          </div>
          <p className="text-sm leading-relaxed break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
            {message.body}
          </p>
        </div>
      </div>
    );
  }

  if (isVisitor) {
    return (
      <div className="flex justify-end">
        <div className="flex max-w-[85%] flex-col items-end gap-1">
          <div className="rounded-2xl rounded-br-md bg-accent px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
            <p className="break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
              {message.body}
            </p>
            <MessageAttachments metadata={message.metadata} />
          </div>
          <span className="pr-1 text-[11px] text-muted-foreground tabular-nums">
            {formatMessageTime(message.createdAt)}
          </span>
        </div>
      </div>
    );
  }

  const label =
    message.authorType === "AI"
      ? message.authorName?.trim() || aiName
      : message.authorName?.trim() || "Team";

  return (
    <div className="flex justify-start">
      <div className="min-w-0 max-w-[88%]">
        <div className="mb-1 flex items-baseline gap-2 px-1">
          <span className="text-xs font-medium text-foreground">{label}</span>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {formatMessageTime(message.createdAt)}
          </span>
        </div>
        <div className="rounded-2xl rounded-tl-md bg-muted px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
          <div className="min-w-0 break-words [overflow-wrap:anywhere] [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
            <Streamdown mode="static">{message.body}</Streamdown>
          </div>
          <MessageAttachments metadata={message.metadata} />
        </div>
        <MessageCitations citations={message.citations} />
        <MessageFeedback feedback={message.feedback} />
      </div>
    </div>
  );
}

function MessageAttachments({ metadata }: { metadata?: MessageJson["metadata"] }) {
  const documents = metadata?.documents ?? [];
  if (documents.length === 0) return null;

  return (
    <div className="mt-2 flex flex-col gap-1.5">
      {documents.map((document, index) => {
        const safeUrl = safeHttpUrl(document.fileUrl);
        const isImage = safeUrl ? isImageFile(document.fileName, document.fileUrl) : false;
        const body = (
          <>
            {isImage && safeUrl ? (
              <img
                src={safeUrl}
                alt={document.fileName}
                loading="lazy"
                className="max-h-56 w-auto max-w-full rounded-xl object-cover"
              />
            ) : (
              <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
                <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{document.fileName}</span>
                {safeUrl && <ExternalLink className="size-3 shrink-0" aria-hidden="true" />}
              </span>
            )}
            {document.description && (
              <span className="mt-1 block text-[11px] text-muted-foreground">
                {document.description}
              </span>
            )}
          </>
        );

        if (!safeUrl) {
          return (
            <div key={`${document.fileUrl}-${index}`} className="max-w-full">
              {body}
            </div>
          );
        }

        return (
          <a
            key={`${document.fileUrl}-${index}`}
            href={safeUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="block max-w-full rounded-xl outline-none transition-[transform,opacity] duration-150 ease-out hover:opacity-90 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-ring"
          >
            {body}
          </a>
        );
      })}
    </div>
  );
}

function MessageCitations({ citations }: { citations?: MessageCitation[] }) {
  if (!citations || citations.length === 0) return null;

  return (
    <div className="mt-1.5 flex flex-col gap-1">
      {citations.map((citation, index) => (
        <details
          key={`${citation.documentId}-${index}`}
          className="group max-w-full rounded-lg bg-muted px-2.5 py-1.5 text-xs text-muted-foreground"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-0 [&::-webkit-details-marker]:hidden">
            <FileText className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate font-medium text-foreground">
              {citation.title}
            </span>
            <ChevronDown
              className="size-3.5 shrink-0 transition-transform duration-150 ease-out group-open:rotate-180 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </summary>
          {citation.excerpt && (
            <p className="mt-1.5 text-[11px] leading-relaxed break-words whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
              {citation.excerpt}
            </p>
          )}
        </details>
      ))}
    </div>
  );
}

function MessageFeedback({ feedback }: { feedback?: "positive" | "negative" | null }) {
  if (!feedback) return null;

  return (
    <div className="mt-1.5 flex items-center gap-1.5 px-1 text-[11px] font-medium text-muted-foreground">
      {feedback === "positive" ? (
        <ThumbsUp className="size-3.5" aria-hidden="true" />
      ) : (
        <ThumbsDown className="size-3.5" aria-hidden="true" />
      )}
      <span>{feedback === "positive" ? "Marked helpful" : "Marked not helpful"}</span>
    </div>
  );
}
