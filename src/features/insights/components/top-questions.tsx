import { Link } from "@tanstack/react-router";

import { MessageSquare } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import type { TopQuestion } from "@/features/analytics/types";

export function TopQuestions({ items }: { items: TopQuestion[] }) {
  return (
    <section
      aria-labelledby="top-questions-heading"
      className="rounded-2xl bg-surface-subtle p-4 sm:p-5"
    >
      <h2 id="top-questions-heading" className="text-sm font-semibold text-foreground">
        Top questions
      </h2>
      {items.length === 0 ? (
        <EmptyState
          mode="inline"
          icon={MessageSquare}
          title="No questions yet."
          className="min-h-0 pt-4 pb-1"
        />
      ) : (
        <ul className="mt-2">
          {items.map((item) => (
            <li key={`${item.conversationId}-${item.question}`}>
              <Link
                to="/inbox"
                search={{ c: item.conversationId }}
                className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-[background-color,color] duration-150 ease-out hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="line-clamp-2 min-w-0 flex-1 text-sm text-foreground">
                  {item.question}
                </span>
                <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                  {item.count}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
