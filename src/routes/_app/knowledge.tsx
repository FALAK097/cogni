import { useMemo, useState, type KeyboardEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { Loader2, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { KnowledgeGaps } from "@/features/insights/components/knowledge-gaps";
import { getInsightsData } from "@/features/insights/server-fn";
import { INSIGHTS_QUERY_KEY } from "@/features/insights/utils";
import { KnowledgeComposerDialog } from "@/features/knowledge/components/knowledge-composer-dialog";
import { KnowledgeSummaryStrip } from "@/features/knowledge/components/knowledge-summary-strip";
import {
  BULK_MUTATION_BATCH_SIZE,
  canResyncSource,
  parseKnowledgeTab,
  runInBatches,
  type KnowledgeTab,
  type SourceMode,
  type StatusFilter,
} from "@/features/knowledge/components/knowledge-utils";
import { QaTable } from "@/features/knowledge/components/qa-table";
import { RetrievalTestPanel } from "@/features/knowledge/components/retrieval-test-panel";
import { SourceInspectorSheet } from "@/features/knowledge/components/source-inspector-sheet";
import { SourcesTable } from "@/features/knowledge/components/sources-table";
import { isProcessingClaimStale } from "@/features/knowledge/processing";
import {
  bulkDeleteDocumentSources,
  bulkDeleteQaPairs,
  bulkSetDocumentSourcesEnabled,
  bulkSetQaPairsEnabled,
  deleteDocumentSource,
  deleteQaPair,
  listWorkspaceKnowledge,
  resyncDocumentSource,
  setDocumentSourceEnabled,
  upsertQaPair,
  type KnowledgeDocumentRow,
  type KnowledgeQaRow,
} from "@/features/knowledge/server-fn";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/knowledge")({
  validateSearch: (search: Record<string, unknown>): { tab?: KnowledgeTab } => {
    const tab = parseKnowledgeTab(search.tab);
    return tab === "sources" ? {} : { tab };
  },
  loader: async () => listWorkspaceKnowledge(),
  component: KnowledgePage,
});

type PendingConfirm =
  | { kind: "source"; id: string; title: string; description: string }
  | {
      kind: "bulk-sources";
      ids: string[];
      title: string;
      description: string;
      onDone: () => void;
    }
  | { kind: "qa"; id: string; title: string; description: string }
  | {
      kind: "bulk-qa";
      ids: string[];
      title: string;
      description: string;
      onDone: () => void;
    };

const TAB_CLASS =
  "min-h-11 shrink-0 rounded-full px-3 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-8 sm:text-xs";

function KnowledgePage() {
  const initialData = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const tab = parseKnowledgeTab(search.tab);

  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const [composerOpen, setComposerOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<"SOURCE" | "QA">("SOURCE");
  const [composerSourceMode, setComposerSourceMode] = useState<SourceMode>("URL");
  const [editingQa, setEditingQa] = useState<KnowledgeQaRow | null>(null);
  const [composerKey, setComposerKey] = useState(0);

  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [togglingSourceId, setTogglingSourceId] = useState<string | null>(null);
  const [sourceBulkBusy, setSourceBulkBusy] = useState<
    "enable" | "disable" | "delete" | "sync" | null
  >(null);
  const [syncProgress, setSyncProgress] = useState<string | null>(null);

  const [togglingQaId, setTogglingQaId] = useState<string | null>(null);
  const [qaBulkBusy, setQaBulkBusy] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [confirmPending, setConfirmPending] = useState(false);

  const {
    data = initialData,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["knowledge", "list", initialData.workspaceId],
    refetchInterval: (query) =>
      query.state.data?.documents.some(
        (doc) => doc.status === "PROCESSING" && !isProcessingClaimStale(doc.updatedAt),
      )
        ? 5000
        : false,
    queryFn: () => listWorkspaceKnowledge(),
    initialData,
  });

  const suggestions = useQuery({
    queryKey: [...INSIGHTS_QUERY_KEY, data.workspaceId, { range: 30 }],
    queryFn: () => getInsightsData({ data: { range: 30 } }),
    enabled: data.canManage,
  });

  const selectedSource = data.documents.find((doc) => doc.id === selectedSourceId);
  const qaCategories = useMemo(
    () => [...new Set(data.qaPairs.map((item) => item.category))].sort(),
    [data.qaPairs],
  );
  const sourceActionBusy =
    syncingId !== null || togglingSourceId !== null || sourceBulkBusy !== null;

  const openGapCount = suggestions.data?.knowledgeGaps.counts.open;

  const tabItems: { value: KnowledgeTab; label: string; count?: number }[] = [
    { value: "sources", label: "Sources", count: data.totals.sources },
    { value: "qa", label: "Q&A", count: data.totals.qaPairs },
    { value: "test", label: "Test" },
    ...(data.canManage
      ? [
          {
            value: "suggestions" as const,
            label: "Suggestions",
            ...(openGapCount !== undefined ? { count: openGapCount } : {}),
          },
        ]
      : []),
  ];

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["knowledge", "list"] });
  }

  function handleTabChange(next: KnowledgeTab) {
    if (next === tab) return;
    void navigate({ to: "/knowledge", search: next === "sources" ? {} : { tab: next } });
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabItems.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabItems.length) % tabItems.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabItems.length - 1;
    if (nextIndex === null) return;
    const next = tabItems[nextIndex];
    if (!next) return;
    event.preventDefault();
    handleTabChange(next.value);
    const tabs =
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs?.[nextIndex]?.focus();
  }

  function openSourceComposer(sourceMode: SourceMode = "URL") {
    setComposerMode("SOURCE");
    setComposerSourceMode(sourceMode);
    setEditingQa(null);
    setComposerKey((value) => value + 1);
    setComposerOpen(true);
  }

  function openQaComposer(item: KnowledgeQaRow | null = null) {
    setComposerMode("QA");
    setEditingQa(item);
    setComposerKey((value) => value + 1);
    setComposerOpen(true);
  }

  async function handleResync(documentId: string) {
    if (sourceActionBusy) return;
    setSyncingId(documentId);
    try {
      const res = await resyncDocumentSource({ data: { documentId } });
      await refresh();
      if (res.warning) toast.warning(res.warning);
      else toast.success("Source updated.");
    } catch (error) {
      await refresh();
      toast.error(error instanceof Error ? error.message : "Sync failed.");
    } finally {
      setSyncingId(null);
    }
  }

  async function handleSyncMany(docs: KnowledgeDocumentRow[]): Promise<boolean> {
    if (sourceActionBusy) return false;
    const targets = docs.filter(canResyncSource);
    if (targets.length === 0) {
      toast.error("No syncable sources available.");
      return false;
    }
    setSourceBulkBusy("sync");
    let updated = 0;
    let failed = 0;
    let lastError = "Sync failed.";
    try {
      for (const [index, doc] of targets.entries()) {
        setSyncingId(doc.id);
        setSyncProgress(`Syncing ${index + 1} of ${targets.length}`);
        try {
          const res = await resyncDocumentSource({ data: { documentId: doc.id } });
          updated += 1;
          if (res.warning) toast.warning(`${doc.title}: ${res.warning}`);
        } catch (error) {
          failed += 1;
          lastError = error instanceof Error ? error.message : "Sync failed.";
        }
      }
      await refresh();
      if (failed === 0) {
        toast.success(targets.length === 1 ? "Source updated." : `Synced ${updated} sources.`);
        return updated > 0;
      }
      if (updated > 0) {
        toast.error(`Synced ${updated} of ${targets.length}. ${lastError}`);
      } else {
        toast.error(lastError);
      }
      return false;
    } finally {
      setSyncingId(null);
      setSyncProgress(null);
      setSourceBulkBusy(null);
    }
  }

  async function handleToggleSource(doc: KnowledgeDocumentRow) {
    if (sourceActionBusy) return;
    const enabling = doc.status === "DISABLED";
    setTogglingSourceId(doc.id);
    try {
      const updated = await setDocumentSourceEnabled({
        data: { documentId: doc.id, enabled: enabling },
      });
      await refresh();
      if (enabling) {
        if (updated.status === "FAILED") {
          toast.warning("Source enabled, but it still needs indexing. Retry sync.");
        } else {
          toast.success("Source enabled.");
        }
      } else {
        toast.success("Source disabled.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update source.");
    } finally {
      setTogglingSourceId(null);
    }
  }

  async function handleBulkSetSourcesEnabled(
    documentIds: string[],
    enabled: boolean,
  ): Promise<boolean> {
    if (sourceActionBusy || documentIds.length === 0) return false;
    setSourceBulkBusy(enabled ? "enable" : "disable");
    try {
      const results = await runInBatches(documentIds, BULK_MUTATION_BATCH_SIZE, (batch) =>
        bulkSetDocumentSourcesEnabled({ data: { documentIds: batch, enabled } }),
      );
      const updated = results.reduce((sum, entry) => sum + entry.updated, 0);
      const skipped = results.reduce((sum, entry) => sum + entry.skipped, 0);
      await refresh();
      if (updated > 0) {
        const verb = enabled ? "Enabled" : "Disabled";
        toast.success(`${verb} ${updated} ${updated === 1 ? "source" : "sources"}.`);
      }
      if (skipped > 0) {
        toast.warning(`${skipped} ${skipped === 1 ? "source was" : "sources were"} skipped.`);
      }
      if (updated === 0 && skipped === 0) {
        toast.error("Could not update selected sources.");
        return false;
      }
      return true;
    } catch (error) {
      await refresh();
      toast.error(error instanceof Error ? error.message : "Could not update sources.");
      return false;
    } finally {
      setSourceBulkBusy(null);
    }
  }

  async function handleDeleteSource(documentId: string) {
    try {
      await deleteDocumentSource({ data: { documentId } });
      if (selectedSourceId === documentId) setSelectedSourceId(null);
      await refresh();
      toast.success("Source removed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove source.");
    }
  }

  async function handleBulkDeleteSources(documentIds: string[], onDone: () => void) {
    setSourceBulkBusy("delete");
    try {
      const results = await runInBatches(documentIds, BULK_MUTATION_BATCH_SIZE, (batch) =>
        bulkDeleteDocumentSources({ data: { documentIds: batch } }),
      );
      const removed = results.reduce((sum, entry) => sum + entry.removed, 0);
      if (selectedSourceId && documentIds.includes(selectedSourceId)) {
        setSelectedSourceId(null);
      }
      await refresh();
      onDone();
      if (removed > 0) {
        toast.success(removed === 1 ? "Source removed." : `Removed ${removed} sources.`);
      } else {
        toast.error("Could not remove selected sources.");
      }
    } catch (error) {
      await refresh();
      toast.error(error instanceof Error ? error.message : "Could not remove sources.");
    } finally {
      setSourceBulkBusy(null);
    }
  }

  async function handleToggleQa(item: KnowledgeQaRow, enabled: boolean) {
    if (togglingQaId !== null || qaBulkBusy) return;
    setTogglingQaId(item.id);
    try {
      await upsertQaPair({
        data: {
          id: item.id,
          question: item.question,
          answer: item.answer,
          category: item.category,
          enabled,
        },
      });
      await refresh();
      toast.success(enabled ? "Q&A enabled." : "Q&A disabled.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update Q&A.");
    } finally {
      setTogglingQaId(null);
    }
  }

  async function handleBulkSetQaEnabled(ids: string[], enabled: boolean): Promise<boolean> {
    if (qaBulkBusy || togglingQaId !== null || ids.length === 0) return false;
    setQaBulkBusy(true);
    try {
      const results = await runInBatches(ids, BULK_MUTATION_BATCH_SIZE, (batch) =>
        bulkSetQaPairsEnabled({ data: { ids: batch, enabled } }),
      );
      const updated = results.reduce((sum, entry) => sum + entry.updated, 0);
      const skipped = results.reduce((sum, entry) => sum + entry.skipped, 0);
      await refresh();
      if (updated > 0) {
        const verb = enabled ? "Enabled" : "Disabled";
        toast.success(`${verb} ${updated} ${updated === 1 ? "Q&A pair" : "Q&A pairs"}.`);
      }
      if (skipped > 0) {
        toast.warning(`${skipped} skipped.`);
      }
      if (updated === 0 && skipped === 0) {
        toast.error("Could not update selected Q&A pairs.");
        return false;
      }
      return true;
    } catch (error) {
      await refresh();
      toast.error(error instanceof Error ? error.message : "Could not update Q&A pairs.");
      return false;
    } finally {
      setQaBulkBusy(false);
    }
  }

  async function handleDeleteQa(id: string) {
    try {
      await deleteQaPair({ data: { id } });
      await refresh();
      toast.success("Q&A deleted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete Q&A.");
    }
  }

  async function handleBulkDeleteQa(ids: string[], onDone: () => void) {
    setQaBulkBusy(true);
    try {
      const results = await runInBatches(ids, BULK_MUTATION_BATCH_SIZE, (batch) =>
        bulkDeleteQaPairs({ data: { ids: batch } }),
      );
      const removed = results.reduce((sum, entry) => sum + entry.removed, 0);
      await refresh();
      onDone();
      if (removed > 0) {
        toast.success(removed === 1 ? "Q&A deleted." : `Deleted ${removed} Q&A pairs.`);
      } else {
        toast.error("Could not delete selected Q&A pairs.");
      }
    } catch (error) {
      await refresh();
      toast.error(error instanceof Error ? error.message : "Could not delete Q&A pairs.");
    } finally {
      setQaBulkBusy(false);
    }
  }

  return (
    <div className="w-full px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="font-display text-page-title text-foreground">Knowledge Base</h1>
          {!data.canManage && (
            <span className="inline-flex h-6 items-center rounded-sm bg-muted px-2 text-xs font-medium text-muted-foreground">
              Read only
            </span>
          )}
          {isFetching && (
            <Loader2
              className="size-4 animate-spin text-muted-foreground"
              aria-label="Refreshing knowledge"
            />
          )}
        </div>
        {data.canManage && (tab === "sources" || tab === "qa") && (
          <Button
            type="button"
            size="sm"
            className="min-h-11 gap-2 rounded-full px-4 text-sm sm:min-h-9 sm:text-xs"
            onClick={() => (tab === "qa" ? openQaComposer(null) : openSourceComposer("URL"))}
          >
            <Plus className="size-4" aria-hidden="true" />
            {tab === "qa" ? "Add Q&A" : "Add source"}
          </Button>
        )}
      </div>

      <KnowledgeSummaryStrip
        documents={data.documents}
        qaPairs={data.qaPairs}
        openGapCount={openGapCount}
        canManage={data.canManage}
        onFilterFailed={() => {
          setStatusFilter("FAILED");
          handleTabChange("sources");
        }}
        onOpenSuggestions={() => {
          if (data.canManage) handleTabChange("suggestions");
        }}
      />

      <div className="-mx-1 mt-4 flex items-center overflow-x-auto px-1">
        <div
          role="tablist"
          aria-label="Knowledge views"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted p-1"
        >
          {tabItems.map((item, index) => {
            const active = tab === item.value;
            return (
              <Button
                key={item.value}
                type="button"
                variant="ghost"
                role="tab"
                id={`knowledge-tab-${item.value}`}
                aria-controls="knowledge-tabpanel"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                onClick={() => handleTabChange(item.value)}
                className={cn(
                  TAB_CLASS,
                  active
                    ? "bg-background text-foreground hover:bg-background"
                    : "text-muted-foreground hover:bg-transparent hover:text-foreground",
                )}
              >
                {item.label}
                {item.count !== undefined && (
                  <span className="ml-1 text-muted-foreground tabular-nums">{item.count}</span>
                )}
              </Button>
            );
          })}
        </div>
      </div>

      {isError && (
        <div
          role="alert"
          className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-destructive-muted px-3 py-2 text-xs text-destructive-foreground"
        >
          <span>Could not refresh knowledge.</span>
          <Button
            type="button"
            variant="ghost"
            onClick={() => void refetch()}
            className="min-h-11 rounded-full px-3 text-xs text-destructive-foreground hover:bg-destructive/15 sm:min-h-8"
          >
            Retry
          </Button>
        </div>
      )}

      <div id="knowledge-tabpanel" role="tabpanel" aria-labelledby={`knowledge-tab-${tab}`}>
        {tab === "sources" && (
          <SourcesTable
            documents={data.documents}
            canManage={data.canManage}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            actionBusy={sourceActionBusy}
            bulkBusy={sourceBulkBusy}
            syncingId={syncingId}
            togglingSourceId={togglingSourceId}
            syncProgress={syncProgress}
            onOpenSource={(id) => setSelectedSourceId(id)}
            onOpenComposer={() => openSourceComposer("URL")}
            onResync={(id) => void handleResync(id)}
            onSyncMany={handleSyncMany}
            onToggleSource={(doc) => void handleToggleSource(doc)}
            onBulkSetEnabled={handleBulkSetSourcesEnabled}
            onRequestDelete={(doc) =>
              setPendingConfirm({
                kind: "source",
                id: doc.id,
                title: "Remove this source?",
                description: "Spark will stop using this source for answers.",
              })
            }
            onRequestBulkDelete={(ids, onDone) =>
              setPendingConfirm({
                kind: "bulk-sources",
                ids,
                title: "Remove selected sources?",
                description: `Spark will stop using ${ids.length} selected ${
                  ids.length === 1 ? "source" : "sources"
                } for answers.`,
                onDone,
              })
            }
          />
        )}

        {tab === "qa" && (
          <QaTable
            qaPairs={data.qaPairs}
            qaCategories={qaCategories}
            canManage={data.canManage}
            togglingQaId={togglingQaId}
            bulkBusy={qaBulkBusy}
            onToggle={(item, enabled) => void handleToggleQa(item, enabled)}
            onEdit={(item) => openQaComposer(item)}
            onOpenComposer={() => openQaComposer(null)}
            onBulkSetEnabled={handleBulkSetQaEnabled}
            onRequestDelete={(item) =>
              setPendingConfirm({
                kind: "qa",
                id: item.id,
                title: "Delete this Q&A pair?",
                description: "This question and answer will be removed from the knowledge base.",
              })
            }
            onRequestBulkDelete={(ids, onDone) =>
              setPendingConfirm({
                kind: "bulk-qa",
                ids,
                title: "Delete selected Q&A pairs?",
                description: `${ids.length} selected ${
                  ids.length === 1 ? "pair" : "pairs"
                } will be removed from the knowledge base.`,
                onDone,
              })
            }
          />
        )}

        {tab === "test" && (
          <RetrievalTestPanel
            documents={data.documents}
            onOpenSource={(id) => setSelectedSourceId(id)}
          />
        )}

        {data.canManage && tab === "suggestions" && (
          <section className="mt-4">
            {suggestions.isError ? (
              <EmptyState
                mode="pane"
                isError
                title="Could not load suggestions."
                titleAs="h2"
                className="min-h-48"
              >
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void suggestions.refetch()}
                  className="min-h-11 px-4 text-sm sm:min-h-9"
                >
                  Retry
                </Button>
              </EmptyState>
            ) : suggestions.data ? (
              <KnowledgeGaps gaps={suggestions.data.knowledgeGaps} canManage={data.canManage} />
            ) : (
              <output
                aria-live="polite"
                className="flex min-h-40 items-center justify-center rounded-2xl bg-surface-subtle text-xs text-muted-foreground"
              >
                Loading suggestions…
              </output>
            )}
          </section>
        )}
      </div>

      {data.canManage && (
        <KnowledgeComposerDialog
          key={`${composerMode}-${composerSourceMode}-${editingQa?.id ?? "new"}-${composerKey}`}
          open={composerOpen}
          mode={composerMode}
          initialSourceMode={composerSourceMode}
          editingQa={editingQa}
          qaPairs={data.qaPairs}
          qaCategories={qaCategories}
          onOpenChange={setComposerOpen}
          onSwitchMode={(nextMode) => {
            setComposerMode(nextMode);
            if (nextMode === "QA") setEditingQa(null);
          }}
          refresh={refresh}
        />
      )}

      {selectedSource && (
        <SourceInspectorSheet
          key={selectedSource.id}
          doc={selectedSource}
          workspaceId={data.workspaceId}
          canManage={data.canManage}
          syncing={syncingId === selectedSource.id}
          toggling={togglingSourceId === selectedSource.id}
          actionBusy={sourceActionBusy}
          onClose={() => setSelectedSourceId(null)}
          onResync={(id) => void handleResync(id)}
          onToggleEnabled={(doc) => void handleToggleSource(doc)}
          onRequestDelete={(doc) =>
            setPendingConfirm({
              kind: "source",
              id: doc.id,
              title: "Remove this source?",
              description: "Spark will stop using this source for answers.",
            })
          }
          refresh={refresh}
        />
      )}

      <ConfirmDialog
        open={pendingConfirm !== null}
        onOpenChange={(open) => {
          if (!open && !confirmPending) setPendingConfirm(null);
        }}
        title={pendingConfirm?.title ?? ""}
        description={pendingConfirm?.description ?? ""}
        confirmLabel={
          pendingConfirm?.kind === "qa" || pendingConfirm?.kind === "bulk-qa" ? "Delete" : "Remove"
        }
        destructive
        pending={confirmPending}
        onConfirm={() => {
          if (!pendingConfirm) return;
          setConfirmPending(true);
          const action =
            pendingConfirm.kind === "source"
              ? handleDeleteSource(pendingConfirm.id)
              : pendingConfirm.kind === "bulk-sources"
                ? handleBulkDeleteSources(pendingConfirm.ids, pendingConfirm.onDone)
                : pendingConfirm.kind === "qa"
                  ? handleDeleteQa(pendingConfirm.id)
                  : handleBulkDeleteQa(pendingConfirm.ids, pendingConfirm.onDone);
          void action.finally(() => {
            setConfirmPending(false);
            setPendingConfirm(null);
          });
        }}
      />
    </div>
  );
}
