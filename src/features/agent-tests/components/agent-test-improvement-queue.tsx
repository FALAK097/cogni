"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type {
  AgentTestExpectedOutcome,
  AgentTestImprovementStatus,
} from "@/features/agent-tests/input";
import {
  useAgentTestComparisons,
  useAgentTestImprovements,
  useCreateAgentTestImprovement,
  useReplayAgentTestComparison,
  useReviewAgentTestImprovement,
} from "@/hooks/query";

export type FailedAgentTestContext = {
  runId: string;
  caseId: string;
  title: string;
  prompt: string;
  expectedOutcome: AgentTestExpectedOutcome;
  expectedSourceIds: string[];
  sourceIds: string[];
  failedAt: string;
};

const filters: { status: AgentTestImprovementStatus; label: string }[] = [
  { status: "OPEN", label: "Open" },
  { status: "RESOLVED", label: "Resolved" },
  { status: "DISMISSED", label: "Dismissed" },
];

function formatExpectedOutcome(outcome: AgentTestExpectedOutcome) {
  if (outcome === "grounded_answer") return "Expected: grounded answer";
  if (outcome === "no_evidence") return "Expected: no evidence";
  return "Expected: human handoff";
}

export function AgentTestImprovementQueue({
  failedCases,
  unavailableFailureCount,
  canReview,
}: {
  failedCases: FailedAgentTestContext[];
  unavailableFailureCount: number;
  canReview: boolean;
}) {
  const [status, setStatus] = useState<AgentTestImprovementStatus>("OPEN");
  const [selectedFailure, setSelectedFailure] = useState<FailedAgentTestContext | null>(null);
  const [rationale, setRationale] = useState("");
  const [reviewNoteById, setReviewNoteById] = useState<Record<string, string>>({});
  const [requestKeyByImprovementId, setRequestKeyByImprovementId] = useState<
    Record<string, string>
  >({});
  const improvementsQuery = useAgentTestImprovements();
  const comparisonsQuery = useAgentTestComparisons();
  const createImprovement = useCreateAgentTestImprovement();
  const replayComparison = useReplayAgentTestComparison();
  const reviewImprovement = useReviewAgentTestImprovement();
  const [comparisonById, setComparisonById] = useState<
    Record<
      string,
      {
        comparison: {
          status: "PENDING" | "COMPLETE" | "ERROR";
          replayStatus: string | null;
          replayReferences: unknown;
        };
        answerText: string | null;
        replayed: boolean;
      }
    >
  >({});
  const items = (improvementsQuery.data?.items ?? []).filter((item) => item.status === status);
  const savedComparisonById = new Map<
    string,
    NonNullable<typeof comparisonsQuery.data>["comparisons"][number]
  >();
  for (const comparison of comparisonsQuery.data?.comparisons ?? []) {
    if (!savedComparisonById.has(comparison.improvementId)) {
      savedComparisonById.set(comparison.improvementId, comparison);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFailure) return;
    try {
      await createImprovement.mutateAsync({
        runId: selectedFailure.runId,
        caseId: selectedFailure.caseId,
        rationale,
      });
      setSelectedFailure(null);
      setRationale("");
    } catch {
      // Mutation error displayed below.
    }
  }

  return (
    <section
      aria-labelledby="agent-improvement-queue-heading"
      className="mt-8 space-y-5 border-t border-border pt-6"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h3 id="agent-improvement-queue-heading" className="text-sm font-semibold tracking-tight">
          Improvement queue
        </h3>
        <p className="text-xs text-muted-foreground tabular-nums">
          {failedCases.length} failed {failedCases.length === 1 ? "case" : "cases"}
          {unavailableFailureCount > 0 ? ` · ${unavailableFailureCount} without baseline` : ""}
        </p>
      </div>

      {canReview && failedCases.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Failed test runs</p>
          <div className="divide-y divide-border border-t border-border">
            {failedCases.map((failedCase) => (
              <div
                key={`${failedCase.runId}:${failedCase.caseId}`}
                className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium text-foreground">
                    {failedCase.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 break-words text-xs text-muted-foreground">
                    {failedCase.prompt}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                    {formatExpectedOutcome(failedCase.expectedOutcome)} ·{" "}
                    <time dateTime={failedCase.failedAt}>
                      {new Date(failedCase.failedAt).toLocaleString()}
                    </time>
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0 self-start sm:self-center"
                  onClick={() => setSelectedFailure(failedCase)}
                >
                  Propose improvement
                </Button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <fieldset className="flex flex-wrap gap-1.5">
        <legend className="sr-only">Review queue status</legend>
        {filters.map((filter) => (
          <Button
            key={filter.status}
            size="sm"
            variant={status === filter.status ? "secondary" : "ghost"}
            aria-pressed={status === filter.status}
            onClick={() => setStatus(filter.status)}
          >
            {filter.label}
          </Button>
        ))}
      </fieldset>

      {reviewImprovement.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {reviewImprovement.error.message}
        </p>
      ) : null}
      {replayComparison.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {replayComparison.error.message}
        </p>
      ) : null}

      {improvementsQuery.isError && improvementsQuery.data ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-destructive py-1 pl-3 text-sm text-destructive">
          <p>Review queue may be out of date.</p>
          <Button
            size="sm"
            variant="outline"
            disabled={improvementsQuery.isFetching}
            onClick={() => void improvementsQuery.refetch()}
          >
            {improvementsQuery.isFetching ? "Retrying…" : "Retry"}
          </Button>
        </div>
      ) : null}

      {improvementsQuery.isLoading ? (
        <p className="py-4 text-sm text-muted-foreground" aria-live="polite">
          Loading review queue…
        </p>
      ) : improvementsQuery.isError && !improvementsQuery.data ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-destructive py-1 pl-3 text-sm text-destructive">
          <p>Couldn&apos;t load review queue.</p>
          <Button
            size="sm"
            variant="outline"
            disabled={improvementsQuery.isFetching}
            onClick={() => void improvementsQuery.refetch()}
          >
            {improvementsQuery.isFetching ? "Retrying…" : "Retry"}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">
          {status === "OPEN" ? "No open review items." : `No ${status.toLowerCase()} items.`}
        </p>
      ) : (
        <div className="divide-y divide-border border-t border-border">
          {items.map((item) => {
            const activeComparisonStatus =
              comparisonById[item.id]?.comparison.status ??
              savedComparisonById.get(item.id)?.status;
            const activeReplayStatus =
              comparisonById[item.id]?.comparison.replayStatus ??
              savedComparisonById.get(item.id)?.replayStatus;
            const transientAnswer = comparisonById[item.id]?.answerText;

            return (
              <article key={item.id} className="py-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <p className="break-words text-sm font-semibold text-foreground">
                        {item.caseSnapshot.title}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                        {item.caseSnapshot.prompt}
                      </p>
                    </div>

                    <p className="text-xs text-foreground">
                      <span className="font-medium">Rationale:</span> {item.rationale}
                    </p>

                    {item.reviewNote ? (
                      <p className="whitespace-pre-wrap break-words text-xs text-muted-foreground">
                        Note: {item.reviewNote}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                      <span>{formatExpectedOutcome(item.caseSnapshot.expectedOutcome)}</span>
                      <span>
                        Added{" "}
                        <time dateTime={item.createdAt}>
                          {new Date(item.createdAt).toLocaleString()}
                        </time>
                      </span>
                      {item.reviewedAt ? (
                        <span>
                          Reviewed{" "}
                          <time dateTime={item.reviewedAt}>
                            {new Date(item.reviewedAt).toLocaleString()}
                          </time>
                        </span>
                      ) : null}
                    </div>

                    <details className="text-xs">
                      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                        Technical details
                      </summary>
                      <dl className="mt-2 grid gap-2 border-l-2 border-border pl-3 text-xs sm:grid-cols-2">
                        <div>
                          <dt className="font-medium text-foreground">Model</dt>
                          <dd className="text-muted-foreground">
                            {item.evaluationReferences.modelProvider} ·{" "}
                            {item.evaluationReferences.modelName}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-medium text-foreground">Expected sources</dt>
                          <dd className="break-all font-mono text-[11px] text-muted-foreground">
                            {item.caseSnapshot.expectedSourceIds.length
                              ? item.caseSnapshot.expectedSourceIds.join(", ")
                              : "None"}
                          </dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="font-medium text-foreground">Fingerprint</dt>
                          <dd className="break-all font-mono text-[11px] text-muted-foreground">
                            {item.evaluationReferences.configFingerprint}
                          </dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="font-medium text-foreground">Source revisions</dt>
                          <dd className="text-muted-foreground">
                            {item.evaluationReferences.sources.length ? (
                              <ul className="mt-1 space-y-0.5 font-mono text-[11px]">
                                {item.evaluationReferences.sources.map((source, index) => (
                                  <li
                                    key={`${source.documentId}:${source.revisionId ?? "current"}:${index}`}
                                    className="break-all"
                                  >
                                    {source.documentId} ·{" "}
                                    {source.revisionId
                                      ? `rev ${source.revisionNumber} (${source.revisionId})`
                                      : "unversioned"}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              "None"
                            )}
                          </dd>
                        </div>
                      </dl>
                    </details>

                    {canReview ? (
                      <div className="space-y-2 border-l-2 border-border pl-3 pt-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-foreground">
                            Draft replay check
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={replayComparison.isPending}
                            onClick={async () => {
                              const idempotencyKey =
                                requestKeyByImprovementId[item.id] ?? crypto.randomUUID();
                              setRequestKeyByImprovementId((current) => ({
                                ...current,
                                [item.id]: idempotencyKey,
                              }));
                              try {
                                const result = await replayComparison.mutateAsync({
                                  improvementId: item.id,
                                  idempotencyKey,
                                });
                                setComparisonById((current) => ({
                                  ...current,
                                  [item.id]: result,
                                }));
                                setRequestKeyByImprovementId((current) => {
                                  const next = { ...current };
                                  delete next[item.id];
                                  return next;
                                });
                              } catch {
                                // Shown above.
                              }
                            }}
                          >
                            {replayComparison.isPending ? "Replaying…" : "Replay"}
                          </Button>
                        </div>

                        {activeComparisonStatus === "COMPLETE" ? (
                          <div className="space-y-1.5 text-xs" aria-live="polite">
                            <p className="font-medium text-foreground">
                              Baseline: mismatch · Draft replay: {activeReplayStatus}
                            </p>
                            {transientAnswer ? (
                              <p className="whitespace-pre-wrap break-words text-muted-foreground">
                                {transientAnswer}
                              </p>
                            ) : null}
                          </div>
                        ) : activeComparisonStatus === "PENDING" ? (
                          <output className="block text-xs text-muted-foreground">
                            Replay in progress…
                          </output>
                        ) : activeComparisonStatus === "ERROR" ? (
                          <output className="block text-xs text-destructive" role="alert">
                            Replay failed.
                          </output>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {canReview && item.status === "OPEN" ? (
                    <div className="flex w-full shrink-0 flex-col gap-2 sm:w-48">
                      <Textarea
                        aria-label={`Review note for ${item.caseSnapshot.title}`}
                        value={reviewNoteById[item.id] ?? ""}
                        onChange={(event) =>
                          setReviewNoteById((current) => ({
                            ...current,
                            [item.id]: event.target.value,
                          }))
                        }
                        placeholder="Optional review note"
                        maxLength={2_000}
                        rows={2}
                      />
                      <Button
                        size="sm"
                        disabled={reviewImprovement.isPending}
                        onClick={() =>
                          reviewImprovement.mutate({
                            id: item.id,
                            status: "RESOLVED",
                            reviewNote: reviewNoteById[item.id]?.trim() || null,
                          })
                        }
                      >
                        Resolve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={reviewImprovement.isPending}
                        onClick={() =>
                          reviewImprovement.mutate({
                            id: item.id,
                            status: "DISMISSED",
                            reviewNote: reviewNoteById[item.id]?.trim() || null,
                          })
                        }
                      >
                        Dismiss
                      </Button>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Dialog
        open={selectedFailure !== null}
        onOpenChange={(open) => {
          if (!open && !createImprovement.isPending) {
            setSelectedFailure(null);
            setRationale("");
          }
        }}
      >
        <DialogContent>
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>Propose improvement</DialogTitle>
            </DialogHeader>
            {selectedFailure ? (
              <div className="mt-4 border-l-2 border-border pl-3">
                <p className="text-sm font-medium">{selectedFailure.title}</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">
                  {selectedFailure.prompt}
                </p>
              </div>
            ) : null}
            <label className="mt-4 block text-sm font-medium" htmlFor="improvement-rationale">
              Investigation notes
            </label>
            <Textarea
              id="improvement-rationale"
              className="mt-2 min-h-28"
              value={rationale}
              onChange={(event) => setRationale(event.target.value)}
              placeholder="What should be investigated or improved?"
              maxLength={2_000}
              required
            />
            {createImprovement.isError ? (
              <p className="mt-2 text-sm text-destructive" role="alert">
                {createImprovement.error.message}
              </p>
            ) : null}
            <DialogFooter className="mt-4 flex-col-reverse sm:flex-row">
              <Button
                type="button"
                variant="outline"
                disabled={createImprovement.isPending}
                onClick={() => setSelectedFailure(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!rationale.trim() || createImprovement.isPending}>
                {createImprovement.isPending ? "Adding…" : "Add to queue"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
