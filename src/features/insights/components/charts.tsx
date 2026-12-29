import {
  Area,
  AreaChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { SatisfactionPoint, TimeSeriesPoint } from "@/features/analytics/types";

import { formatDayLabel } from "../utils";

const TOOLTIP_CONTENT_STYLE = {
  background: "var(--accent)",
  border: "none",
  borderRadius: 10,
  boxShadow: "none",
  padding: "8px 10px",
  fontSize: 12,
} as const;

const TOOLTIP_LABEL_STYLE = {
  color: "var(--muted-foreground)",
  fontSize: 11,
  marginBottom: 2,
} as const;

const TOOLTIP_ITEM_STYLE = {
  color: "var(--foreground)",
  padding: 0,
} as const;

const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 11 } as const;
const CHART_HEIGHT_CLASS = "mt-3 h-[200px] w-full sm:h-[240px]";
const CHART_EMPTY_CLASS =
  "flex h-[200px] items-center justify-center text-sm text-muted-foreground sm:h-[240px]";

export function ConversationsChart({ data }: { data: TimeSeriesPoint[] }) {
  const hasData = data.length > 0;

  return (
    <section
      aria-labelledby="conversations-chart-heading"
      className="rounded-xl bg-surface-subtle p-5"
    >
      <h2 id="conversations-chart-heading" className="text-sm font-semibold text-foreground">
        Conversations
      </h2>
      {hasData ? (
        <>
          <p className="sr-only">
            Conversations over time, {data.length} {data.length === 1 ? "day" : "days"}.
          </p>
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
        </>
      ) : (
        <div className={CHART_EMPTY_CLASS}>No conversations yet.</div>
      )}
    </section>
  );
}

export function SatisfactionChart({ data }: { data: SatisfactionPoint[] }) {
  const hasScores = data.some((point) => point.score !== null);

  return (
    <section
      aria-labelledby="satisfaction-chart-heading"
      className="rounded-xl bg-surface-subtle p-5"
    >
      <h2 id="satisfaction-chart-heading" className="text-sm font-semibold text-foreground">
        AI answer feedback
      </h2>
      {hasScores ? (
        <>
          <p className="sr-only">
            Average AI answer score over time, {data.length} {data.length === 1 ? "day" : "days"}.
          </p>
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
        </>
      ) : (
        <div className={CHART_EMPTY_CLASS}>No feedback yet.</div>
      )}
    </section>
  );
}
