"use client";

import { useQuery } from "@tanstack/react-query";

import { Skeleton } from "@/components/ui/skeleton";
import { getCsatSummary } from "@/features/insights/server-fn";
import { formatCount, INSIGHTS_QUERY_KEY, type InsightsFilter } from "@/features/insights/utils";

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absolute = Math.abs(seconds);
  if (absolute < 60) return "Just now";
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (absolute < 60 * 60) return formatter.format(Math.round(seconds / 60), "minute");
  if (absolute < 60 * 60 * 24) return formatter.format(Math.round(seconds / 3600), "hour");
  if (absolute < 60 * 60 * 24 * 30) {
    return formatter.format(Math.round(seconds / (60 * 60 * 24)), "day");
  }
  return formatter.format(Math.round(seconds / (60 * 60 * 24 * 30)), "month");
}

export function CsatSummary({
  filter,
  workspaceId,
}: {
  filter: InsightsFilter;
  workspaceId: string;
}) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: [...INSIGHTS_QUERY_KEY, workspaceId, "csat", filter],
    queryFn: () => getCsatSummary({ data: filter }),
  });

  return (
    <section aria-labelledby="csat-summary-heading" className="rounded-2xl bg-surface-subtle p-6">
      <h2 id="csat-summary-heading" className="text-sm font-semibold text-foreground">
        Customer satisfaction
      </h2>
      {isError && (
        <button
          type="button"
          className="mt-2 min-h-11 text-sm text-destructive-foreground underline sm:min-h-0"
          onClick={() => void refetch()}
        >
          {data ? "Couldn’t refresh ratings. Retry" : "Couldn’t load ratings. Retry"}
        </button>
      )}
      {isError && !data ? null : isPending || !data ? (
        <output
          className="mt-3 block space-y-2"
          aria-label="Loading satisfaction summary"
          aria-busy="true"
        >
          <Skeleton className="h-8 w-24 rounded-lg" />
          <Skeleton className="h-3 w-32 rounded-sm" />
          <Skeleton className="h-16 w-full rounded-lg" />
        </output>
      ) : data.total === 0 || data.average === null ? (
        <p className="mt-3 text-sm text-muted-foreground">No CSAT responses.</p>
      ) : (
        (() => {
          const positiveRate = Math.round(
            (100 * (data.distribution[4] + data.distribution[5])) / data.total,
          );
          const ringRadius = 32;
          const ringCircumference = 2 * Math.PI * ringRadius;
          const ringOffset = ringCircumference * (1 - positiveRate / 100);
          return (
            <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <div>
                <div className="flex items-center gap-4">
                  <div className="relative size-20 shrink-0">
                    <svg viewBox="0 0 80 80" className="size-20 -rotate-90" aria-hidden="true">
                      <circle
                        cx="40"
                        cy="40"
                        r={ringRadius}
                        fill="none"
                        strokeWidth="7"
                        className="stroke-muted"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r={ringRadius}
                        fill="none"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className="stroke-primary transition-[stroke-dashoffset] duration-300 ease-out"
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-foreground tabular-nums">
                      {positiveRate}%
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground">Rated 4 or 5</div>
                    <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                      Average {data.average.toFixed(1)} / 5 · {formatCount(data.total)}{" "}
                      {data.total === 1 ? "response" : "responses"}
                    </div>
                  </div>
                </div>
                <ul className="mt-4 space-y-3" aria-label="Rating distribution">
                  {[5, 4, 3, 2, 1].map((rating) => {
                    const count = data.distribution[rating as 1 | 2 | 3 | 4 | 5];
                    const percent = data.total > 0 ? (count / data.total) * 100 : 0;
                    return (
                      <li
                        key={rating}
                        className="flex items-center gap-3"
                        aria-label={`${rating} of 5: ${count} ${count === 1 ? "response" : "responses"}`}
                      >
                        <span className="w-6 shrink-0 text-xs text-muted-foreground tabular-nums">
                          {rating}
                        </span>
                        <div
                          className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{
                              width: `${Math.max(percent > 0 ? 2 : 0, Math.min(100, percent))}%`,
                            }}
                          />
                        </div>
                        <span className="w-8 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                          {count}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-medium text-muted-foreground">Recent comments</h3>
                {data.comments.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">No comments yet.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {data.comments.slice(0, 4).map((entry) => (
                      <li key={entry.id} className="rounded-xl bg-background p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-foreground tabular-nums">
                            {entry.rating} / 5
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatRelativeDate(entry.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-sm break-words whitespace-pre-wrap text-muted-foreground">
                          {entry.comment}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })()
      )}
    </section>
  );
}
