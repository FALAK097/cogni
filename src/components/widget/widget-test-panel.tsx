import { useState, type FormEvent } from "react";

import { BookOpen, CheckCircle2, ExternalLink, MoreVertical, Play, Plus } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useKnowledgeBaseSources } from "@/hooks/query/use-knowledge-base";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { AgentTestSuiteResult } from "@/features/agent-tests/run-suite";
import {
  useAgentTestCases,
  useDeleteAgentTestCase,
  useSaveAgentTestCase,
  type AgentTestCase,
} from "@/hooks/query";
import {
  matchesAgentTestOutcome,
  type AgentTestExpectedOutcome,
} from "@/features/agent-tests/input";
import { runAgentTestCase } from "@/features/agent-tests/run-case";

export type WidgetPreviewEvidence = {
  runId?: string;
  caseId?: string;
  outcome: "answer" | "handoff" | "error";
  grounded: boolean;
  modelProvider?: "OPENAI" | "GOOGLE";
  modelName?: string;
  configFingerprint?: string;
  signedEvidence?: string;
  sources: {
    documentId?: string;
    title: string;
    revisionId?: string | null;
    revisionNumber?: number | null;
  }[];
  prompt?: string;
};

function publishResultLabel(status: AgentTestSuiteResult["status"] | undefined) {
  if (status === "passed") return "Passed";
  if (status === "mismatch") return "Mismatch";
  if (status === "error") return "Error";
  if (status === "not_run") return "Not run";
  return "Unavailable";
}

function getHandoffTerms(value: string) {
  return value
    .split(/[\n,]+/)
    .map((term) => term.trim())
    .filter(Boolean);
}

function WidgetTestResult({
  evidence,
  error,
  retryPrompt,
  retryLabel,
  busy,
  onRetry,
}: {
  evidence: WidgetPreviewEvidence | null;
  error: string | null;
  retryPrompt: string | null;
  retryLabel: string;
  busy: boolean;
  onRetry: (prompt: string) => void;
}) {
  if (!evidence && !error) return null;

  return (
    <div className="space-y-4 border-b border-border pb-6">
      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-destructive py-1 pl-3"
        >
          <p className="min-w-0 flex-1 text-sm text-destructive">{error}</p>
          {retryPrompt ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              disabled={busy}
              onClick={() => onRetry(retryPrompt)}
            >
              {retryLabel}
            </Button>
          ) : null}
        </div>
      ) : null}

      {evidence ? (
        <section
          aria-labelledby="preview-evidence-heading"
          aria-live="polite"
          className="space-y-3"
        >
          <h3 id="preview-evidence-heading" className="text-sm font-semibold text-foreground">
            Latest response
          </h3>
          {evidence.outcome === "handoff" ? (
            <p className="text-sm text-foreground">Handoff triggered</p>
          ) : evidence.outcome === "error" ? (
            <div className="space-y-2 border-l-2 border-destructive py-1 pl-3">
              <p className="text-sm text-destructive">Preview request failed.</p>
              {evidence.prompt ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => onRetry(evidence.prompt ?? "")}
                >
                  Retry
                </Button>
              ) : null}
            </div>
          ) : evidence.grounded && evidence.sources.length > 0 ? (
            <div className="space-y-2">
              <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
                Grounded ({evidence.sources.length})
              </p>
              <ul className="divide-y divide-border">
                {evidence.sources.map((source) => (
                  <li
                    key={source.documentId ?? source.title}
                    className="flex items-center justify-between gap-2 py-2 text-xs text-muted-foreground"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <BookOpen className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate font-medium text-foreground">{source.title}</span>
                    </div>
                    <a
                      href="#knowledge"
                      className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                    >
                      <span>Inspect</span>
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No matching source found</p>
          )}
        </section>
      ) : null}
    </div>
  );
}

export function WidgetTestPanel({
  escalationKeywords,
  suggestions,
  evidence,
  sendingPrompt,
  canManage,
  onTryPrompt,
  onResetPreview,
  onPublishCheckComplete,
  tryError,
  setTryError,
  batchProgress,
  batchResults,
  baselineBatchResults,
  publishCheckStage,
  publishCheckMessage,
  publishBaselineAvailable,
  isPublishCheckBusy,
  isRecordingRun,
  onClearSuiteResults,
  onRunAllCases,
}: {
  escalationKeywords: string;
  suggestions: string[];
  evidence: WidgetPreviewEvidence | null;
  sendingPrompt: string | null;
  canManage: boolean;
  onTryPrompt: (
    prompt: string,
    binding?: { runId: string; caseId: string },
  ) => Promise<WidgetPreviewEvidence | null>;
  onResetPreview: () => Promise<boolean>;
  onPublishCheckComplete: (checkId: string | null) => void;
  tryError: string | null;
  setTryError: (value: string | null) => void;
  batchProgress: { index: number; total: number; title: string } | null;
  batchResults: Record<string, AgentTestSuiteResult>;
  baselineBatchResults: Record<string, AgentTestSuiteResult>;
  publishCheckStage: string | null;
  publishCheckMessage: string | null;
  publishBaselineAvailable: boolean | null;
  isPublishCheckBusy: boolean;
  isRecordingRun: boolean;
  onClearSuiteResults: () => void;
  onRunAllCases: () => Promise<void>;
}) {
  const [retryPrompt, setRetryPrompt] = useState<string | null>(null);
  const [retryCase, setRetryCase] = useState<AgentTestCase | null>(null);
  const [editingCase, setEditingCase] = useState<AgentTestCase | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [expectedOutcome, setExpectedOutcome] =
    useState<AgentTestExpectedOutcome>("grounded_answer");
  const [expectedSourceIds, setExpectedSourceIds] = useState<string[]>([]);
  const sourcesQuery = useKnowledgeBaseSources(null, { enabled: showForm });
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
  const [resettingCaseId, setResettingCaseId] = useState<string | null>(null);

  const casesQuery = useAgentTestCases();
  const saveCase = useSaveAgentTestCase();
  const deleteCase = useDeleteAgentTestCase();

  const visibleTerms = getHandoffTerms(escalationKeywords).slice(0, 5);
  const visibleSuggestions = [...new Set(suggestions.map((suggestion) => suggestion.trim()))]
    .filter((suggestion) => suggestion.length > 0 && suggestion.length <= 500)
    .slice(0, 3);

  const isBusy =
    sendingPrompt !== null ||
    resettingCaseId !== null ||
    batchProgress !== null ||
    isRecordingRun ||
    isPublishCheckBusy;

  const tryPrompt = async (nextPrompt: string) => {
    if (isBusy) return null;
    setTryError(null);
    setRetryCase(null);
    setRetryPrompt(nextPrompt);
    try {
      const previewEvidence = await onTryPrompt(nextPrompt);
      if (!previewEvidence) {
        setTryError("Preview request failed. Retry and try again.");
      } else {
        setRetryPrompt(null);
      }
      return previewEvidence;
    } catch {
      setTryError("Preview request failed. Retry and try again.");
      return null;
    }
  };

  const openCreate = () => {
    setEditingCase(null);
    setTitle("");
    setPrompt("");
    setExpectedOutcome("grounded_answer");
    setExpectedSourceIds([]);
    setShowForm(true);
  };

  const openEdit = (testCase: AgentTestCase) => {
    setEditingCase(testCase);
    setTitle(testCase.title);
    setPrompt(testCase.prompt);
    setExpectedOutcome(testCase.expectedOutcome);
    setExpectedSourceIds(testCase.expectedSourceIds ?? []);
    setShowForm(true);
  };

  const runCase = async (testCase: AgentTestCase) => {
    if (isBusy) return;
    setTryError(null);
    onClearSuiteResults();
    setActiveCaseId(testCase.id);
    setRetryCase(testCase);
    setRetryPrompt(testCase.prompt);
    setResettingCaseId(testCase.id);
    const result = await runAgentTestCase({
      resetPreview: onResetPreview,
      runPrompt: () => onTryPrompt(testCase.prompt),
      isErrorResult: (previewEvidence) => previewEvidence.outcome === "error",
    });
    setResettingCaseId(null);
    if (result.status !== "completed") {
      setTryError(
        result.status === "reset_failed"
          ? "Preview reset failed. Try again."
          : "Test failed to complete. Try again.",
      );
      setActiveCaseId(null);
      return;
    }
    setRetryCase(null);
    setRetryPrompt(null);
  };

  const submitCase = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await saveCase.mutateAsync({
        ...(editingCase ? { id: editingCase.id } : {}),
        title,
        prompt,
        expectedOutcome,
        expectedSourceIds: expectedOutcome === "grounded_answer" ? expectedSourceIds : [],
      });
      onPublishCheckComplete(null);
      setShowForm(false);
      setTryError(null);
    } catch (error) {
      setTryError(error instanceof Error ? error.message : "Couldn't save this test.");
    }
  };

  const quickPrompts = [
    ...visibleSuggestions.map((label) => ({
      key: `s:${label}`,
      label,
      kind: "suggestion" as const,
    })),
    ...visibleTerms.map((label) => ({ key: `h:${label}`, label, kind: "handoff" as const })),
  ];

  const batchList = Object.values(batchResults);

  return (
    <div className="space-y-6">
      {quickPrompts.length > 0 ? (
        <section aria-label="Quick prompts" className="space-y-3 border-b border-border pb-6">
          <h3 className="text-sm font-semibold text-foreground">Quick prompts</h3>
          <div className="flex flex-wrap gap-2">
            {quickPrompts.map((item) => (
              <Button
                key={item.key}
                type="button"
                variant="outline"
                size="sm"
                className="h-auto min-h-8 max-w-full whitespace-normal rounded-full px-3 py-1.5 text-left text-xs font-normal"
                onClick={() => void tryPrompt(item.label)}
                disabled={isBusy}
              >
                <span className="truncate">
                  {sendingPrompt === item.label ? "Sending…" : item.label}
                </span>
              </Button>
            ))}
          </div>
        </section>
      ) : null}

      <WidgetTestResult
        evidence={evidence}
        error={tryError}
        retryPrompt={retryPrompt}
        retryLabel={retryCase ? "Retry test" : "Retry"}
        busy={isBusy}
        onRetry={(nextPrompt) => void (retryCase ? runCase(retryCase) : tryPrompt(nextPrompt))}
      />

      {sendingPrompt ? (
        <output
          className="flex items-center gap-2 text-xs text-muted-foreground"
          aria-live="polite"
        >
          <span className="size-2 rounded-full bg-primary motion-safe:animate-pulse" />
          Running preview…
        </output>
      ) : null}

      <section aria-labelledby="saved-tests-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="saved-tests-heading" className="text-sm font-semibold text-foreground">
            Saved tests
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {canManage && (casesQuery.data?.cases.length ?? 0) > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1.5"
                onClick={() => {
                  setRetryCase(null);
                  setRetryPrompt(null);
                  void onRunAllCases();
                }}
                disabled={isBusy}
              >
                <Play className="size-3.5" aria-hidden="true" />
                {isRecordingRun ? "Saving…" : isPublishCheckBusy ? "Checking…" : "Run suite"}
              </Button>
            ) : null}
            {canManage ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1.5"
                onClick={openCreate}
                disabled={isBusy}
              >
                <Plus className="size-3.5" aria-hidden="true" /> Add test
              </Button>
            ) : null}
          </div>
        </div>

        {publishCheckMessage ? (
          <output aria-live="polite" className="block text-xs text-muted-foreground tabular-nums">
            {publishCheckMessage}
          </output>
        ) : null}

        {casesQuery.isLoading ? (
          <output
            aria-busy="true"
            aria-label="Loading saved tests"
            className="block divide-y divide-border"
          >
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="space-y-2 py-4">
                <Skeleton className="h-4 w-40 max-w-[70%]" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            ))}
          </output>
        ) : null}

        {casesQuery.isError ? (
          <div
            role={casesQuery.data ? undefined : "alert"}
            aria-live={casesQuery.data ? "polite" : undefined}
            className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-destructive py-1 pl-3 text-sm"
          >
            <p className="text-destructive">
              {casesQuery.data
                ? "Couldn’t refresh saved tests."
                : "Saved tests could not be loaded."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void casesQuery.refetch()}
              disabled={casesQuery.isFetching}
            >
              {casesQuery.isFetching ? "Retrying…" : "Retry"}
            </Button>
          </div>
        ) : null}

        {casesQuery.data?.cases.length === 0 ? (
          <EmptyState
            mode="inline"
            title="No saved tests yet"
            className="min-h-[104px] py-4"
            description={
              canManage
                ? "Add a test case to verify responses before publishing."
                : "Workspace owners can manage saved tests."
            }
          />
        ) : null}

        {batchProgress ? (
          <p className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
            {publishCheckStage ? `${publishCheckStage} · ` : ""}Running {batchProgress.index}/
            {batchProgress.total}: {batchProgress.title}
          </p>
        ) : null}

        {batchList.length > 0 && !batchProgress ? (
          <p className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
            {batchList.filter((r) => r.status === "passed").length} passed ·{" "}
            {batchList.filter((r) => r.status === "mismatch").length} need review ·{" "}
            {batchList.filter((r) => r.status === "error").length} failed
            {batchList.filter((r) => r.status === "not_run").length > 0
              ? ` · ${batchList.filter((r) => r.status === "not_run").length} not run`
              : ""}
          </p>
        ) : null}

        <ul className="divide-y divide-border">
          {casesQuery.data?.cases.map((testCase) => {
            const outcomeLabel =
              testCase.expectedOutcome === "grounded_answer"
                ? "Grounded answer"
                : testCase.expectedOutcome === "no_evidence"
                  ? "No evidence"
                  : "Human handoff";
            const suiteResult = batchResults[testCase.id];
            const evaluated =
              suiteResult?.evidence ??
              (activeCaseId === testCase.id && evidence && evidence.prompt === testCase.prompt
                ? evidence
                : null);
            const passed = evaluated
              ? matchesAgentTestOutcome(
                  testCase.expectedOutcome,
                  evaluated,
                  testCase.expectedSourceIds ?? [],
                )
              : false;
            return (
              <li key={testCase.id} className="py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-foreground">
                      {testCase.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                      {outcomeLabel}
                      {testCase.expectedSourceIds.length > 0
                        ? ` · ${testCase.expectedSourceIds.length} ${testCase.expectedSourceIds.length === 1 ? "source" : "sources"}`
                        : ""}
                    </p>
                    <p className="mt-1.5 line-clamp-2 break-words text-sm text-muted-foreground">
                      {testCase.prompt}
                    </p>
                    {publishCheckMessage ? (
                      <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                        Live:{" "}
                        {publishBaselineAvailable
                          ? publishResultLabel(baselineBatchResults[testCase.id]?.status)
                          : "None"}
                        {" · "}Draft: {publishResultLabel(batchResults[testCase.id]?.status)}
                      </p>
                    ) : null}
                    {suiteResult?.status === "not_run" ? (
                      <p className="mt-1.5 text-xs text-muted-foreground">Not run</p>
                    ) : suiteResult?.status === "error" && !evaluated ? (
                      <p className="mt-1.5 text-xs font-medium text-destructive">Failed</p>
                    ) : evaluated ? (
                      <p
                        className={`mt-1.5 text-xs font-medium ${
                          evaluated.outcome === "error"
                            ? "text-destructive"
                            : passed
                              ? "text-success"
                              : "text-destructive"
                        }`}
                      >
                        {evaluated.outcome === "error"
                          ? "Failed"
                          : passed
                            ? "Passed"
                            : "Needs review"}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Run ${testCase.title}`}
                      disabled={isBusy}
                      onClick={() => void runCase(testCase)}
                    >
                      {resettingCaseId === testCase.id ? (
                        "…"
                      ) : (
                        <Play className="size-4" aria-hidden="true" />
                      )}
                    </Button>
                    {canManage ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              aria-label={`More actions for ${testCase.title}`}
                              disabled={isBusy || deleteCase.isPending}
                            />
                          }
                        >
                          <MoreVertical className="size-4" aria-hidden="true" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEdit(testCase)}>
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() =>
                              void deleteCase
                                .mutateAsync(testCase.id)
                                .then(() => onPublishCheckComplete(null))
                                .catch((error: unknown) =>
                                  setTryError(
                                    error instanceof Error
                                      ? error.message
                                      : "Couldn't delete this test.",
                                  ),
                                )
                            }
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {showForm ? (
          <form
            className="space-y-4 border-t border-border pt-4"
            onSubmit={(event) => void submitCase(event)}
          >
            <div className="space-y-1.5">
              <Label htmlFor="agent-test-title" className="text-sm font-medium">
                Test name
              </Label>
              <Input
                id="agent-test-title"
                maxLength={80}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                placeholder="Billing question"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="agent-test-prompt" className="text-sm font-medium">
                Prompt
              </Label>
              <Textarea
                id="agent-test-prompt"
                maxLength={1_000}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                required
                placeholder="How do I update my billing details?"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="agent-test-expected-outcome" className="text-sm font-medium">
                Expected result
              </Label>
              <Select
                value={expectedOutcome}
                onValueChange={(value) => {
                  if (
                    value === "grounded_answer" ||
                    value === "no_evidence" ||
                    value === "human_handoff"
                  ) {
                    setExpectedOutcome(value);
                  }
                }}
              >
                <SelectTrigger id="agent-test-expected-outcome" className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="grounded_answer">Grounded answer</SelectItem>
                  <SelectItem value="no_evidence">No evidence</SelectItem>
                  <SelectItem value="human_handoff">Human handoff</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {expectedOutcome === "grounded_answer" ? (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Required sources (optional)</legend>
                {sourcesQuery.isLoading ? (
                  <output className="text-xs text-muted-foreground">Loading sources…</output>
                ) : null}
                {sourcesQuery.isError ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center gap-2 text-xs text-destructive"
                  >
                    <span>Sources couldn’t be loaded.</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void sourcesQuery.refetch()}
                      disabled={sourcesQuery.isFetching}
                    >
                      Retry
                    </Button>
                  </div>
                ) : null}
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-input p-2">
                  {(sourcesQuery.data?.sources ?? [])
                    .filter((source) => source.status === "ready")
                    .map((source) => (
                      <label key={source.id} className="flex min-h-9 items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={expectedSourceIds.includes(source.id)}
                          disabled={
                            !expectedSourceIds.includes(source.id) && expectedSourceIds.length >= 4
                          }
                          onChange={(event) =>
                            setExpectedSourceIds((ids) =>
                              event.target.checked
                                ? [...ids, source.id]
                                : ids.filter((id) => id !== source.id),
                            )
                          }
                          className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        />
                        <span className="break-words">{source.displayName}</span>
                      </label>
                    ))}
                  {sourcesQuery.isSuccess &&
                  !sourcesQuery.data.sources.some((source) => source.status === "ready") ? (
                    <p className="text-xs text-muted-foreground">No ready sources yet.</p>
                  ) : null}
                  {expectedSourceIds
                    .filter(
                      (id) =>
                        sourcesQuery.isSuccess &&
                        !sourcesQuery.data.sources.some(
                          (source) => source.id === id && source.status === "ready",
                        ),
                    )
                    .map((id) => (
                      <label
                        key={id}
                        className="flex min-h-9 items-center gap-2 text-sm text-muted-foreground"
                      >
                        <input
                          type="checkbox"
                          checked
                          onChange={() =>
                            setExpectedSourceIds((ids) => ids.filter((value) => value !== id))
                          }
                          className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        />
                        <span>Unavailable source</span>
                      </label>
                    ))}
                </div>
              </fieldset>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saveCase.isPending}>
                {saveCase.isPending ? "Saving…" : editingCase ? "Save changes" : "Save"}
              </Button>
            </div>
          </form>
        ) : null}
      </section>
    </div>
  );
}
