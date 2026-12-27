import { Link } from "@tanstack/react-router";

import { ThumbsDown } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import type { NegativeFeedbackItem } from "@/features/analytics/types";

function formatFeedbackTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(date);
}

export function FeedbackList({ items }: { items: NegativeFeedbackItem[] }) {
  return (
    <section
      aria-labelledby="negative-feedback-heading"
      className="rounded-2xl bg-surface-subtle p-4 sm:p-5"
    >
      <h2 id="negative-feedback-heading" className="text-sm font-semibold text-foreground">
        Negative feedback
      </h2>
      {items.length === 0 ? (
        <EmptyState
          mode="inline"
          icon={ThumbsDown}
          title="No negative feedback."
          className="min-h-0 pt-4 pb-1"
        />
      ) : (
        <ul className="mt-2 space-y-1">
          {items.map((item, index) => (
            <li key={`${item.conversationId}-${item.feedbackAt}-${index}`}>
              <Link
                to="/inbox"
                search={{ c: item.conversationId }}
                className="block min-h-11 rounded-xl px-2.5 py-2.5 transition-[background-color] duration-150 ease-out hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="line-clamp-1 min-w-0 flex-1 text-sm font-medium text-foreground">
                    {item.question}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    {item.reason && (
                      <span className="rounded-md bg-tag-bg px-1.5 py-0.5 text-[11px] font-medium text-tag-fg">
                        {item.reason}
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {formatFeedbackTime(item.feedbackAt)}
                    </span>
                  </div>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.response}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
