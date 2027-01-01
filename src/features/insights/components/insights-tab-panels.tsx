import type { DashboardAnalytics } from "@/features/analytics/types";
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

function buildPerformanceKpis(data: DashboardAnalytics): KpiCardItem[] {
  return [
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
}

function buildKnowledgeKpis(data: DashboardAnalytics): KpiCardItem[] {
  const noSourceRate =
    data.kpis.groundedAnswerRate.totalEvaluated > 0
      ? `${Math.round(
          (data.kpis.groundedAnswerRate.noMatch / data.kpis.groundedAnswerRate.totalEvaluated) *
            100,
        )}%`
      : "-";

  return [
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

export function InsightsOverviewTab({ data }: { data: DashboardAnalytics }) {
  return (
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
        <PriorityBacklogCard priorities={data.conversationsByPriority} backlog={data.openBacklog} />
        <TopQuestions items={data.topQuestions} />
      </div>
    </>
  );
}

export function InsightsPerformanceTab({ data }: { data: DashboardAnalytics }) {
  const performanceKpis = buildPerformanceKpis(data);
  return (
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
  );
}

export function InsightsQualityTab({ data }: { data: DashboardAnalytics }) {
  return (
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
  );
}

export function InsightsKnowledgeTab({
  data,
  canManage,
}: {
  data: DashboardAnalytics;
  canManage: boolean;
}) {
  const knowledgeKpis = buildKnowledgeKpis(data);
  return (
    <>
      <KpiGrid items={knowledgeKpis} label="Knowledge health metrics" columns={4} />
      <CitedSourcesTable sources={data.topCitedSources} />
      <KnowledgeGaps gaps={data.knowledgeGaps} canManage={canManage} />
    </>
  );
}
