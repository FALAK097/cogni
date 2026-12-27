import {
  Area,
  AreaChart,
  CartesianGrid,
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
  background: "var(--popover)",
  border: "none",
  borderRadius: 12,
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

export function ConversationsChart({ data }: { data: TimeSeriesPoint[] }) {
  return (
    <section className="rounded-2xl bg-surface-subtle p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-foreground">Conversations</h2>
      <div className="mt-3 h-[220px] w-full sm:h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -18 }}>
            <CartesianGrid vertical={false} stroke="var(--muted)" strokeOpacity={0.8} />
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
              fillOpacity={0.12}
              dot={false}
              activeDot={{ r: 4, fill: "var(--chart-1)", stroke: "none" }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export function SatisfactionChart({ data }: { data: SatisfactionPoint[] }) {
  const hasScores = data.some((point) => point.score !== null);

  return (
    <section className="rounded-2xl bg-surface-subtle p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-foreground">AI answer feedback</h2>
      {hasScores ? (
        <div className="mt-3 h-[220px] w-full sm:h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
              <CartesianGrid vertical={false} stroke="var(--muted)" strokeOpacity={0.8} />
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
                stroke="var(--chart-1)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: "var(--chart-1)", stroke: "none" }}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground sm:h-[240px]">
          No feedback yet.
        </div>
      )}
    </section>
  );
}
