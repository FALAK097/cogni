import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import type {
  KnowledgeGapItem,
  KnowledgeGapReviewStatus,
  KnowledgeGapSummary,
} from "@/features/analytics/types";
import { resolveKnowledgeGap } from "@/features/insights/server-fn";
import {
  formatAskedAt,
  hashKnowledgeGapQuestionClient,
  INSIGHTS_QUERY_KEY,
} from "@/features/insights/utils";
import { cn } from "@/lib/utils";

import { AddAnswerDialog } from "./add-answer-dialog";

type GapTab = KnowledgeGapReviewStatus;

const TABS: { value: GapTab; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "IGNORED", label: "Ignored" },
];

const SIGNAL_LABEL: Record<KnowledgeGapItem["signals"][number], string> = {
  UNANSWERED: "Unanswered",
  NO_SOURCE_MATCH: "No source",
};

function tabItems(gaps: KnowledgeGapSummary, tab: GapTab): KnowledgeGapItem[] {
  if (tab === "OPEN") return gaps.open;
  if (tab === "RESOLVED") return gaps.resolved;
  return gaps.ignored;
}

function tabCount(gaps: KnowledgeGapSummary, tab: GapTab): number {
  if (tab === "OPEN") return gaps.counts.open;
  if (tab === "RESOLVED") return gaps.counts.resolved;
  return gaps.counts.ignored;
}

export function KnowledgeGaps({ gaps }: { gaps: KnowledgeGapSummary }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<GapTab>("OPEN");
  const [answerTarget, setAnswerTarget] = useState<KnowledgeGapItem | null>(null);
  const [busyQuestion, setBusyQuestion] = useState<string | null>(null);

  const statusMutation = useMutation({
    mutationFn: async (input: { question: string; status: KnowledgeGapReviewStatus }) => {
      const questionHash = await hashKnowledgeGapQuestionClient(input.question);
      return resolveKnowledgeGap({
        data: { questionHash, question: input.question, status: input.status },
      });
    },
    onSuccess: async (_data, variables) => {
      toast.success(
        variables.status === "RESOLVED"
          ? "Marked resolved."
          : variables.status === "IGNORED"
            ? "Ignored."
            : "Reopened.",
      );
      await queryClient.invalidateQueries({ queryKey: INSIGHTS_QUERY_KEY });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update gap.");
    },
  });

  function handleStatus(gap: KnowledgeGapItem, status: KnowledgeGapReviewStatus) {
    if (busyQuestion) return;
    setBusyQuestion(gap.question);
    statusMutation.mutate(
      { question: gap.question, status },
      { onSettled: () => setBusyQuestion(null) },
    );
  }

  const items = tabItems(gaps, tab);

  return (
    <section className="rounded-2xl bg-surface-subtle p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-foreground">Knowledge gaps</h2>
        <div
          className="-mx-1 flex items-center gap-1 overflow-x-auto px-1"
          role="tablist"
          aria-label="Knowledge gap status"
        >
          {TABS.map((entry) => {
            const active = tab === entry.value;
            return (
              <button
                key={entry.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(entry.value)}
                className={cn(
                  "min-h-10 shrink-0 rounded-lg px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-8",
                  active
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:bg-background hover:text-foreground",
                )}
              >
                {entry.label} ({tabCount(gaps, entry.value)})
              </button>
            );
          })}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <CogniMascot size={28} mood="idle" trackCursor={false} />
          <p className="text-sm text-muted-foreground">
            {tab === "OPEN"
              ? "No open gaps."
              : tab === "RESOLVED"
                ? "No resolved gaps."
                : "No ignored gaps."}
          </p>
        </div>
      ) : (
        <ul className="mt-2 space-y-1">
          {items.map((gap) => {
            const busy = busyQuestion === gap.question;
            return (
              <li
                key={gap.question}
                className="flex flex-col gap-2.5 rounded-xl px-2 py-3 transition-colors duration-150 ease-out hover:bg-background sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{gap.question}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="rounded-md bg-muted px-1.5 py-0.5 font-medium text-foreground tabular-nums">
                      {gap.count} {gap.count === 1 ? "ask" : "asks"}
                    </span>
                    {gap.signals.map((signal) => (
                      <span
                        key={signal}
                        className={cn(
                          "rounded-md px-1.5 py-0.5 font-medium",
                          signal === "UNANSWERED"
                            ? "bg-tag-bg text-tag-fg"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {SIGNAL_LABEL[signal]}
                      </span>
                    ))}
                    <span className="tabular-nums">{formatAskedAt(gap.askedAt)}</span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {tab === "OPEN" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setAnswerTarget(gap)}
                        className="min-h-11 rounded-xl bg-primary px-3.5 text-xs font-medium text-primary-foreground transition-[opacity,transform] duration-150 ease-out hover:opacity-90 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
                      >
                        Add answer
                      </button>
                      <button
                        type="button"
                        disabled={busy || busyQuestion !== null}
                        onClick={() => handleStatus(gap, "RESOLVED")}
                        className="min-h-11 rounded-xl bg-background px-3 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 sm:min-h-9"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        disabled={busy || busyQuestion !== null}
                        onClick={() => handleStatus(gap, "IGNORED")}
                        className="min-h-11 rounded-xl bg-background px-3 text-xs font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 sm:min-h-9"
                      >
                        Ignore
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || busyQuestion !== null}
                      onClick={() => handleStatus(gap, "OPEN")}
                      className="min-h-11 rounded-xl bg-background px-3 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 sm:min-h-9"
                    >
                      Reopen
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {answerTarget && (
        <AddAnswerDialog
          key={answerTarget.question}
          gapQuestion={answerTarget.question}
          onClose={() => setAnswerTarget(null)}
        />
      )}
    </section>
  );
}
