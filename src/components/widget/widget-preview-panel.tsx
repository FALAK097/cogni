"use client";

import { useEffect, useRef, useState } from "react";

import { BotMessageSquare, MessageCircle, RefreshCw } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { WidgetLiveWidgetPreview, type WidgetLivePreviewConfig } from "./widget-live-preview";
import type { WidgetPreviewEvidence } from "./widget-test-panel";

type PreviewMode = "widget" | "full-chat";
const PREVIEW_EVIDENCE_EVENT = "cogni:widget-preview-evidence";

export function isPreviewEvidence(value: unknown): value is WidgetPreviewEvidence {
  if (typeof value !== "object" || value === null) return false;
  const evidence = value as Record<string, unknown>;
  if (
    (evidence.outcome !== "answer" &&
      evidence.outcome !== "handoff" &&
      evidence.outcome !== "error") ||
    typeof evidence.grounded !== "boolean" ||
    !Array.isArray(evidence.sources)
  ) {
    return false;
  }

  if (
    (evidence.runId === undefined) !== (evidence.caseId === undefined) ||
    (evidence.modelProvider !== undefined &&
      evidence.modelProvider !== "OPENAI" &&
      evidence.modelProvider !== "GOOGLE") ||
    (evidence.modelName !== undefined &&
      (typeof evidence.modelName !== "string" || evidence.modelName.length > 120)) ||
    (evidence.configFingerprint !== undefined &&
      (typeof evidence.configFingerprint !== "string" ||
        !/^[a-f0-9]{64}$/.test(evidence.configFingerprint))) ||
    (evidence.signedEvidence !== undefined &&
      (typeof evidence.signedEvidence !== "string" || evidence.signedEvidence.length > 8_000)) ||
    (evidence.runId !== undefined &&
      (typeof evidence.runId !== "string" || !/^[0-9a-f-]{36}$/i.test(evidence.runId))) ||
    (evidence.caseId !== undefined &&
      (typeof evidence.caseId !== "string" || !/^[0-9a-f-]{36}$/i.test(evidence.caseId))) ||
    (evidence.runId !== undefined && typeof evidence.signedEvidence !== "string")
  ) {
    return false;
  }

  if (
    evidence.prompt !== undefined &&
    (typeof evidence.prompt !== "string" || evidence.prompt.length > 1_000)
  ) {
    return false;
  }

  const sources = evidence.sources;
  if (
    !sources.every(
      (source: unknown) =>
        typeof source === "object" &&
        source !== null &&
        "title" in source &&
        typeof source.title === "string" &&
        (!("documentId" in source) ||
          (typeof source.documentId === "string" &&
            source.documentId.length > 0 &&
            source.documentId.length <= 128)) &&
        (!("revisionId" in source) ||
          source.revisionId === null ||
          (typeof source.revisionId === "string" && source.revisionId.length <= 128)) &&
        (!("revisionNumber" in source) ||
          source.revisionNumber === null ||
          (typeof source.revisionNumber === "number" && Number.isInteger(source.revisionNumber))),
    )
  ) {
    return false;
  }

  return evidence.outcome !== "error" || (!evidence.grounded && sources.length === 0);
}

type WidgetPreviewPanelProps = {
  liveConfig: WidgetLivePreviewConfig;
  testMode?: boolean;
  busy?: boolean;
  onEvidenceChange?: (evidence: WidgetPreviewEvidence | null) => void;
};

export function WidgetPreviewPanel({
  liveConfig,
  testMode = false,
  busy = false,
  onEvidenceChange,
}: WidgetPreviewPanelProps) {
  const [previewMode, setPreviewMode] = useState<PreviewMode>("widget");
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const previewHostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!testMode) return;
    const handleEvidence = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (isPreviewEvidence(detail)) onEvidenceChange?.(detail);
    };
    window.addEventListener(PREVIEW_EVIDENCE_EVENT, handleEvidence);
    return () => window.removeEventListener(PREVIEW_EVIDENCE_EVENT, handleEvidence);
  }, [onEvidenceChange, testMode]);

  const resetTest = async () => {
    setResetting(true);
    setResetError(null);
    onEvidenceChange?.(null);
    try {
      const reset = await window.Widget?.resetPreview?.();
      if (!reset) setResetError("The preview is still starting. Try again in a moment.");
      setResetting(false);
    } catch {
      setResetError("Couldn't start a new test. Retry the preview and try again.");
      setResetting(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
        <fieldset className="inline-flex items-center rounded-full bg-muted p-0.5">
          <legend className="sr-only">Preview layout</legend>
          <button
            type="button"
            onClick={() => setPreviewMode("widget")}
            aria-pressed={previewMode === "widget"}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
              previewMode === "widget"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <MessageCircle className="size-3.5" aria-hidden="true" />
            Widget
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode("full-chat")}
            aria-pressed={previewMode === "full-chat"}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
              previewMode === "full-chat"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <BotMessageSquare className="size-3.5" aria-hidden="true" />
            Full
          </button>
        </fieldset>
        <output aria-live="polite" className="ml-auto text-xs text-muted-foreground">
          Sandbox
        </output>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-8 shrink-0 gap-1.5 text-xs"
          onClick={() => void resetTest()}
          disabled={resetting || busy}
        >
          <RefreshCw
            className={cn("size-3.5", resetting && "motion-safe:animate-spin")}
            aria-hidden="true"
          />
          {resetting ? "Resetting…" : "Reset"}
        </Button>
      </div>

      {resetError ? (
        <p role="alert" className="border-b border-border px-4 py-2 text-xs text-destructive">
          {resetError}
        </p>
      ) : null}

      <div className="relative flex min-h-0 flex-1 overflow-hidden bg-muted/30 p-4">
        <div
          ref={previewHostRef}
          data-position={(liveConfig.position as string) ?? "bottom-right"}
          className={cn(
            "widget-preview-host relative h-full min-h-0 w-full overflow-hidden",
            previewMode === "full-chat"
              ? "widget-preview-mode-full-chat"
              : "widget-preview-mode-widget",
          )}
        >
          <WidgetLiveWidgetPreview
            config={liveConfig}
            mountRef={previewHostRef}
            previewMode={previewMode}
          />
        </div>
      </div>
    </div>
  );
}
