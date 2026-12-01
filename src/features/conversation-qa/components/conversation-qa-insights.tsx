"use client";

import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import Link from "next/link";
import { z } from "zod";

import { APP_ROUTES } from "@/features/navigation/app-routes";
import { useActiveWorkspaceId } from "@/hooks/use-auth";

const insightsSchema = z.object({
  label: z.literal("Uncalibrated review cues"),
  notice: z.string(),
  evaluatedCount: z.number().int().nonnegative(),
  lowScoreCount: z.number().int().nonnegative(),
  helpfulnessAverage: z.number().nullable(),
  groundingAverage: z.number().nullable(),
  pendingCount: z.number().int().nonnegative(),
  cues: z.array(
    z.object({
      conversationId: z.string().min(1),
      helpfulness: z.number().int().min(1).max(5),
      grounding: z.number().int().min(1).max(5),
      sentiment: z.enum(["positive", "neutral", "negative", "mixed"]),
      topics: z.array(z.string()).max(3),
      escalationOutcome: z.enum(["NONE", "RESOLVED", "PENDING", "MISSED", "NOT_APPLICABLE"]),
      reasonCodes: z.array(z.string()).max(4),
      lowScore: z.boolean(),
      createdAt: z.string(),
    }),
  ),
});

function displayCode(code: string) {
  return code.toLowerCase().replaceAll("_", " ");
}

export function ConversationQaInsights() {
  const workspaceId = useActiveWorkspaceId() ?? "";
  const query = useQuery({
    queryKey: ["conversation-qa-insights", workspaceId],
    enabled: Boolean(workspaceId),
    staleTime: 60_000,
    queryFn: async () => {
      const response = await fetch("/api/dashboard/analytics/conversation-qa");
      if (!response.ok) throw new Error("Could not load conversation review cues.");
      return insightsSchema.parse(await response.json());
    },
  });
  const data = query.data;

  return (
    <section
      aria-labelledby="conversation-qa-heading"
      className="space-y-6 border-t border-border pt-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 id="conversation-qa-heading" className="text-base font-semibold tracking-tight">
          QA scoring
        </h2>
        {data && data.pendingCount > 0 ? (
          <span className="text-xs text-muted-foreground tabular-nums">
            {data.pendingCount} queued
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        <Metric
          label="Evaluated"
          value={query.isLoading ? "—" : String(data?.evaluatedCount ?? 0)}
        />
        <Metric
          label="Low-score cues"
          value={query.isLoading ? "—" : String(data?.lowScoreCount ?? 0)}
        />
        <Metric
          label="Helpfulness avg."
          value={
            data?.helpfulnessAverage === null || data?.helpfulnessAverage === undefined
              ? "—"
              : `${data.helpfulnessAverage.toFixed(1)} / 5`
          }
        />
        <Metric
          label="Grounding avg."
          value={
            data?.groundingAverage === null || data?.groundingAverage === undefined
              ? "—"
              : `${data.groundingAverage.toFixed(1)} / 5`
          }
        />
      </div>

      {data && data.cues.length > 0 ? (
        <div className="space-y-3 border-t border-border pt-4">
          <h3 className="text-sm font-medium text-foreground">Recent review cues</h3>
          <ul className="divide-y divide-border">
            {data.cues.slice(0, 6).map((cue, index) => (
              <li
                key={`${cue.createdAt}-${index}`}
                className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-sm font-medium text-foreground tabular-nums">
                      Helpfulness {cue.helpfulness}/5 · Grounding {cue.grounding}/5
                    </span>
                    {cue.lowScore ? (
                      <span className="text-xs font-medium text-destructive">Needs review</span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                    {format(new Date(cue.createdAt), "MMM d, yyyy")} · {displayCode(cue.sentiment)}
                    {cue.topics.length ? ` · ${cue.topics.map(displayCode).join(", ")}` : ""}
                    {` · escalation ${displayCode(cue.escalationOutcome)}`}
                  </p>
                  {cue.reasonCodes.length > 0 ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {cue.reasonCodes.map(displayCode).join(" · ")}
                    </p>
                  ) : null}
                </div>
                <Link
                  href={`${APP_ROUTES.inbox}?conversationId=${encodeURIComponent(cue.conversationId)}`}
                  className="shrink-0 text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Open
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : query.isError ? (
        <p className="text-sm text-muted-foreground">QA cues are temporarily unavailable.</p>
      ) : query.isLoading ? (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Loading QA cues…
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">No conversations evaluated yet.</p>
      )}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-medium tracking-tight tabular-nums">{value}</p>
    </div>
  );
}
