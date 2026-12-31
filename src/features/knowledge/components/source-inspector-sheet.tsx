import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Trash2,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { isProcessingClaimStale } from "@/features/knowledge/processing";
import {
  inspectSource,
  renameSource,
  type KnowledgeDocumentRow,
} from "@/features/knowledge/server-fn";
import { cn } from "@/lib/utils";

import {
  canResyncSource,
  formatDateTime,
  formatShortDate,
  sourceStatusClass,
  sourceStatusLabel,
  sourceTypeLabel,
} from "./knowledge-utils";

export function SourceInspectorSheet({
  doc,
  workspaceId,
  canManage,
  syncing,
  toggling,
  actionBusy,
  onClose,
  onResync,
  onToggleEnabled,
  onRequestDelete,
  refresh,
}: {
  doc: KnowledgeDocumentRow;
  workspaceId: string;
  canManage: boolean;
  syncing: boolean;
  toggling: boolean;
  actionBusy: boolean;
  onClose: () => void;
  onResync: (documentId: string) => void;
  onToggleEnabled: (doc: KnowledgeDocumentRow) => void;
  onRequestDelete: (doc: KnowledgeDocumentRow) => void;
  refresh: () => Promise<void>;
}) {
  const [offset, setOffset] = useState(0);
  const [title, setTitle] = useState(doc.title);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["knowledge", workspaceId, doc.id, doc.updatedAt, offset],
    queryFn: () => inspectSource({ data: { documentId: doc.id, offset } }),
  });

  const staleProcessing = doc.status === "PROCESSING" && isProcessingClaimStale(doc.updatedAt);
  const showResync = canResyncSource(doc);
  const nextSyncLabel =
    doc.syncIntervalHours !== null && doc.nextSyncAt ? formatDateTime(doc.nextSyncAt) : "Manual";
  const revisionLabel =
    doc.revisionNumber !== null
      ? `v${doc.revisionNumber}${doc.revisionCount > 1 ? ` (${doc.revisionCount})` : ""}`
      : "—";

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent side="right" className="w-full max-w-full overflow-y-auto p-0 sm:max-w-xl">
        <SheetHeader className="gap-3 pr-16">
          <SheetTitle className="text-base font-semibold break-words text-foreground">
            {doc.title}
          </SheetTitle>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span
              className={cn(
                "inline-flex h-6 items-center gap-1 rounded-sm px-2 text-xs font-medium",
                sourceStatusClass(doc.status, staleProcessing),
              )}
            >
              {staleProcessing && <AlertTriangle className="size-3" aria-hidden="true" />}
              {sourceStatusLabel(doc.status, staleProcessing)}
            </span>
            <span className="inline-flex h-6 items-center rounded-sm bg-muted px-2 text-xs font-medium text-muted-foreground">
              {sourceTypeLabel(doc.sourceType)}
            </span>
            <span className="tabular-nums">Updated {formatShortDate(doc.updatedAt)}</span>
          </div>
          {doc.sourceUrl && (
            <p className="text-xs break-all text-muted-foreground">{doc.sourceUrl}</p>
          )}
        </SheetHeader>

        <div className="space-y-6 px-6 pb-6">
          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              {showResync && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={actionBusy}
                  onClick={() => onResync(doc.id)}
                  className="min-h-11 gap-2 rounded-full px-4 text-xs font-medium sm:min-h-9"
                >
                  <RefreshCw
                    className={cn("size-4", syncing && "animate-spin")}
                    aria-hidden="true"
                  />
                  {doc.status === "FAILED" ? "Retry sync" : "Sync now"}
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                disabled={actionBusy}
                onClick={() => onToggleEnabled(doc)}
                className="min-h-11 gap-2 rounded-full px-4 text-xs font-medium sm:min-h-9"
              >
                {toggling ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : doc.status === "DISABLED" ? (
                  <Play className="size-4" aria-hidden="true" />
                ) : (
                  <Pause className="size-4" aria-hidden="true" />
                )}
                {doc.status === "DISABLED" ? "Enable" : "Disable"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={actionBusy}
                onClick={() => onRequestDelete(doc)}
                className="ml-auto min-h-11 gap-2 rounded-full px-4 text-xs font-medium text-destructive-foreground hover:bg-destructive-muted sm:min-h-9"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Remove
              </Button>
            </div>
          )}

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="min-w-0 rounded-xl bg-surface-subtle p-3">
              <dt className="text-xs text-muted-foreground">Last sync</dt>
              <dd className="mt-1 text-xs font-semibold break-words text-foreground tabular-nums">
                {doc.lastSyncedAt ? formatDateTime(doc.lastSyncedAt) : "Never"}
              </dd>
            </div>
            <div className="min-w-0 rounded-xl bg-surface-subtle p-3">
              <dt className="text-xs text-muted-foreground">Next sync</dt>
              <dd className="mt-1 text-xs font-semibold break-words text-foreground tabular-nums">
                {nextSyncLabel}
              </dd>
            </div>
            <div className="min-w-0 rounded-xl bg-surface-subtle p-3">
              <dt className="text-xs text-muted-foreground">Chunks</dt>
              <dd className="mt-1 text-xs font-semibold text-foreground tabular-nums">
                {doc.chunkCount}
              </dd>
            </div>
            <div className="min-w-0 rounded-xl bg-surface-subtle p-3">
              <dt className="text-xs text-muted-foreground">Revision</dt>
              <dd className="mt-1 text-xs font-semibold text-foreground tabular-nums">
                {revisionLabel}
              </dd>
            </div>
          </dl>

          {doc.errorMessage && (
            <p
              role={doc.status === "FAILED" ? "alert" : undefined}
              className={cn(
                "rounded-xl px-4 py-3 text-xs break-words whitespace-pre-wrap",
                doc.status === "FAILED"
                  ? "bg-destructive-muted text-destructive-foreground"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {doc.errorMessage}
            </p>
          )}

          {canManage && (
            <form
              className="flex flex-wrap gap-2"
              onSubmit={async (event) => {
                event.preventDefault();
                const nextTitle = title.trim();
                if (saving || !nextTitle || nextTitle === doc.title) return;
                setSaving(true);
                try {
                  await renameSource({ data: { documentId: doc.id, title: nextTitle } });
                  setTitle(nextTitle);
                  await refresh();
                  toast.success("Source renamed.");
                } catch (error) {
                  toast.error(
                    error instanceof Error ? error.message : "Could not rename this source.",
                  );
                } finally {
                  setSaving(false);
                }
              }}
            >
              <Input
                aria-label="Source name"
                className="h-11 min-h-11 flex-1 rounded-xl border-0 bg-muted px-3 text-base shadow-none sm:h-10 sm:min-h-10 sm:text-sm"
                maxLength={140}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
              <Button
                type="submit"
                variant="secondary"
                disabled={saving || !title.trim() || title.trim() === doc.title}
                className="min-h-11 gap-2 rounded-full px-4 text-xs font-medium sm:min-h-10"
              >
                {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Rename
              </Button>
            </form>
          )}

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-muted-foreground">Indexed content</h3>
            {query.isError ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-destructive-muted px-4 py-3 text-xs text-destructive-foreground">
                <span>Could not load content.</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void query.refetch()}
                  className="min-h-11 rounded-full px-3 text-xs text-destructive-foreground hover:bg-destructive/15 sm:min-h-8"
                >
                  Retry
                </Button>
              </div>
            ) : query.isPending ? (
              <output className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Loading content…
              </output>
            ) : query.data.chunks.length ? (
              <div className="space-y-2">
                {query.data.chunks.map((chunk) => (
                  <p
                    key={chunk.id}
                    className="rounded-xl bg-surface-subtle px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground"
                  >
                    {chunk.content}
                  </p>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-surface-subtle px-4 py-3 text-sm text-muted-foreground">
                No indexed content.
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!offset || query.isFetching}
                onClick={() => setOffset(offset - 5)}
                className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-9"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                Previous
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!query.data?.more || query.isFetching}
                onClick={() => setOffset(offset + 5)}
                className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-9"
              >
                Next
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
