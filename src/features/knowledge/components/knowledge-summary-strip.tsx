import { formatCount } from "@/features/insights/utils";
import { isProcessingClaimStale } from "@/features/knowledge/processing";
import type { KnowledgeDocumentRow, KnowledgeQaRow } from "@/features/knowledge/server-fn";

export function KnowledgeSummaryStrip({
  documents,
  qaPairs,
  openGapCount,
  canManage,
  onFilterFailed,
  onOpenSuggestions,
}: {
  documents: KnowledgeDocumentRow[];
  qaPairs: KnowledgeQaRow[];
  openGapCount?: number;
  canManage: boolean;
  onFilterFailed: () => void;
  onOpenSuggestions: () => void;
}) {
  const readyCount = documents.filter((doc) => doc.status === "READY").length;
  const issueCount = documents.filter(
    (doc) =>
      doc.status === "FAILED" ||
      (doc.status === "PROCESSING" && isProcessingClaimStale(doc.updatedAt)),
  ).length;
  const totalChunks = documents.reduce((sum, doc) => sum + doc.chunkCount, 0);
  const enabledQaCount = qaPairs.filter((item) => item.enabled).length;

  return (
    <section aria-label="Knowledge summary" className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="rounded-2xl bg-surface-subtle p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">Sources</span>
          {issueCount > 0 && (
            <button
              type="button"
              onClick={onFilterFailed}
              className="inline-flex h-6 items-center rounded-full bg-destructive-muted px-2 text-xs font-medium text-destructive-foreground tabular-nums transition-opacity duration-150 ease-out hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {issueCount} failed
            </button>
          )}
        </div>
        <div className="mt-2 flex items-baseline gap-2 tabular-nums">
          <span className="text-heading-2 text-foreground">{formatCount(readyCount)}</span>
          <span className="text-xs text-muted-foreground">
            of {formatCount(documents.length)} ready
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-subtle p-4">
        <div className="text-xs font-medium text-muted-foreground">Indexed chunks</div>
        <div className="mt-2 text-heading-2 text-foreground tabular-nums">
          {formatCount(totalChunks)}
        </div>
      </div>

      <div className="rounded-2xl bg-surface-subtle p-4">
        <div className="text-xs font-medium text-muted-foreground">Q&amp;A pairs</div>
        <div className="mt-2 flex items-baseline gap-2 tabular-nums">
          <span className="text-heading-2 text-foreground">{formatCount(enabledQaCount)}</span>
          <span className="text-xs text-muted-foreground">
            of {formatCount(qaPairs.length)} live
          </span>
        </div>
      </div>

      <button
        type="button"
        disabled={!canManage}
        onClick={onOpenSuggestions}
        className="rounded-2xl bg-surface-subtle p-4 text-left transition-[background-color,transform] duration-150 ease-out enabled:hover:bg-muted enabled:active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default"
      >
        <div className="text-xs font-medium text-muted-foreground">Open gaps</div>
        <div className="mt-2 flex items-baseline gap-2 tabular-nums">
          <span className="text-heading-2 text-foreground">
            {openGapCount !== undefined ? formatCount(openGapCount) : "—"}
          </span>
          {canManage && openGapCount !== undefined && openGapCount > 0 && (
            <span className="text-xs font-medium text-warning-foreground">Review</span>
          )}
        </div>
      </button>
    </section>
  );
}
