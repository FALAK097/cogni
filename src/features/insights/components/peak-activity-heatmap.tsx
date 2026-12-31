import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { PeakActivityHeatmap as PeakActivityHeatmapData } from "@/features/analytics/types";
import { cn } from "@/lib/utils";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const BLOCK_LABELS = ["12a", "4a", "8a", "12p", "4p", "8p"] as const;
const BLOCK_RANGES = ["12a–4a", "4a–8a", "8a–12p", "12p–4p", "4p–8p", "8p–12a"] as const;

function intensityClass(count: number, maxCount: number): string {
  if (count <= 0 || maxCount <= 0) return "bg-muted";
  const ratio = count / maxCount;
  if (ratio <= 0.25) return "bg-primary/15";
  if (ratio <= 0.5) return "bg-primary/35";
  if (ratio <= 0.75) return "bg-primary/60";
  return "bg-primary";
}

export function PeakActivityHeatmap({ data }: { data: PeakActivityHeatmapData }) {
  const countMap = new Map<string, number>();
  for (const cell of data.cells) {
    countMap.set(`${cell.dayOfWeek}:${cell.blockIndex}`, cell.count);
  }

  return (
    <section
      aria-labelledby="peak-activity-heading"
      className="flex flex-col rounded-2xl bg-surface-subtle p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="peak-activity-heading" className="text-sm font-semibold text-foreground">
          Peak activity
        </h2>
        {data.peakLabel && (
          <span className="inline-flex h-6 items-center rounded-full bg-info-muted px-2 text-xs font-medium text-info-foreground tabular-nums">
            Peak · {data.peakLabel}
          </span>
        )}
      </div>

      {data.maxCount === 0 ? (
        <div className="flex flex-1 items-center justify-center py-12 text-sm text-muted-foreground">
          No activity yet.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <div className="grid min-w-[260px] grid-cols-[2.5rem_repeat(6,minmax(0,1fr))] items-center gap-1">
            <span aria-hidden="true" />
            {BLOCK_LABELS.map((label) => (
              <span
                key={label}
                className="text-center text-xs font-medium text-muted-foreground tabular-nums"
              >
                {label}
              </span>
            ))}

            {DAY_LABELS.map((dayLabel, dayIndex) => (
              <div key={dayLabel} className="contents">
                <span className="text-xs font-medium text-muted-foreground">{dayLabel}</span>
                {BLOCK_RANGES.map((rangeLabel, blockIndex) => {
                  const count = countMap.get(`${dayIndex}:${blockIndex}`) ?? 0;
                  const cellLabel = `${dayLabel} ${rangeLabel} · ${count} ${count === 1 ? "conversation" : "conversations"}`;
                  return (
                    <Tooltip key={`${dayIndex}-${blockIndex}`}>
                      <TooltipTrigger
                        render={
                          <div
                            className={cn(
                              "h-8 rounded-lg transition-opacity duration-150 ease-out hover:opacity-80",
                              intensityClass(count, data.maxCount),
                            )}
                          >
                            <span className="sr-only">{cellLabel}</span>
                          </div>
                        }
                      />
                      <TooltipContent side="top">{cellLabel}</TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-end gap-2 text-xs text-muted-foreground">
            <span>Less</span>
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className="size-3 rounded-xs bg-muted" />
              <span className="size-3 rounded-xs bg-primary/15" />
              <span className="size-3 rounded-xs bg-primary/35" />
              <span className="size-3 rounded-xs bg-primary/60" />
              <span className="size-3 rounded-xs bg-primary" />
            </span>
            <span>More</span>
          </div>
        </div>
      )}
    </section>
  );
}
