import { useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { Download, Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { DashboardAnalytics } from "@/features/analytics/types";
import { downloadInsightsCsv } from "@/features/insights/export-csv";
import { getInsightsData } from "@/features/insights/server-fn";
import {
  INSIGHTS_QUERY_KEY,
  INSIGHTS_RANGES,
  INSIGHTS_TABS,
  validCustomDates,
  type InsightsFilter,
  type InsightsRange,
  type InsightsTab,
} from "@/features/insights/utils";
import { cn } from "@/lib/utils";

import { OutcomesChart, ResponseTimeChart, SatisfactionChart } from "./charts";
import { CitedSourcesTable } from "./cited-sources-table";
import { CsatSummary } from "./csat-summary";
import { FeedbackList } from "./feedback-list";
import { KnowledgeGaps } from "./knowledge-gaps";
import { KpiGrid, OverviewKpiStrip, type KpiCardItem } from "./kpi-strip";
import { PeakActivityHeatmap } from "./peak-activity-heatmap";
import { QaQualityCard, SentimentCard, TopicsExplorer } from "./qa-quality-panel";
import { ResolutionFunnelPanel } from "./resolution-funnel";
import { SourcesBreakdown } from "./sources-breakdown";
import { TopQuestions } from "./top-questions";

function RangeControl({
  value,
  onChange,
}: {
  value: InsightsRange | undefined;
  onChange: (range: InsightsRange) => void;
}) {
  return (
    <fieldset
      aria-label="Date range"
      className="m-0 inline-flex min-w-0 items-center gap-1 rounded-full bg-muted p-1"
    >
      {INSIGHTS_RANGES.map((range) => {
        const active = value === range;
        return (
          <Button
            key={range}
            type="button"
            variant="ghost"
            aria-pressed={active}
            aria-label={`Last ${range} days`}
            onClick={() => onChange(range)}
            className={cn(
              "min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8",
              active
                ? "bg-background text-foreground hover:bg-background"
                : "text-muted-foreground hover:bg-hover-subtle hover:text-foreground",
            )}
          >
            {range}D
          </Button>
        );
      })}
    </fieldset>
  );
}

function PriorityBacklogCard({
  priorities,
  backlog,
}: {
  priorities: DashboardAnalytics["conversationsByPriority"];
  backlog: DashboardAnalytics["openBacklog"];
}) {
  return (
    <section
      aria-labelledby="priority-backlog-heading"
      className="flex flex-col rounded-2xl bg-surface-subtle p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="priority-backlog-heading" className="text-sm font-semibold text-foreground">
          Priority &amp; backlog
        </h2>
        <span className="inline-flex h-6 items-center rounded-full bg-background px-2 text-xs font-medium text-foreground tabular-nums">
          {backlog.total} open
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-background px-3 py-2">
          <div className="text-xs text-muted-foreground">Urgent</div>
          <div
            className={cn(
              "mt-1 text-sm font-semibold tabular-nums",
              backlog.urgent > 0 ? "text-destructive-foreground" : "text-foreground",
            )}
          >
            {backlog.urgent}
          </div>
        </div>
        <div className="rounded-xl bg-background px-3 py-2">
          <div className="text-xs text-muted-foreground">High</div>
          <div
            className={cn(
              "mt-1 text-sm font-semibold tabular-nums",
              backlog.high > 0 ? "text-warning-foreground" : "text-foreground",
            )}
          >
            {backlog.high}
          </div>
        </div>
        <div className="rounded-xl bg-background px-3 py-2">
          <div className="text-xs text-muted-foreground">Unassigned</div>
          <div className="mt-1 text-sm font-semibold text-foreground tabular-nums">
            {backlog.unassigned}
          </div>
        </div>
      </div>

      {priorities.length > 0 && (
        <ul className="mt-4 space-y-3">
          {priorities.map((item) => (
            <li key={item.label}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-foreground">{item.label}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {item.count} · {Math.round(item.percentage)}%
                </span>
              </div>
              <div
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
                aria-hidden="true"
              >
                <div
                  className={cn(
                    "h-full rounded-full",
                    item.label === "Urgent"
                      ? "bg-destructive"
                      : item.label === "High"
                        ? "bg-chart-2"
                        : item.label === "Normal"
                          ? "bg-chart-1"
                          : "bg-chart-5",
                  )}
                  style={{
                    width: `${item.percentage > 0 ? Math.max(2, Math.min(100, item.percentage)) : 0}%`,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ToolActionsCard({ actions }: { actions: DashboardAnalytics["toolActions"] }) {
  const rows = [
    { label: "Auto-executed", value: actions.autoExecuted },
    { label: "Approved", value: actions.approved },
    { label: "Rejected", value: actions.rejected },
    { label: "Pending approval", value: actions.pending },
    { label: "Failed", value: actions.failed },
  ];

  return (
    <section
      aria-labelledby="tool-actions-heading"
      className="flex flex-col rounded-2xl bg-surface-subtle p-6"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="tool-actions-heading" className="text-sm font-semibold text-foreground">
          AI actions &amp; approvals
        </h2>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {actions.total} total
        </span>
      </div>
      {actions.total === 0 ? (
        <div className="flex flex-1 items-center justify-center py-8 text-sm text-muted-foreground">
          No tool actions in this period.
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {rows.map((entry) => (
            <li
              key={entry.label}
              className="flex items-center justify-between gap-3 rounded-xl bg-background px-3 py-2"
            >
              <span className="text-sm text-foreground">{entry.label}</span>
              <span
                className={cn(
                  "text-xs font-semibold tabular-nums",
                  entry.label === "Failed" && entry.value > 0
                    ? "text-destructive-foreground"
                    : entry.label === "Pending approval" && entry.value > 0
                      ? "text-warning-foreground"
                      : "text-foreground",
                )}
              >
                {entry.value}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function InsightsPage({
  initialData,
  filter,
  tab,
  workspaceId,
  canManage,
}: {
  initialData: DashboardAnalytics;
  filter: InsightsFilter;
  tab: InsightsTab;
  workspaceId: string;
  canManage: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const navigate = useNavigate();

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: [...INSIGHTS_QUERY_KEY, workspaceId, filter],
    queryFn: () => getInsightsData({ data: filter }),
    initialData,
  });

  const hasCustomRange = Boolean(filter.from && filter.to);

  function buildSearch(nextTab: InsightsTab, nextFilter: InsightsFilter = filter) {
    const base =
      nextFilter.from && nextFilter.to
        ? { from: nextFilter.from, to: nextFilter.to }
        : { range: nextFilter.range ?? 30 };
    return nextTab === "overview" ? base : { ...base, tab: nextTab };
  }

  function handleRangeChange(next: InsightsRange) {
    setEditing(false);
    if (next === filter.range && !hasCustomRange) return;
    void navigate({ to: "/insights", search: buildSearch(tab, { range: next }) });
  }

  function handleTabChange(nextTab: InsightsTab) {
    if (nextTab === tab) return;
    void navigate({ to: "/insights", search: buildSearch(nextTab) });
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % INSIGHTS_TABS.length;
    else if (event.key === "ArrowLeft")
      nextIndex = (index - 1 + INSIGHTS_TABS.length) % INSIGHTS_TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = INSIGHTS_TABS.length - 1;
    if (nextIndex === null) return;
    const next = INSIGHTS_TABS[nextIndex];
    if (!next) return;
    event.preventDefault();
    handleTabChange(next.value);
    const tabs =
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs?.[nextIndex]?.focus();
  }

  function handleExport() {
    try {
      downloadInsightsCsv(data);
      toast.success("Insights exported.");
    } catch {
      toast.error("Could not export insights.");
    }
  }

  const performanceKpis: KpiCardItem[] = [
    {
      label: "Median Spark reply",
      value: data.kpis.medianAiResponseTime.formatted,
      meta:
        data.kpis.medianAiResponseTime.samples > 0
          ? `p95 ${data.kpis.medianAiResponseTime.p95Formatted} · Avg ${data.kpis.avgAiResponseTime.formatted}`
          : "No samples",
      changePercent: data.kpis.medianAiResponseTime.changePercent,
      invert: true,
    },
    {
      label: "Team first response",
      value: data.kpis.teamFirstResponseTime.formatted,
      meta:
        data.kpis.teamFirstResponseTime.samples > 0
          ? `p95 ${data.kpis.teamFirstResponseTime.p95Formatted} · ${data.kpis.teamFirstResponseTime.samples} replies`
          : "No team replies",
      changePercent: data.kpis.teamFirstResponseTime.changePercent,
      invert: true,
    },
    {
      label: "Median resolution time",
      value: data.kpis.medianResolutionTime.formatted,
      meta: `${data.kpis.medianResolutionTime.resolvedCount} closed`,
      changePercent: data.kpis.medianResolutionTime.changePercent,
      invert: true,
    },
    {
      label: "Leads captured",
      value: String(data.kpis.leadsCaptured.value),
      meta: `${data.kpis.leadsCaptured.formattedRate} of threads`,
      changePercent: data.kpis.leadsCaptured.changePercent,
    },
  ];

  const noSourceRate =
    data.kpis.groundedAnswerRate.totalEvaluated > 0
      ? `${Math.round(
          (data.kpis.groundedAnswerRate.noMatch / data.kpis.groundedAnswerRate.totalEvaluated) *
            100,
        )}%`
      : "—";

  const knowledgeKpis: KpiCardItem[] = [
    {
      label: "Grounded answers",
      value: data.kpis.groundedAnswerRate.formatted,
      meta:
        data.kpis.groundedAnswerRate.totalEvaluated > 0
          ? `${data.kpis.groundedAnswerRate.grounded} of ${data.kpis.groundedAnswerRate.totalEvaluated}`
          : "No retrieval logs",
      changePercent: data.kpis.groundedAnswerRate.changePercent,
    },
    {
      label: "No-source rate",
      value: noSourceRate,
      meta: `${data.kpis.groundedAnswerRate.noMatch} unmatched replies`,
    },
    {
      label: "Open gaps",
      value: String(data.knowledgeGaps.counts.open),
      meta: `${data.knowledgeGaps.counts.resolved} resolved`,
    },
    {
      label: "Active KB",
      value: `${data.knowledgeInventory.readySources}/${data.knowledgeInventory.totalSources}`,
      meta: `${data.knowledgeInventory.enabledQaPairs} Q&A live`,
    },
  ];

  const openGapCount = data.knowledgeGaps.counts.open;

  return (
    <div className="w-full px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-page-title text-foreground">Insights</h1>
          {isFetching && (
            <output className="inline-flex items-center">
              <Loader2
                className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none"
                aria-hidden="true"
              />
              <span className="sr-only">Refreshing insights</span>
            </output>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RangeControl
            value={hasCustomRange ? undefined : filter.range}
            onChange={handleRangeChange}
          />
          <Button
            type="button"
            variant="ghost"
            className={cn(
              "min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8",
              hasCustomRange
                ? "bg-foreground text-background hover:bg-foreground hover:text-background"
                : "bg-muted text-foreground hover:bg-accent",
            )}
            aria-expanded={editing}
            aria-controls="insights-custom-range"
            onClick={() => {
              setInvalid(false);
              setEditing(!editing);
            }}
          >
            Custom
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={handleExport}
            className="min-h-11 gap-2 rounded-full px-3 text-xs font-medium sm:min-h-8"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span>
          <time dateTime={data.dateRange.start}>{data.dateRange.start}</time> –{" "}
          <time dateTime={data.dateRange.end}>{data.dateRange.end}</time>
        </span>
        <span aria-hidden="true">·</span>
        <span>Workspace time</span>
        {isError && (
          <button
            type="button"
            className="ml-1 min-h-11 text-xs font-medium text-destructive-foreground underline sm:min-h-0"
            onClick={() => void refetch()}
          >
            Refresh failed. Retry
          </button>
        )}
      </div>

      {editing && (
        <form
          id="insights-custom-range"
          key={data.dateRange.start + data.dateRange.end}
          className="mt-4 flex flex-wrap items-end gap-3"
          onInput={() => {
            if (invalid) setInvalid(false);
          }}
          onSubmit={(event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const from = String(values.get("from"));
            const to = String(values.get("to"));
            if (!validCustomDates(from, to)) {
              setInvalid(true);
              return;
            }
            setEditing(false);
            void navigate({ to: "/insights", search: buildSearch(tab, { from, to }) });
          }}
        >
          {(["from", "to"] as const).map((name) => (
            <label
              key={name}
              className="grid min-w-0 flex-1 basis-36 gap-2 text-xs font-medium text-muted-foreground sm:flex-none sm:basis-auto"
            >
              {name === "from" ? "From" : "To"}
              <input
                required
                type="date"
                name={name}
                defaultValue={name === "from" ? data.dateRange.start : data.dateRange.end}
                className="min-h-11 w-full min-w-0 rounded-xl bg-muted px-3 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm"
              />
            </label>
          ))}
          <Button className="min-h-11 rounded-full px-4" type="submit">
            Apply
          </Button>
          {invalid && (
            <p role="alert" className="w-full text-xs text-destructive-foreground">
              Choose dates in order, up to 366 days inclusive.
            </p>
          )}
        </form>
      )}

      <div className="-mx-1 mt-4 flex items-center overflow-x-auto px-1">
        <div
          role="tablist"
          aria-label="Insights views"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted p-1"
        >
          {INSIGHTS_TABS.map((entry, index) => {
            const active = tab === entry.value;
            return (
              <Button
                key={entry.value}
                type="button"
                variant="ghost"
                role="tab"
                id={`insights-tab-${entry.value}`}
                aria-controls="insights-tabpanel"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                onClick={() => handleTabChange(entry.value)}
                className={cn(
                  "min-h-11 shrink-0 rounded-full px-3 text-sm font-medium sm:min-h-8 sm:text-xs",
                  active
                    ? "bg-background text-foreground hover:bg-background"
                    : "text-muted-foreground hover:bg-hover-subtle hover:text-foreground",
                )}
              >
                {entry.label}
                {entry.value === "knowledge" && openGapCount > 0 && (
                  <span className="ml-1 inline-flex h-6 items-center rounded-full bg-warning-muted px-2 text-xs font-medium text-warning-foreground tabular-nums">
                    {openGapCount}
                  </span>
                )}
              </Button>
            );
          })}
        </div>
      </div>

      <div
        id="insights-tabpanel"
        role="tabpanel"
        aria-labelledby={`insights-tab-${tab}`}
        className="mt-6 space-y-4"
      >
        {tab === "overview" && (
          <>
            <OverviewKpiStrip kpis={data.kpis} />

            <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
              <OutcomesChart data={data.outcomesOverTime} />
              <ResolutionFunnelPanel
                funnel={data.resolutionFunnel}
                involvementRate={data.kpis.aiInvolvementRate}
                leadsCaptured={data.kpis.leadsCaptured}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <SourcesBreakdown title="Traffic sources" items={data.conversationsBySource} />
              <PriorityBacklogCard
                priorities={data.conversationsByPriority}
                backlog={data.openBacklog}
              />
              <TopQuestions items={data.topQuestions} />
            </div>
          </>
        )}

        {tab === "performance" && (
          <>
            <KpiGrid items={performanceKpis} label="Speed and conversion metrics" columns={4} />

            <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
              <ResponseTimeChart data={data.responseTimeOverTime} />
              <PeakActivityHeatmap data={data.peakActivity} />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <SourcesBreakdown title="Handler mix" items={data.conversationsByHandler} />
              <SourcesBreakdown title="Conversation status" items={data.conversationsByStatus} />
              <ToolActionsCard actions={data.toolActions} />
            </div>
          </>
        )}

        {tab === "quality" && (
          <>
            <CsatSummary summary={data.csatSummary} />

            <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
              <QaQualityCard quality={data.qaQuality} />
              <SentimentCard quality={data.qaQuality} />
            </div>

            <TopicsExplorer topics={data.qaQuality.topics} />

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-4">
                <SatisfactionChart
                  data={data.satisfactionOverTime}
                  positive={data.feedbackBreakdown.positive}
                  negative={data.feedbackBreakdown.negative}
                />
                {data.feedbackBreakdown.reasons.length > 0 && (
                  <SourcesBreakdown
                    title="Negative feedback reasons"
                    items={data.feedbackBreakdown.reasons}
                  />
                )}
              </div>
              <FeedbackList items={data.negativeFeedback} />
            </div>
          </>
        )}

        {tab === "knowledge" && (
          <>
            <KpiGrid items={knowledgeKpis} label="Knowledge health metrics" columns={4} />
            <CitedSourcesTable sources={data.topCitedSources} />
            <KnowledgeGaps gaps={data.knowledgeGaps} canManage={canManage} />
          </>
        )}
      </div>
    </div>
  );
}
