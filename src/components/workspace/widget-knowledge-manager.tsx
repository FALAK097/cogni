"use client";

import { formatDistanceToNow } from "date-fns";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import {
  createSortedRowModel,
  rowSortingFeature,
  type ColumnDef,
  flexRender,
  tableFeatures,
  type Header,
  sortFn_alphanumeric,
  useTable,
  type SortingState,
} from "@tanstack/react-table";
import { type ComponentType, type FormEvent, type RefObject, useRef, useState } from "react";
import { z } from "zod";

import {
  AlertCircle,
  ArrowUpDown,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Ellipsis,
  FileText,
  Globe,
  Inbox,
  ListTree,
  Loader2,
  Plus,
  RefreshCw,
  ScrollText,
  Trash2,
  Upload,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  type KnowledgeBaseSource,
  useAddManualTextSource,
  useAddUrlSource,
  useDeleteKnowledgeBaseSource,
  useImportSitemapSource,
  useKnowledgeBaseSources,
  useProcessKnowledgeBaseSource,
  useUploadRagDocument,
} from "@/hooks/query/use-knowledge-base";
import { cn } from "@/lib/utils";

import { KnowledgeBaseSkeleton } from "./knowledge-base-skeleton";

const SORT_VALUES = [
  "displayName.asc",
  "displayName.desc",
  "sourceType.asc",
  "sourceType.desc",
  "status.asc",
  "status.desc",
  "chunkCount.asc",
  "chunkCount.desc",
  "updatedAt.asc",
  "updatedAt.desc",
] as const;

const knowledgeTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
});

type SortValue = (typeof SORT_VALUES)[number];
type SortColumn = "displayName" | "sourceType" | "status" | "chunkCount" | "updatedAt";
type AddDialog = "url" | "upload" | "manual" | "sitemap" | null;

const sortParser = parseAsStringLiteral(SORT_VALUES).withDefault("updatedAt.desc");

const urlFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  sourceUrl: z.url("Enter a valid URL"),
});

const sitemapFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  sourceUrl: z.url("Enter a valid sitemap URL"),
});

const manualFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  content: z.string().trim().min(1, "Content is required").max(100_000),
});

type SourceTypeMeta = {
  label: string;
  icon: ComponentType<{ className?: string }>;
};

const SOURCE_TYPE_META: Record<string, SourceTypeMeta> = {
  website: {
    label: "Website",
    icon: Globe,
  },
  sitemap: {
    label: "Sitemap",
    icon: ListTree,
  },
  file: {
    label: "Document",
    icon: FileText,
  },
  txt: {
    label: "Text",
    icon: ScrollText,
  },
};

const STATUS_META: Record<string, { label: string; className: string }> = {
  ready: {
    label: "Indexed",
    className: "text-success",
  },
  indexed: {
    label: "Indexed",
    className: "text-success",
  },
  partial: {
    label: "Partial",
    className: "text-amber-700 dark:text-amber-300",
  },
  processing: {
    label: "Processing",
    className: "text-foreground",
  },
  failed: {
    label: "Failed",
    className: "text-destructive",
  },
};

const FALLBACK_SOURCE_TYPE: SourceTypeMeta = {
  label: "Unknown",
  icon: FileText,
};

const FALLBACK_STATUS = {
  label: "Unknown",
  className: "text-muted-foreground",
};

function getSourceTypeMeta(sourceType: string): SourceTypeMeta {
  return SOURCE_TYPE_META[sourceType.toLowerCase()] ?? FALLBACK_SOURCE_TYPE;
}

function getStatusMeta(status: string) {
  return STATUS_META[status.toLowerCase()] ?? FALLBACK_STATUS;
}

function getDocumentFileName(storageKey?: string | null) {
  if (!storageKey) return null;
  const segments = storageKey.split("/");
  return segments[segments.length - 1] ?? null;
}

function getStorageKey(source: KnowledgeBaseSource): string | null {
  const storageKey = source.metadata?.storageKey;
  return typeof storageKey === "string" ? storageKey : null;
}

function formatUpdatedAt(value: string) {
  try {
    return formatDistanceToNow(new Date(value), { addSuffix: true });
  } catch {
    return value;
  }
}

function parseSortValue(value: SortValue): SortingState {
  const [id, dir] = value.split(".") as [SortColumn, "asc" | "desc"];
  return [{ id, desc: dir === "desc" }];
}

function formatSortValue(state: SortingState): SortValue {
  const first = state[0];
  if (!first) return "updatedAt.desc";
  return `${first.id}.${first.desc ? "desc" : "asc"}` as SortValue;
}

export function WidgetKnowledgeManager({ canManage }: { canManage: boolean }) {
  const sourcesQuery = useKnowledgeBaseSources("default");
  const deleteMutation = useDeleteKnowledgeBaseSource();
  const processMutation = useProcessKnowledgeBaseSource();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [addDialog, setAddDialog] = useState<AddDialog>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeBaseSource | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useQueryState("kbSort", sortParser);

  const sources = sourcesQuery.data?.sources ?? [];
  const isInitialLoading = sourcesQuery.isLoading;
  const isRefetching = sourcesQuery.isFetching && !sourcesQuery.isLoading;
  const sorting = parseSortValue(sortBy);

  const readyCount = sources.filter((s) => s.status === "ready" || s.status === "indexed").length;
  const processingCount = sources.filter((s) => s.status === "processing").length;
  const failedCount = sources.filter((s) => s.status === "failed").length;

  async function handleDeleteConfirm() {
    if (!canManage) return;
    if (!deleteTarget) return;
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete source");
    }
  }

  function handleSortChange(updater: SortingState | ((old: SortingState) => SortingState)) {
    const nextSorting = typeof updater === "function" ? updater(sorting) : updater;
    void setSortBy(formatSortValue(nextSorting));
  }

  function handleSourceError(message: string) {
    setAddError(message);
  }

  async function handleProcessSource(source: KnowledgeBaseSource, action: "retry" | "sync") {
    if (!canManage) return;
    setAddError(null);
    try {
      await processMutation.mutateAsync({ sourceId: source.id, action });
    } catch (error) {
      const actionLabel = action === "sync" ? "sync" : "retry";
      const message = error instanceof Error ? error.message : `Failed to ${actionLabel} source`;
      setAddError(`Couldn’t ${actionLabel} “${source.displayName}”: ${message}`);
    }
  }

  function startAddDialog(value: Exclude<AddDialog, null>) {
    if (!canManage) return;
    setAddDialog(value);
    setAddMenuOpen(false);
    setAddError(null);
  }

  function closeDeleteDialog() {
    setDeleteTarget(null);
    setDeleteError(null);
  }

  return (
    <div className="space-y-6">
      <KnowledgeToolbar
        canManage={canManage}
        addMenuOpen={addMenuOpen}
        isRefetching={isRefetching}
        readyCount={readyCount}
        processingCount={processingCount}
        failedCount={failedCount}
        onAddMenuOpenChange={setAddMenuOpen}
        onSelectAddDialog={startAddDialog}
      />

      {addError ? <ErrorBanner message={addError} onDismiss={() => setAddError(null)} /> : null}
      {sourcesQuery.isError && sourcesQuery.data ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-destructive py-1 pl-3 text-sm text-destructive"
        >
          <span>Couldn&apos;t refresh sources.</span>
          <Button
            size="sm"
            variant="outline"
            disabled={isRefetching}
            onClick={() => void sourcesQuery.refetch()}
          >
            {isRefetching ? "Retrying…" : "Retry"}
          </Button>
        </div>
      ) : null}

      <KnowledgeSourcesPanel
        canManage={canManage}
        isInitialLoading={isInitialLoading}
        isError={sourcesQuery.isError && !sourcesQuery.data}
        isRefetching={isRefetching}
        sources={sources}
        sorting={sorting}
        onRetry={() => sourcesQuery.refetch()}
        onAddFirstSource={() => setAddDialog("url")}
        onSortChange={handleSortChange}
        onDeleteSource={setDeleteTarget}
        retryingSourceId={
          processMutation.isPending ? (processMutation.variables?.sourceId ?? null) : null
        }
        onProcessSource={(source, action) => void handleProcessSource(source, action)}
      />

      <KnowledgeDialogs
        addDialog={addDialog}
        deleteTarget={deleteTarget}
        deleteError={deleteError}
        deletePending={deleteMutation.isPending}
        fileInputRef={fileInputRef}
        onAddDialogChange={setAddDialog}
        onDeleteOpenChange={(open) => {
          if (!open) closeDeleteDialog();
        }}
        onDeleteConfirm={() => {
          void handleDeleteConfirm();
        }}
        onError={handleSourceError}
        onSuccess={() => sourcesQuery.refetch()}
      />
    </div>
  );
}

function KnowledgeToolbar({
  canManage,
  addMenuOpen,
  isRefetching,
  readyCount,
  processingCount,
  failedCount,
  onAddMenuOpenChange,
  onSelectAddDialog,
}: {
  canManage: boolean;
  addMenuOpen: boolean;
  isRefetching: boolean;
  readyCount: number;
  processingCount: number;
  failedCount: number;
  onAddMenuOpenChange: (open: boolean) => void;
  onSelectAddDialog: (dialog: Exclude<AddDialog, null>) => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted-foreground tabular-nums">
        {readyCount} indexed
        {processingCount > 0 ? ` · ${processingCount} processing` : ""}
        {failedCount > 0 ? ` · ${failedCount} failed` : ""}
      </p>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {canManage ? (
          <DropdownMenu open={addMenuOpen} onOpenChange={onAddMenuOpenChange}>
            <DropdownMenuTrigger
              render={
                <Button
                  className="h-9 rounded-full px-3 shadow-none sm:px-4"
                  size="default"
                  aria-label="Add knowledge source"
                >
                  {isRefetching ? (
                    <Loader2 className="h-4 w-4 motion-safe:animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Add source
                  <ChevronDown className="hidden h-4 w-4 opacity-70 sm:inline" />
                </Button>
              }
            />
            <DropdownMenuContent align="end" sideOffset={10} className="w-80 p-2">
              <AddSourceMenu onSelect={onSelectAddDialog} />
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </div>
  );
}

function KnowledgeSourcesPanel({
  canManage,
  isInitialLoading,
  isError,
  isRefetching,
  sources,
  sorting,
  onRetry,
  onAddFirstSource,
  onSortChange,
  onDeleteSource,
  onProcessSource,
  retryingSourceId,
}: {
  canManage: boolean;
  isInitialLoading: boolean;
  isError: boolean;
  isRefetching: boolean;
  sources: KnowledgeBaseSource[];
  sorting: SortingState;
  onRetry: () => void;
  onAddFirstSource: () => void;
  onSortChange: (updater: SortingState | ((old: SortingState) => SortingState)) => void;
  onDeleteSource: (source: KnowledgeBaseSource) => void;
  onProcessSource: (source: KnowledgeBaseSource, action: "retry" | "sync") => void;
  retryingSourceId: string | null;
}) {
  return (
    <div className="overflow-hidden bg-transparent shadow-none [--card-spacing:0rem]">
      {isInitialLoading ? (
        <KnowledgeBaseSkeleton />
      ) : isError ? (
        <QueryErrorState onRetry={onRetry} />
      ) : sources.length === 0 ? (
        <KnowledgeEmptyState canManage={canManage} onAddFirstSource={onAddFirstSource} />
      ) : (
        <>
          <KnowledgeSourcesMobileList
            canManage={canManage}
            sources={sources}
            onDeleteSource={onDeleteSource}
            onProcessSource={onProcessSource}
            retryingSourceId={retryingSourceId}
          />
          <KnowledgeSourcesTable
            canManage={canManage}
            sources={sources}
            sorting={sorting}
            onSortChange={onSortChange}
            onDeleteSource={onDeleteSource}
            onProcessSource={onProcessSource}
            retryingSourceId={retryingSourceId}
          />
          <KnowledgeSourcesFooter
            visibleCount={sources.length}
            totalCount={sources.length}
            isRefetching={isRefetching}
          />
        </>
      )}
    </div>
  );
}

function KnowledgeEmptyState({
  canManage,
  onAddFirstSource,
}: {
  canManage: boolean;
  onAddFirstSource: () => void;
}) {
  return (
    <div className="py-6">
      <EmptyState
        icon={BookOpen}
        title="No knowledge sources yet"
        description="Add a website URL, document, or text snippet."
      >
        {canManage ? (
          <Button
            size="sm"
            className="h-9 rounded-full px-4 shadow-none"
            onClick={onAddFirstSource}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add source
          </Button>
        ) : null}
      </EmptyState>
    </div>
  );
}

function KnowledgeSourcesMobileList({
  canManage,
  sources,
  onDeleteSource,
  onProcessSource,
  retryingSourceId,
}: {
  canManage: boolean;
  sources: KnowledgeBaseSource[];
  onDeleteSource: (source: KnowledgeBaseSource) => void;
  onProcessSource: (source: KnowledgeBaseSource, action: "retry" | "sync") => void;
  retryingSourceId: string | null;
}) {
  return (
    <div className="divide-y divide-border md:hidden">
      {sources.map((source) => {
        const typeMeta = getSourceTypeMeta(source.sourceType);
        const Icon = typeMeta.icon;
        const fileName = getDocumentFileName(getStorageKey(source));
        const sourceType = source.sourceType.toLowerCase();
        const hasFileLabel = (sourceType === "file" || sourceType === "txt") && fileName;
        const primaryLabel = hasFileLabel ? fileName : source.displayName;
        const isFailed = source.status === "failed";
        const isReady = source.status === "ready" || source.status === "indexed";

        return (
          <div key={source.id} className="py-4">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center text-muted-foreground">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{primaryLabel}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <SourceTypeBadge sourceType={source.sourceType} />
                  <StatusBadge status={source.warning ? "partial" : source.status} />
                </div>
                {isFailed && source.lastError ? (
                  <p className="mt-2 flex items-start gap-1.5 border-l-2 border-destructive py-0.5 pl-2.5 text-xs text-destructive">
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span className="break-words">{source.lastError}</span>
                  </p>
                ) : null}
                {source.warning ? (
                  <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                    {source.warning}
                  </p>
                ) : null}
                <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                  <span>{source.chunkCount > 0 ? `${source.chunkCount} chunks` : "No chunks"}</span>
                  <span>
                    {isReady && source.lastFetchedAt
                      ? `Synced ${formatUpdatedAt(source.lastFetchedAt)}`
                      : formatUpdatedAt(source.updatedAt)}
                  </span>
                </div>
              </div>
              {canManage ? (
                <SourceActions
                  source={source}
                  onDeleteSource={onDeleteSource}
                  onProcessSource={onProcessSource}
                  isProcessing={retryingSourceId === source.id}
                />
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function KnowledgeSourcesFooter({
  visibleCount,
  totalCount,
  isRefetching,
}: {
  visibleCount: number;
  totalCount: number;
  isRefetching: boolean;
}) {
  return (
    <div className="flex items-center justify-between border-t border-border py-3.5 text-xs text-muted-foreground tabular-nums">
      <span>
        {visibleCount} of {totalCount} {totalCount === 1 ? "source" : "sources"}
      </span>
      {isRefetching ? (
        <span className="inline-flex items-center gap-1.5">
          <Loader2 className="h-3 w-3 motion-safe:animate-spin" />
          Refreshing…
        </span>
      ) : null}
    </div>
  );
}

function KnowledgeSourcesTable({
  canManage,
  sources,
  sorting,
  onSortChange,
  onDeleteSource,
  onProcessSource,
  retryingSourceId,
}: {
  canManage: boolean;
  sources: KnowledgeBaseSource[];
  sorting: SortingState;
  onSortChange: (updater: SortingState | ((old: SortingState) => SortingState)) => void;
  onDeleteSource: (source: KnowledgeBaseSource) => void;
  onProcessSource: (source: KnowledgeBaseSource, action: "retry" | "sync") => void;
  retryingSourceId: string | null;
}) {
  "use no memo";

  const columns: ColumnDef<typeof knowledgeTableFeatures, KnowledgeBaseSource>[] = [
    {
      id: "displayName",
      accessorKey: "displayName",
      header: "Source",
      cell: ({ row }) => <SourceIdentity source={row.original} />,
    },
    {
      id: "sourceType",
      accessorKey: "sourceType",
      header: "Type",
      cell: ({ row }) => <SourceTypeBadge sourceType={row.original.sourceType} />,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <StatusBadge status={row.original.warning ? "partial" : row.original.status} />
      ),
    },
    {
      id: "chunkCount",
      accessorKey: "chunkCount",
      header: "Chunks",
      cell: ({ row }) => (
        <span className="text-sm text-foreground/80 tabular-nums">
          {row.original.chunkCount > 0 ? row.original.chunkCount : "—"}
        </span>
      ),
    },
    {
      id: "updatedAt",
      accessorKey: "updatedAt",
      header: "Last updated",
      cell: ({ row }) => {
        const source = row.original;
        const isReady = source.status === "ready" || source.status === "indexed";
        return (
          <div className="space-y-0.5 tabular-nums">
            <span className="block text-sm text-foreground/75">
              {formatUpdatedAt(source.updatedAt)}
            </span>
            {isReady && source.lastFetchedAt ? (
              <span className="block text-[11px] text-muted-foreground">
                Synced {formatUpdatedAt(source.lastFetchedAt)}
              </span>
            ) : null}
          </div>
        );
      },
    },
  ];
  if (canManage) {
    columns.push({
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => (
        <SourceActions
          source={row.original}
          onDeleteSource={onDeleteSource}
          onProcessSource={onProcessSource}
          isProcessing={retryingSourceId === row.original.id}
        />
      ),
    });
  }

  const table = useTable({
    features: knowledgeTableFeatures,
    data: sources,
    columns,
    state: { sorting },
    onSortingChange: onSortChange,
  });
  const rows = table.getRowModel().rows;

  return (
    <>
      <Table className="hidden table-fixed md:table">
        <colgroup>
          <col className="w-[30%]" />
          <col className="w-[14%]" />
          <col className="w-[16%]" />
          <col className="w-[12%]" />
          <col className="w-[18%]" />
          <col className="w-[10%]" />
        </colgroup>
        <TableHeader className="border-b border-border/60">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="border-border/60 hover:bg-transparent">
              {headerGroup.headers.map((header) => (
                <TableHead
                  key={header.id}
                  className={cn(
                    "h-auto px-5 py-4 text-[12px] font-medium text-foreground/60",
                    header.column.id === "actions" && "text-right",
                  )}
                >
                  {header.isPlaceholder ? null : header.column.getCanSort() ? (
                    <SortHeader header={header} />
                  ) : (
                    <span>{flexRender(header.column.columnDef.header, header.getContext())}</span>
                  )}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody className="text-[13px]">
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="h-32 text-center text-muted-foreground"
              >
                <span className="inline-flex items-center gap-2">
                  <Inbox className="h-4 w-4" />
                  No sources match the current sort.
                </span>
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => (
              <TableRow key={row.id} className="border-border/60 hover:bg-muted/30">
                {row.getAllCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cn(
                      "whitespace-normal px-5 py-4 align-middle",
                      cell.column.id === "actions" && "text-right",
                    )}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </>
  );
}

function SortHeader({
  header,
}: {
  header: Header<typeof knowledgeTableFeatures, KnowledgeBaseSource, unknown>;
}) {
  const sortDirection = header.column.getIsSorted();

  return (
    <button
      type="button"
      className="inline-flex cursor-pointer items-center gap-1.5 text-left transition-colors hover:text-foreground"
      onClick={header.column.getToggleSortingHandler()}
    >
      {flexRender(header.column.columnDef.header, header.getContext())}
      {sortDirection === "asc" ? (
        <ChevronUp className="h-3.5 w-3.5" />
      ) : sortDirection === "desc" ? (
        <ChevronDown className="h-3.5 w-3.5" />
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
      )}
    </button>
  );
}

function SourceIdentity({ source }: { source: KnowledgeBaseSource }) {
  const typeMeta = getSourceTypeMeta(source.sourceType);
  const Icon = typeMeta.icon;
  const fileName = getDocumentFileName(getStorageKey(source));
  const sourceType = source.sourceType.toLowerCase();
  const hasFileLabel = (sourceType === "file" || sourceType === "txt") && fileName;
  const primaryLabel = hasFileLabel ? fileName : source.displayName;
  const secondaryLabel =
    hasFileLabel && source.displayName !== fileName
      ? source.displayName
      : sourceType === "website" || sourceType === "sitemap"
        ? (source.canonicalUrl ?? source.displayName)
        : null;

  return (
    <div className="flex min-w-0 items-center gap-3.5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center text-muted-foreground">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <p className="truncate text-sm font-medium text-foreground">{primaryLabel}</p>
        {secondaryLabel ? (
          <p className="truncate text-[12px] text-muted-foreground">{secondaryLabel}</p>
        ) : null}
        {source.status === "failed" && source.lastError ? (
          <p className="flex items-center gap-1.5 text-xs text-destructive">
            <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="line-clamp-1">{source.lastError}</span>
          </p>
        ) : null}
        {source.warning ? (
          <p className="line-clamp-2 text-xs text-amber-700 dark:text-amber-300">
            {source.warning}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function SourceActions({
  source,
  onDeleteSource,
  onProcessSource,
  isProcessing,
}: {
  source: KnowledgeBaseSource;
  onDeleteSource: (source: KnowledgeBaseSource) => void;
  onProcessSource: (source: KnowledgeBaseSource, action: "retry" | "sync") => void;
  isProcessing: boolean;
}) {
  const sourceType = source.sourceType.toLowerCase();
  const canSync = source.status === "ready" && ["website", "sitemap"].includes(sourceType);
  const canReindex = source.status === "ready" && ["file", "text", "txt"].includes(sourceType);
  const canRetry =
    source.status === "failed" &&
    ["website", "sitemap", "file", "text", "txt"].includes(sourceType);

  return (
    <div className="flex items-center justify-end gap-1.5">
      {canRetry ? (
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={isProcessing}
          onClick={() => onProcessSource(source, "retry")}
        >
          {isProcessing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          {isProcessing ? "Retrying…" : "Retry"}
        </Button>
      ) : null}

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="cursor-pointer text-muted-foreground hover:text-foreground"
              aria-label={`Open actions for ${source.displayName}`}
            >
              <Ellipsis className="h-4 w-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" sideOffset={8} className="w-44">
          {canSync || canReindex ? (
            <DropdownMenuItem
              className="cursor-pointer gap-2"
              disabled={isProcessing}
              onClick={() => onProcessSource(source, "sync")}
            >
              {isProcessing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {isProcessing
                ? canReindex
                  ? "Reindexing…"
                  : "Starting…"
                : canReindex
                  ? "Reindex"
                  : "Sync now"}
            </DropdownMenuItem>
          ) : null}
          {canRetry ? (
            <DropdownMenuItem
              className="cursor-pointer gap-2 text-destructive"
              disabled={isProcessing}
              onClick={() => onProcessSource(source, "retry")}
            >
              {isProcessing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {isProcessing ? "Retrying…" : "Retry indexing"}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            className="cursor-pointer gap-2 text-destructive"
            variant="destructive"
            onClick={() => onDeleteSource(source)}
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function SourceTypeBadge({ sourceType }: { sourceType: string }) {
  const meta = getSourceTypeMeta(sourceType);
  const Icon = meta.icon;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <Icon className="size-3.5 shrink-0" />
      {meta.label}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const meta = getStatusMeta(status);
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", meta.className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

function QueryErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <AlertCircle className="mb-2 size-5 text-destructive" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-foreground">Couldn&apos;t load sources</h3>
      <Button size="sm" variant="outline" className="mt-3 h-8" onClick={onRetry}>
        <RefreshCw className="mr-1.5 size-3.5" aria-hidden="true" />
        Retry
      </Button>
    </div>
  );
}

function ErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 border-l-2 border-destructive py-1 pl-3 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="flex-1">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="text-xs text-destructive/80 hover:text-destructive"
        aria-label="Dismiss"
      >
        Dismiss
      </button>
    </div>
  );
}

function AddSourceMenu({ onSelect }: { onSelect: (dialog: Exclude<AddDialog, null>) => void }) {
  const items: Array<{
    dialog: Exclude<AddDialog, null>;
    label: string;
    description: string;
    icon: ComponentType<{ className?: string }>;
  }> = [
    {
      dialog: "url",
      label: "Add website URL",
      description: "Crawl pages from a website",
      icon: Globe,
    },
    {
      dialog: "upload",
      label: "Upload document",
      description: "PDF, DOCX, TXT up to 50MB",
      icon: Upload,
    },
    {
      dialog: "manual",
      label: "Add text manually",
      description: "Paste text directly",
      icon: ScrollText,
    },
    {
      dialog: "sitemap",
      label: "Import from sitemap",
      description: "Import up to 25 URLs from sitemap.xml",
      icon: ListTree,
    },
  ];

  return (
    <>
      {items.map((item) => (
        <DropdownMenuItem
          key={item.dialog}
          className="cursor-pointer items-start gap-3 rounded-2xl px-3 py-3"
          closeOnClick={false}
          onClick={() => onSelect(item.dialog)}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center text-muted-foreground">
            <item.icon className="h-4 w-4" />
          </span>
          <span className="space-y-0.5">
            <span className="block text-sm font-medium text-foreground">{item.label}</span>
            <span className="block text-xs text-muted-foreground">{item.description}</span>
          </span>
        </DropdownMenuItem>
      ))}
    </>
  );
}

function KnowledgeDialogs({
  addDialog,
  deleteTarget,
  deleteError,
  deletePending,
  fileInputRef,
  onAddDialogChange,
  onDeleteOpenChange,
  onDeleteConfirm,
  onError,
  onSuccess,
}: {
  addDialog: AddDialog;
  deleteTarget: KnowledgeBaseSource | null;
  deleteError: string | null;
  deletePending: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onAddDialogChange: (dialog: AddDialog) => void;
  onDeleteOpenChange: (open: boolean) => void;
  onDeleteConfirm: () => void;
  onError: (message: string) => void;
  onSuccess: () => void;
}) {
  return (
    <>
      <UrlDialog
        open={addDialog === "url"}
        onOpenChange={(open) => onAddDialogChange(open ? "url" : null)}
        onSuccess={onSuccess}
        onError={onError}
      />
      <UploadDialog
        open={addDialog === "upload"}
        onOpenChange={(open) => onAddDialogChange(open ? "upload" : null)}
        onSuccess={onSuccess}
        onError={onError}
        fileInputRef={fileInputRef}
      />
      <ManualDialog
        open={addDialog === "manual"}
        onOpenChange={(open) => onAddDialogChange(open ? "manual" : null)}
        onSuccess={onSuccess}
        onError={onError}
      />
      <SitemapDialog
        open={addDialog === "sitemap"}
        onOpenChange={(open) => onAddDialogChange(open ? "sitemap" : null)}
        onSuccess={onSuccess}
        onError={onError}
      />
      <DeleteConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={onDeleteOpenChange}
        source={deleteTarget}
        onConfirm={onDeleteConfirm}
        pending={deletePending}
        error={deleteError}
      />
    </>
  );
}

function DeleteConfirmDialog({
  open,
  onOpenChange,
  source,
  onConfirm,
  pending,
  error,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  source: KnowledgeBaseSource | null;
  onConfirm: () => void;
  pending: boolean;
  error: string | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Delete this source?</DialogTitle>
          <DialogDescription>
            {source?.displayName
              ? `"${source.displayName}" will be removed and its chunks deleted.`
              : "This source will be removed and its chunks deleted."}
          </DialogDescription>
        </DialogHeader>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm} disabled={pending}>
            {pending ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="mr-1.5 h-4 w-4" />
            )}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type AddDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  onError: (message: string) => void;
};

function UrlDialog({ open, onOpenChange, onSuccess, onError }: AddDialogProps) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const mutation = useAddUrlSource();

  async function handleSubmit(formData: FormData) {
    const parsed = urlFormSchema.safeParse({
      title: formData.get("title"),
      sourceUrl: formData.get("sourceUrl"),
    });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? "Check the URL details.");
      return;
    }
    setValidationError(null);
    try {
      await mutation.mutateAsync(parsed.data);
      setTitle("");
      setUrl("");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not process that URL.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setValidationError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Add website URL</DialogTitle>
        </DialogHeader>
        <form className="space-y-4" action={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="kb-url-title">Title</Label>
            <Input
              id="kb-url-title"
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Help Center"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="kb-url-sourceUrl">URL</Label>
            <Input
              id="kb-url-sourceUrl"
              name="sourceUrl"
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://example.com/docs"
              required
            />
          </div>
          {validationError ? <p className="text-sm text-destructive">{validationError}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Add URL source
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function UploadDialog({
  open,
  onOpenChange,
  onSuccess,
  onError,
  fileInputRef,
}: AddDialogProps & { fileInputRef: RefObject<HTMLInputElement | null> }) {
  const mutation = useUploadRagDocument();
  const [validationError, setValidationError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setValidationError(null);
    try {
      await mutation.mutateAsync(formData);
      form.reset();
      if (fileInputRef.current) fileInputRef.current.value = "";
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Upload failed");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setValidationError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Upload document</DialogTitle>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="kb-upload-file">File</Label>
            <Input id="kb-upload-file" name="file" type="file" ref={fileInputRef} required />
          </div>
          {validationError ? <p className="text-sm text-destructive">{validationError}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Upload
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ManualDialog({ open, onOpenChange, onSuccess, onError }: AddDialogProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const mutation = useAddManualTextSource();

  async function handleSubmit(formData: FormData) {
    const parsed = manualFormSchema.safeParse({
      title: formData.get("title"),
      content: formData.get("content"),
    });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? "Check the text details.");
      return;
    }
    setValidationError(null);
    try {
      await mutation.mutateAsync(parsed.data);
      setTitle("");
      setContent("");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not process that text.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setValidationError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Add text manually</DialogTitle>
        </DialogHeader>
        <form className="space-y-4" action={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="kb-manual-title">Title</Label>
            <Input
              id="kb-manual-title"
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="FAQ answers"
              required
              maxLength={120}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="kb-manual-content">Content</Label>
            <Textarea
              id="kb-manual-content"
              name="content"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="Paste the content you want to index..."
              required
              maxLength={100_000}
              className="min-h-[180px] resize-y"
            />
          </div>
          {validationError ? <p className="text-sm text-destructive">{validationError}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Add text
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SitemapDialog({ open, onOpenChange, onSuccess, onError }: AddDialogProps) {
  const [title, setTitle] = useState("");
  const [sitemapUrl, setSitemapUrl] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const mutation = useImportSitemapSource();

  async function handleSubmit(formData: FormData) {
    const parsed = sitemapFormSchema.safeParse({
      title: formData.get("title"),
      sourceUrl: formData.get("sourceUrl"),
    });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? "Check the sitemap details.");
      return;
    }
    setValidationError(null);
    try {
      await mutation.mutateAsync(parsed.data);
      setTitle("");
      setSitemapUrl("");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not process that sitemap.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setValidationError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Import from sitemap</DialogTitle>
        </DialogHeader>
        <form className="space-y-4" action={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="kb-sitemap-title">Title</Label>
            <Input
              id="kb-sitemap-title"
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Docs sitemap"
              required
              maxLength={120}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="kb-sitemap-sourceUrl">Sitemap URL</Label>
            <Input
              id="kb-sitemap-sourceUrl"
              name="sourceUrl"
              type="url"
              value={sitemapUrl}
              onChange={(event) => setSitemapUrl(event.target.value)}
              placeholder="https://example.com/sitemap.xml"
              required
            />
          </div>
          {validationError ? <p className="text-sm text-destructive">{validationError}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Import sitemap
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
