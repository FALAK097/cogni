"use client";

import { useCallback, useState } from "react";

import { getAgentTestSuiteVersion } from "@/features/agent-tests/input";
import { runAgentTestSuite, type AgentTestSuiteResult } from "@/features/agent-tests/run-suite";
import {
  useRecordAgentTestPublishCheckResults,
  useRecordAgentTestRun,
  useStartAgentTestPublishCheck,
  type AgentTestCase,
} from "@/hooks/query";
import type { WidgetPreviewEvidence } from "./widget-test-panel";

type TryPreviewPrompt = (
  prompt: string,
  binding?: { runId: string; caseId: string },
  options?: { openMobilePreview?: boolean },
) => Promise<WidgetPreviewEvidence | null>;

export function useAgentPublishCheck({
  canManage,
  savedCases,
  tryPreviewPrompt,
  resetPreview,
  onPublishCheckComplete,
  onPublishedReady,
  onVerifyFailed,
  getDraftEditGeneration,
  isIndividualPromptPending,
}: {
  canManage: boolean;
  savedCases: AgentTestCase[];
  tryPreviewPrompt: TryPreviewPrompt;
  resetPreview: () => Promise<boolean>;
  onPublishCheckComplete: (checkId: string | null) => void;
  onPublishedReady?: (checkId: string) => Promise<void>;
  onVerifyFailed?: () => void;
  getDraftEditGeneration: () => number;
  isIndividualPromptPending: boolean;
}) {
  const [tryError, setTryError] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<{
    index: number;
    total: number;
    title: string;
  } | null>(null);
  const [batchResults, setBatchResults] = useState<Record<string, AgentTestSuiteResult>>({});
  const [baselineBatchResults, setBaselineBatchResults] = useState<
    Record<string, AgentTestSuiteResult>
  >({});
  const [publishCheckStage, setPublishCheckStage] = useState<string | null>(null);
  const [publishCheckMessage, setPublishCheckMessage] = useState<string | null>(null);
  const [publishBaselineAvailable, setPublishBaselineAvailable] = useState<boolean | null>(null);

  const recordRun = useRecordAgentTestRun();
  const startPublishCheck = useStartAgentTestPublishCheck();
  const recordPublishCheck = useRecordAgentTestPublishCheckResults();

  const isPublishCheckBusy =
    publishCheckStage !== null || startPublishCheck.isPending || recordPublishCheck.isPending;

  const clearSuiteResults = useCallback(() => {
    setBatchResults({});
    setBaselineBatchResults({});
    setPublishCheckMessage(null);
    setPublishBaselineAvailable(null);
  }, []);

  const runAllCases = useCallback(async () => {
    if (
      savedCases.length === 0 ||
      batchProgress !== null ||
      recordRun.isPending ||
      isPublishCheckBusy
    ) {
      return;
    }
    setTryError(null);
    clearSuiteResults();
    const runId = crypto.randomUUID();
    const results = await runAgentTestSuite(savedCases, {
      resetPreview,
      runPrompt: (testCase) =>
        tryPreviewPrompt(
          testCase.prompt,
          { runId, caseId: testCase.id },
          { openMobilePreview: false },
        ),
      onCaseStart: (testCase, index) =>
        setBatchProgress({ index: index + 1, total: savedCases.length, title: testCase.title }),
      onResult: (result) => setBatchResults((current) => ({ ...current, [result.id]: result })),
    });
    setBatchProgress(null);

    let historyError: string | null = null;
    if (canManage && results.length > 0) {
      try {
        await recordRun.mutateAsync({
          runId,
          suiteVersion: getAgentTestSuiteVersion(savedCases),
          results: results.map(({ id, status, evidence }) => ({
            id,
            status,
            ...(evidence?.modelProvider ? { modelProvider: evidence.modelProvider } : {}),
            ...(evidence?.modelName ? { modelName: evidence.modelName } : {}),
            ...(evidence?.configFingerprint
              ? { configFingerprint: evidence.configFingerprint }
              : {}),
            ...(evidence?.signedEvidence ? { signedEvidence: evidence.signedEvidence } : {}),
            ...(evidence
              ? {
                  sources: (evidence.sources ?? []).flatMap((source) =>
                    source.documentId
                      ? [
                          {
                            documentId: source.documentId,
                            revisionId: source.revisionId ?? null,
                            revisionNumber: source.revisionNumber ?? null,
                          },
                        ]
                      : [],
                  ),
                }
              : {}),
          })),
        });
      } catch {
        historyError =
          "Tests finished, but the run summary couldn’t be saved to Insights. Run again to retry.";
      }
    }

    if (results.some((result) => result.status === "error" || result.status === "not_run")) {
      setTryError(
        [
          "Some tests couldn’t complete in the preview.",
          ...(historyError ? [historyError] : []),
        ].join(" "),
      );
    } else if (historyError) {
      setTryError(historyError);
    }
  }, [
    batchProgress,
    canManage,
    clearSuiteResults,
    isPublishCheckBusy,
    recordRun,
    resetPreview,
    savedCases,
    tryPreviewPrompt,
  ]);

  const compareSuiteForPublish = useCallback(
    async ({ autoPublish = false }: { autoPublish?: boolean } = {}) => {
      if (
        savedCases.length === 0 ||
        batchProgress !== null ||
        isPublishCheckBusy ||
        isIndividualPromptPending
      ) {
        return false;
      }
      const draftEditGeneration = getDraftEditGeneration();
      onPublishCheckComplete(null);
      setTryError(null);
      clearSuiteResults();

      try {
        const check = await startPublishCheck.mutateAsync();
        setPublishBaselineAvailable(check.baselineRequired);

        const runVariant = async (variant: "baseline" | "draft") => {
          setPublishCheckStage(variant === "baseline" ? "Checking live agent" : "Checking draft");
          const results = await runAgentTestSuite(savedCases, {
            resetPreview,
            runPrompt: (testCase) =>
              tryPreviewPrompt(
                testCase.prompt,
                { runId: check.id, caseId: testCase.id },
                { openMobilePreview: false },
              ),
            onCaseStart: (testCase, index) =>
              setBatchProgress({
                index: index + 1,
                total: savedCases.length,
                title: testCase.title,
              }),
            onResult: (result) => {
              if (variant === "baseline") {
                setBaselineBatchResults((current) => ({ ...current, [result.id]: result }));
              } else {
                setBatchResults((current) => ({ ...current, [result.id]: result }));
              }
            },
          });
          setBatchProgress(null);

          if (
            results.some(
              (result) =>
                result.status === "error" ||
                result.status === "not_run" ||
                !result.evidence?.signedEvidence,
            )
          ) {
            throw new Error("Every saved test must complete in the preview before publishing.");
          }

          await recordPublishCheck.mutateAsync({
            checkId: check.id,
            variant,
            results: results.map(({ id, status, evidence }) => ({
              id,
              status,
              ...(evidence?.signedEvidence ? { signedEvidence: evidence.signedEvidence } : {}),
            })),
          });
          return results;
        };

        if (check.baselineRequired) await runVariant("baseline");
        const draftResults = await runVariant("draft");
        if (getDraftEditGeneration() !== draftEditGeneration) {
          onPublishCheckComplete(null);
          setPublishCheckStage(null);
          setTryError(
            "Agent settings changed while tests were running. Save them, then run Test & publish again.",
          );
          onVerifyFailed?.();
          return false;
        }
        const passed = draftResults.filter((result) => result.status === "passed").length;
        const allPassed = passed === savedCases.length;
        onPublishCheckComplete(allPassed ? check.id : null);
        setPublishCheckStage(null);

        if (allPassed) {
          setPublishCheckMessage(`${passed}/${savedCases.length} tests passed.`);
          if (autoPublish && onPublishedReady) {
            await onPublishedReady(check.id);
          }
          return true;
        }

        setPublishCheckMessage(
          `${passed}/${savedCases.length} tests passed. Resolve failing tests before publishing.`,
        );
        onVerifyFailed?.();
        return false;
      } catch (error) {
        setBatchProgress(null);
        setPublishCheckStage(null);
        setTryError(
          error instanceof Error ? error.message : "Couldn't verify the saved test suite.",
        );
        onVerifyFailed?.();
        return false;
      }
    },
    [
      batchProgress,
      clearSuiteResults,
      getDraftEditGeneration,
      isPublishCheckBusy,
      isIndividualPromptPending,
      onPublishCheckComplete,
      onPublishedReady,
      onVerifyFailed,
      recordPublishCheck,
      resetPreview,
      savedCases,
      startPublishCheck,
      tryPreviewPrompt,
    ],
  );

  return {
    tryError,
    setTryError,
    batchProgress,
    batchResults,
    baselineBatchResults,
    publishCheckStage,
    publishCheckMessage,
    publishBaselineAvailable,
    isPublishCheckBusy,
    isRecordingRun: recordRun.isPending,
    clearSuiteResults,
    runAllCases,
    compareSuiteForPublish,
  };
}
