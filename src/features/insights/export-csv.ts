import { escapeCsvCell } from "@/features/analytics/spreadsheet-export";
import type { DashboardAnalytics } from "@/features/analytics/types";

function row(values: (string | number | null | undefined)[]): string {
  return values
    .map((value) => escapeCsvCell(value === null || value === undefined ? "" : String(value)))
    .join(",");
}

function formatMetric(formatted?: string): string {
  return formatted && formatted !== "-" ? formatted : "";
}

function formatP95(formatted?: string): string {
  const value = formatMetric(formatted);
  return value ? `p95 ${value}` : "";
}

function formatConversion(formattedRate?: string): string {
  const value = formatMetric(formattedRate);
  return value ? `${value} conversion` : "";
}

export function buildInsightsCsv(data: DashboardAnalytics): string {
  const lines: string[] = [];

  lines.push(row(["Section", "Metric", "Value", "Previous", "Change %", "Detail"]));
  lines.push(
    row([
      "Summary",
      "Date range",
      `${data.dateRange.start} to ${data.dateRange.end}`,
      `${data.previousDateRange.start} to ${data.previousDateRange.end}`,
      "",
      "",
    ]),
  );
  lines.push(
    row([
      "KPI",
      "Conversations",
      data.kpis.totalConversations.value,
      data.kpis.totalConversations.previousValue,
      data.kpis.totalConversations.changePercent?.toFixed(1) ?? "",
      "",
    ]),
  );
  lines.push(
    row([
      "KPI",
      "Spark resolution",
      formatMetric(data.kpis.aiResolutionRate.formatted),
      formatMetric(data.kpis.aiResolutionRate.previousFormatted),
      data.kpis.aiResolutionRate.changePercent?.toFixed(1) ?? "",
      `${data.kpis.aiResolutionRate.resolved} of ${data.kpis.aiResolutionRate.eligible}`,
    ]),
  );
  lines.push(
    row([
      "KPI",
      "Escalation rate",
      formatMetric(data.kpis.escalationRate.formatted),
      formatMetric(data.kpis.escalationRate.previousFormatted),
      data.kpis.escalationRate.changePercent?.toFixed(1) ?? "",
      `${data.kpis.escalationRate.escalated} of ${data.kpis.escalationRate.eligible}`,
    ]),
  );
  lines.push(
    row([
      "KPI",
      "Involvement rate",
      formatMetric(data.kpis.aiInvolvementRate.formatted),
      formatMetric(data.kpis.aiInvolvementRate.previousFormatted),
      data.kpis.aiInvolvementRate.changePercent?.toFixed(1) ?? "",
      `${data.kpis.aiInvolvementRate.involved} of ${data.kpis.aiInvolvementRate.total}`,
    ]),
  );
  lines.push(
    row([
      "KPI",
      "Median Spark reply",
      formatMetric(data.kpis.medianAiResponseTime.formatted),
      formatMetric(data.kpis.medianAiResponseTime.previousFormatted),
      data.kpis.medianAiResponseTime.changePercent?.toFixed(1) ?? "",
      formatP95(data.kpis.medianAiResponseTime.p95Formatted),
    ]),
  );
  lines.push(
    row([
      "KPI",
      "Team first response",
      formatMetric(data.kpis.teamFirstResponseTime.formatted),
      formatMetric(data.kpis.teamFirstResponseTime.previousFormatted),
      data.kpis.teamFirstResponseTime.changePercent?.toFixed(1) ?? "",
      formatP95(data.kpis.teamFirstResponseTime.p95Formatted),
    ]),
  );
  lines.push(
    row([
      "KPI",
      "Median resolution time",
      formatMetric(data.kpis.medianResolutionTime.formatted),
      formatMetric(data.kpis.medianResolutionTime.previousFormatted),
      data.kpis.medianResolutionTime.changePercent?.toFixed(1) ?? "",
      `${data.kpis.medianResolutionTime.resolvedCount} closed`,
    ]),
  );
  lines.push(
    row([
      "KPI",
      "CSAT positive rate",
      formatMetric(data.kpis.csatScore.formatted),
      formatMetric(data.kpis.csatScore.previousFormatted),
      data.kpis.csatScore.changePercent?.toFixed(1) ?? "",
      data.kpis.csatScore.average !== null
        ? `Avg ${data.kpis.csatScore.average.toFixed(1)}/5 (${data.kpis.csatScore.total} responses)`
        : "0 responses",
    ]),
  );
  lines.push(
    row([
      "KPI",
      "Leads captured",
      data.kpis.leadsCaptured.value,
      data.kpis.leadsCaptured.previousValue,
      data.kpis.leadsCaptured.changePercent?.toFixed(1) ?? "",
      formatConversion(data.kpis.leadsCaptured.formattedRate),
    ]),
  );
  lines.push(
    row([
      "KPI",
      "Grounded answer rate",
      formatMetric(data.kpis.groundedAnswerRate.formatted),
      formatMetric(data.kpis.groundedAnswerRate.previousFormatted),
      data.kpis.groundedAnswerRate.changePercent?.toFixed(1) ?? "",
      `${data.kpis.groundedAnswerRate.grounded} grounded / ${data.kpis.groundedAnswerRate.noMatch} no match`,
    ]),
  );

  lines.push("");
  lines.push(
    row([
      "Daily outcomes",
      "Date",
      "Spark resolved",
      "Handed off",
      "Open",
      "Team only",
      "No public reply",
      "Resolution %",
      "Median reply ms",
    ]),
  );
  const latencyByDate = new Map(data.responseTimeOverTime.map((p) => [p.date, p.medianMs]));
  for (const point of data.outcomesOverTime) {
    lines.push(
      row([
        "Daily",
        point.date,
        point.sparkResolved,
        point.escalated,
        point.open,
        point.teamOnly,
        point.noReply,
        point.resolutionRate ?? "",
        latencyByDate.get(point.date) ?? "",
      ]),
    );
  }

  if (data.topCitedSources.length > 0) {
    lines.push("");
    lines.push(
      row([
        "Cited source",
        "Title",
        "Citations",
        "Conversations",
        "Positive",
        "Negative",
        "Handoff %",
      ]),
    );
    for (const source of data.topCitedSources) {
      lines.push(
        row([
          "Source",
          source.title,
          source.citations,
          source.conversations,
          source.positiveFeedback,
          source.negativeFeedback,
          Math.round(source.handoffRate),
        ]),
      );
    }
  }

  if (data.qaQuality.topics.length > 0) {
    lines.push("");
    lines.push(
      row([
        "Topic",
        "Label",
        "Count",
        "Share %",
        "Spark resolution %",
        "Avg helpfulness",
        "Flagged",
      ]),
    );
    for (const topic of data.qaQuality.topics) {
      lines.push(
        row([
          "Topic",
          topic.label,
          topic.count,
          Math.round(topic.percentage),
          topic.sparkResolutionRate ?? "",
          topic.avgHelpfulness ?? "",
          topic.lowScoreCount,
        ]),
      );
    }
  }

  return lines.join("\n");
}

export function downloadInsightsCsv(data: DashboardAnalytics): void {
  const csv = buildInsightsCsv(data);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `cogni-insights-${data.dateRange.start}-${data.dateRange.end}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
