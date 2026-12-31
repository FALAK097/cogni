import type { CsatSummaryData } from "@/features/analytics/types";
import { formatCount } from "@/features/insights/utils";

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

export function CsatSummary({ summary }: { summary: CsatSummaryData }) {
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const positiveRate = summary.positiveRate ?? 0;
  const ringOffset = ringCircumference * (1 - positiveRate / 100);

  return (
    <section aria-labelledby="csat-summary-heading" className="rounded-2xl bg-surface-subtle p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="csat-summary-heading" className="text-sm font-semibold text-foreground">
          Customer satisfaction
        </h2>
        {summary.byHandler.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {summary.byHandler.map((entry) => (
              <span
                key={entry.label}
                className="inline-flex h-6 items-center gap-1 rounded-full bg-background px-2 text-xs text-muted-foreground tabular-nums"
              >
                <span className="font-medium text-foreground">{entry.label}</span>
                <span>{entry.positiveRate}%</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {summary.total === 0 || summary.average === null ? (
        <p className="mt-4 text-sm text-muted-foreground">No CSAT responses.</p>
      ) : (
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
                  Average {summary.average.toFixed(1)} / 5 · {formatCount(summary.total)}{" "}
                  {summary.total === 1 ? "response" : "responses"}
                </div>
              </div>
            </div>
            <ul className="mt-4 space-y-3" aria-label="Rating distribution">
              {[5, 4, 3, 2, 1].map((rating) => {
                const count = summary.distribution[rating as 1 | 2 | 3 | 4 | 5];
                const percent = summary.total > 0 ? (count / summary.total) * 100 : 0;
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
            {summary.comments.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No comments yet.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {summary.comments.slice(0, 4).map((entry) => (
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
      )}
    </section>
  );
}
