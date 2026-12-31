import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ThumbsDown, ThumbsUp } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type {
  OutcomeTimeSeriesPoint,
  ResponseTimePoint,
  SatisfactionPoint,
  TimeSeriesPoint,
} from "@/features/analytics/types";
import { cn } from "@/lib/utils";

import { formatCount, formatDayLabel, formatDurationMs } from "../utils";

const TOOLTIP_CONTENT_STYLE = {
  background: "var(--popover)",
  border: "none",
  borderRadius: 12,
  boxShadow: "var(--elevation-popover)",
  padding: "8px 12px",
  fontSize: 12,
} as const;

const TOOLTIP_LABEL_STYLE = {
  color: "var(--muted-foreground)",
  fontSize: 12,
  marginBottom: 4,
} as const;

const TOOLTIP_ITEM_STYLE = {
  color: "var(--foreground)",
  padding: 0,
} as const;

const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 } as const;
const CHART_HEIGHT_CLASS = "mt-4 h-60 w-full";
const CHART_EMPTY_CLASS = "flex h-60 items-center justify-center text-sm text-muted-foreground";

type OutcomesMode = "volume" | "rate";

export function OutcomesChart({ data }: { data: OutcomeTimeSeriesPoint[] }) {
  const [mode, setMode] = useState<OutcomesMode>("volume");
  const hasVolume = data.some(
    (point) =>
      point.sparkResolved > 0 ||
      point.escalated > 0 ||
      point.open > 0 ||
      point.teamOnly > 0 ||
      point.noReply > 0,
  );
  const hasRates = data.some((point) => point.resolutionRate !== null);

  return (
    <section
      aria-labelledby="outcomes-chart-heading"
      className="flex flex-col rounded-2xl bg-surface-subtle p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="outcomes-chart-heading" className="text-sm font-semibold text-foreground">
            {mode === "volume" ? "Outcomes over time" : "Resolution rate"}
          </h2>
          {mode === "volume" && hasVolume && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-chart-1" aria-hidden="true" />
                Resolved
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-chart-2" aria-hidden="true" />
                Handed off
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-chart-3" aria-hidden="true" />
                Team only
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-chart-4" aria-hidden="true" />
                No public reply
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-chart-5" aria-hidden="true" />
                Open
              </span>
            </div>
          )}
        </div>
        <fieldset
          aria-label="Chart mode"
          className="m-0 inline-flex shrink-0 items-center gap-1 rounded-full bg-muted p-1"
        >
          <Button
            type="button"
            variant="ghost"
            aria-pressed={mode === "volume"}
            onClick={() => setMode("volume")}
            className={cn(
              "min-h-9 rounded-full px-3 text-xs font-medium sm:min-h-8",
              mode === "volume"
                ? "bg-background text-foreground hover:bg-background"
                : "text-muted-foreground hover:bg-hover-subtle hover:text-foreground",
            )}
          >
            Volume
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-pressed={mode === "rate"}
            onClick={() => setMode("rate")}
            className={cn(
              "min-h-9 rounded-full px-3 text-xs font-medium sm:min-h-8",
              mode === "rate"
                ? "bg-background text-foreground hover:bg-background"
                : "text-muted-foreground hover:bg-hover-subtle hover:text-foreground",
            )}
          >
            Rate %
          </Button>
        </fieldset>
      </div>

      {mode === "volume" ? (
        hasVolume ? (
          <div className={CHART_HEIGHT_CLASS} aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -16 }}>
                <XAxis
                  dataKey="date"
                  tickFormatter={(value: string) => formatDayLabel(value)}
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                />
                <YAxis
                  allowDecimals={false}
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", fillOpacity: 0.6 }}
                  contentStyle={TOOLTIP_CONTENT_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  itemStyle={TOOLTIP_ITEM_STYLE}
                  labelFormatter={(label: unknown) => formatDayLabel(String(label))}
                />
                <Bar
                  dataKey="sparkResolved"
                  name="Spark resolved"
                  stackId="outcomes"
                  fill="var(--chart-1)"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="escalated"
                  name="Handed off"
                  stackId="outcomes"
                  fill="var(--chart-2)"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="teamOnly"
                  name="Team only"
                  stackId="outcomes"
                  fill="var(--chart-3)"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="noReply"
                  name="No public reply"
                  stackId="outcomes"
                  fill="var(--chart-4)"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="open"
                  name="Open"
                  stackId="outcomes"
                  fill="var(--chart-5)"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className={CHART_EMPTY_CLASS}>No conversations yet.</div>
        )
      ) : hasRates ? (
        <div className={CHART_HEIGHT_CLASS} aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -16 }}>
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) => formatDayLabel(value)}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 50, 100]}
                tickFormatter={(value: number) => `${value}%`}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                width={44}
              />
              <Tooltip
                cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.25 }}
                contentStyle={TOOLTIP_CONTENT_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                itemStyle={TOOLTIP_ITEM_STYLE}
                labelFormatter={(label: unknown) => formatDayLabel(String(label))}
                formatter={(value: unknown) => [
                  value === null || value === undefined ? "—" : `${String(value)}%`,
                  "Resolution rate",
                ]}
              />
              <Area
                type="monotone"
                dataKey="resolutionRate"
                stroke="var(--chart-1)"
                strokeWidth={2}
                fill="var(--chart-1)"
                fillOpacity={0.1}
                dot={false}
                activeDot={{ r: 4, fill: "var(--chart-1)", stroke: "none" }}
                connectNulls
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className={CHART_EMPTY_CLASS}>No Spark resolution data yet.</div>
      )}
    </section>
  );
}

export function ResponseTimeChart({ data }: { data: ResponseTimePoint[] }) {
  const hasData = data.some((point) => point.medianMs !== null);

  return (
    <section
      aria-labelledby="response-time-chart-heading"
      className="flex flex-col rounded-2xl bg-surface-subtle p-6"
    >
      <h2 id="response-time-chart-heading" className="text-sm font-semibold text-foreground">
        Median Spark reply time
      </h2>
      {hasData ? (
        <div className={CHART_HEIGHT_CLASS} aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: -8 }}>
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) => formatDayLabel(value)}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                tickFormatter={(value: number) => formatDurationMs(value)}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                width={52}
              />
              <Tooltip
                cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.25 }}
                contentStyle={TOOLTIP_CONTENT_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                itemStyle={TOOLTIP_ITEM_STYLE}
                labelFormatter={(label: unknown) => formatDayLabel(String(label))}
                formatter={(value: unknown) => [
                  value === null || value === undefined ? "—" : formatDurationMs(Number(value)),
                  "Median reply",
                ]}
              />
              <Area
                type="monotone"
                dataKey="medianMs"
                stroke="var(--chart-4)"
                strokeWidth={2}
                fill="var(--chart-4)"
                fillOpacity={0.1}
                dot={false}
                activeDot={{ r: 4, fill: "var(--chart-4)", stroke: "none" }}
                connectNulls
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className={CHART_EMPTY_CLASS}>No reply samples yet.</div>
      )}
    </section>
  );
}

export function ConversationsChart({ data }: { data: TimeSeriesPoint[] }) {
  const hasData = data.length > 0;

  return (
    <section
      aria-labelledby="conversations-chart-heading"
      className="rounded-2xl bg-surface-subtle p-6"
    >
      <h2 id="conversations-chart-heading" className="text-sm font-semibold text-foreground">
        Conversations
      </h2>
      {hasData ? (
        <div className={CHART_HEIGHT_CLASS} aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -18 }}>
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) => formatDayLabel(value)}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                allowDecimals={false}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                width={36}
              />
              <Tooltip
                cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.25 }}
                contentStyle={TOOLTIP_CONTENT_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                itemStyle={TOOLTIP_ITEM_STYLE}
                labelFormatter={(label: unknown) => formatDayLabel(String(label))}
                formatter={(value: unknown) => [String(value ?? 0), "Conversations"]}
              />
              <Area
                type="monotone"
                dataKey="count"
                stroke="var(--chart-1)"
                strokeWidth={2}
                fill="var(--chart-1)"
                fillOpacity={0.08}
                dot={false}
                activeDot={{ r: 4, fill: "var(--chart-1)", stroke: "none" }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className={CHART_EMPTY_CLASS}>No conversations yet.</div>
      )}
    </section>
  );
}

export function SatisfactionChart({
  data,
  positive = 0,
  negative = 0,
}: {
  data: SatisfactionPoint[];
  positive?: number;
  negative?: number;
}) {
  const hasScores = data.some((point) => point.score !== null);

  return (
    <section
      aria-labelledby="satisfaction-chart-heading"
      className="rounded-2xl bg-surface-subtle p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="satisfaction-chart-heading" className="text-sm font-semibold text-foreground">
          Spark feedback
        </h2>
        {(positive > 0 || negative > 0) && (
          <div className="flex items-center gap-2 text-xs tabular-nums">
            <span className="inline-flex h-6 items-center gap-1 rounded-full bg-success-muted px-2 font-medium text-success-foreground">
              <ThumbsUp className="size-3" aria-hidden="true" />
              {formatCount(positive)}
            </span>
            <span className="inline-flex h-6 items-center gap-1 rounded-full bg-warning-muted px-2 font-medium text-warning-foreground">
              <ThumbsDown className="size-3" aria-hidden="true" />
              {formatCount(negative)}
            </span>
          </div>
        )}
      </div>
      {hasScores ? (
        <div className={CHART_HEIGHT_CLASS} aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) => formatDayLabel(value)}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                domain={[0, 5]}
                ticks={[0, 5]}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                width={36}
              />
              <Tooltip
                cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.25 }}
                contentStyle={TOOLTIP_CONTENT_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                itemStyle={TOOLTIP_ITEM_STYLE}
                labelFormatter={(label: unknown) => formatDayLabel(String(label))}
                formatter={(value: unknown) => [
                  value === null || value === undefined ? "—" : Number(value).toFixed(1),
                  "Score",
                ]}
              />
              <Line
                type="monotone"
                dataKey="score"
                stroke="var(--chart-4)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: "var(--chart-4)", stroke: "none" }}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className={CHART_EMPTY_CLASS}>No feedback yet.</div>
      )}
    </section>
  );
}
