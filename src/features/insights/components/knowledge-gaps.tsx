import { useState, type KeyboardEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { BookOpen, Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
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
  const [busy, setBusy] = useState<{
    question: string;
    status: KnowledgeGapReviewStatus;
  } | null>(null);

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
    if (busy) return;
    setBusy({ question: gap.question, status });
    statusMutation.mutate({ question: gap.question, status }, { onSettled: () => setBusy(null) });
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    const next = TABS[nextIndex];
    if (!next) return;
    event.preventDefault();
    setTab(next.value);
    const tabs =
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs?.[nextIndex]?.focus();
  }

  const items = tabItems(gaps, tab);

  return (
    <section aria-labelledby="knowledge-gaps-heading" className="rounded-xl bg-surface-subtle p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="knowledge-gaps-heading" className="text-sm font-semibold text-foreground">
          Knowledge gaps
        </h2>
        <div
          className="-mx-1 flex items-center gap-0.5 overflow-x-auto rounded-full bg-muted p-0.5"
          role="tablist"
          aria-label="Knowledge gap status"
        >
          {TABS.map((entry, index) => {
            const active = tab === entry.value;
            return (
              <Button
                key={entry.value}
                type="button"
                variant="ghost"
                role="tab"
                id={`gap-tab-${entry.value.toLowerCase()}`}
                aria-controls="gap-tabpanel"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                onClick={() => setTab(entry.value)}
                className={cn(
                  "min-h-11 shrink-0 rounded-full px-3 text-xs font-medium sm:min-h-8",
                  active
                    ? "bg-background text-foreground hover:bg-background"
                    : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                )}
              >
                {entry.label} {tabCount(gaps, entry.value)}
              </Button>
            );
          })}
        </div>
      </div>

      <div id="gap-tabpanel" role="tabpanel" aria-labelledby={`gap-tab-${tab.toLowerCase()}`}>
        {items.length === 0 ? (
          <EmptyState
            mode="inline"
            icon={BookOpen}
            title={
              tab === "OPEN"
                ? "No open gaps."
                : tab === "RESOLVED"
                  ? "No resolved gaps."
                  : "No ignored gaps."
            }
            className="min-h-0 pt-6 pb-2"
          />
        ) : (
          <ul className="mt-2 -mx-2 space-y-0.5">
            {items.map((gap) => {
              const rowBusy = busy?.question === gap.question;
              const busyStatus = rowBusy ? busy?.status : undefined;
              const actionsDisabled = rowBusy || busy !== null;
              return (
                <li
                  key={gap.question}
                  aria-busy={rowBusy || undefined}
                  className="flex flex-col gap-2.5 rounded-lg px-2 py-3 transition-[background-color] duration-150 ease-out hover:bg-muted sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium break-words text-foreground">
                      {gap.question}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                      <span className="font-medium text-foreground tabular-nums">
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

                  <div className="flex shrink-0 flex-wrap items-center gap-1 self-end sm:self-auto">
                    {tab === "OPEN" ? (
                      <>
                        <Button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => setAnswerTarget(gap)}
                          className="min-h-11 px-3.5 text-xs font-medium sm:min-h-9"
                        >
                          Add answer
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={actionsDisabled}
                          onClick={() => handleStatus(gap, "RESOLVED")}
                          className="min-h-11 px-3 text-xs font-medium text-foreground hover:bg-muted sm:min-h-9"
                        >
                          {busyStatus === "RESOLVED" && (
                            <Loader2
                              className="size-3.5 animate-spin motion-reduce:animate-none"
                              aria-hidden="true"
                            />
                          )}
                          Resolve
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={actionsDisabled}
                          onClick={() => handleStatus(gap, "IGNORED")}
                          className="min-h-11 px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:min-h-9"
                        >
                          {busyStatus === "IGNORED" && (
                            <Loader2
                              className="size-3.5 animate-spin motion-reduce:animate-none"
                              aria-hidden="true"
                            />
                          )}
                          Ignore
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={actionsDisabled}
                        onClick={() => handleStatus(gap, "OPEN")}
                        className="min-h-11 px-3 text-xs font-medium text-foreground hover:bg-muted sm:min-h-9"
                      >
                        {busyStatus === "OPEN" && (
                          <Loader2
                            className="size-3.5 animate-spin motion-reduce:animate-none"
                            aria-hidden="true"
                          />
                        )}
                        Reopen
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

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
