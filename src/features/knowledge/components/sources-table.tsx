import { useMemo, useState, type KeyboardEvent, type MouseEvent } from "react";
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  tableFeatures,
  useTable,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";

import {
  AlertTriangle,
  BookOpen,
  FileText,
  Globe,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DataTablePagination,
  DataTableSortableHeader,
  type DataTableDensity,
  type DataTableToggleableColumn,
  type DataTableViewMode,
} from "@/components/ui/data-table";
import { getAriaSort } from "@/components/ui/data-table-utils";
import { EmptyState } from "@/components/ui/empty-state";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isProcessingClaimStale } from "@/features/knowledge/processing";
import type { KnowledgeDocumentRow } from "@/features/knowledge/server-fn";
import { cn } from "@/lib/utils";

import {
  canResyncSource,
  formatDateTime,
  formatShortDate,
  sourceStatusClass,
  sourceStatusLabel,
  sourceTypeLabel,
  typeMatchesFilter,
  type StatusFilter,
  type TypeFilter,
} from "./knowledge-utils";
import {
  SourcesCardGrid,
  SourcesSelectionBar,
  SourcesTableToolbar,
  type SourceCardGridItem,
} from "./sources-table-views";

type SourceColumnMeta = {
  label?: string;
  align?: "left" | "right";
  headerClassName?: string;
  cellClassName?: string;
};

type SourceTableMeta = {
  canManage: boolean;
  actionBusy: boolean;
  syncingId: string | null;
  togglingSourceId: string | null;
  onOpenSource: (id: string) => void;
  onResync: (id: string) => void;
  onToggleSource: (doc: KnowledgeDocumentRow) => void;
  onRequestDelete: (doc: KnowledgeDocumentRow) => void;
};

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  columnVisibilityFeature,
  rowSortingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
  },
  tableMeta: {} as SourceTableMeta,
  columnMeta: {} as SourceColumnMeta,
});

const helper = createColumnHelper<typeof features, KnowledgeDocumentRow>();
const EMPTY_DOCS: KnowledgeDocumentRow[] = [];

const selectColumn = helper.display({
  id: "select",
  enableHiding: false,
  enableSorting: false,
  header: ({ table }) => {
    const allSelected = table.getIsAllPageRowsSelected();
    const someSelected = table.getIsSomePageRowsSelected();
    return (
      <Checkbox
        checked={allSelected}
        indeterminate={someSelected && !allSelected}
        onCheckedChange={(checked) => table.toggleAllPageRowsSelected(Boolean(checked))}
        aria-label={allSelected ? "Clear page selection" : "Select page"}
        className="size-4"
      />
    );
  },
  cell: ({ row }) => (
    <div className="flex items-center justify-center">
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(checked, details) => {
          const shiftKey =
            typeof details.event === "object" &&
            details.event !== null &&
            "shiftKey" in details.event &&
            Boolean(details.event.shiftKey);
          row.getToggleSelectedHandler()({ target: { checked }, shiftKey });
        }}
        aria-label={`Select ${row.original.title}`}
        className="size-4"
      />
    </div>
  ),
  meta: { headerClassName: "w-10", cellClassName: "w-10" },
});

const titleColumn = helper.accessor("title", {
  id: "title",
  header: "Source",
  enableHiding: false,
  cell: ({ row, table }) => {
    const meta = table.options.meta;
    if (!meta) return null;
    const doc = row.original;
    const isUrl = doc.sourceType === "URL" || doc.sourceType === "SITEMAP";
    return (
      <div className="flex min-w-0 items-start gap-2">
        {isUrl ? (
          <Globe className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        ) : (
          <FileText className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <button
            type="button"
            className="block max-w-full truncate rounded-lg text-left text-sm font-medium text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onClick={(event) => {
              event.stopPropagation();
              meta.onOpenSource(doc.id);
            }}
          >
            {doc.title}
          </button>
          {doc.sourceUrl && (
            <p className="truncate text-xs text-muted-foreground" title={doc.sourceUrl}>
              {doc.sourceUrl}
            </p>
          )}
          {doc.errorMessage && (
            <p
              className={cn(
                "line-clamp-1 text-xs break-words",
                doc.status === "FAILED" ? "text-destructive-foreground" : "text-muted-foreground",
              )}
            >
              {doc.errorMessage}
            </p>
          )}
        </div>
      </div>
    );
  },
  meta: { label: "Source", headerClassName: "min-w-60", cellClassName: "min-w-60 max-w-md" },
});

const typeColumn = helper.accessor("sourceType", {
  id: "sourceType",
  header: "Type",
  filterFn: (row, _columnId, filterValue) => {
    if (!filterValue || filterValue === "ALL") return true;
    return typeMatchesFilter(row.original.sourceType, filterValue as TypeFilter);
  },
  cell: ({ row }) => (
    <span className="text-xs whitespace-nowrap text-muted-foreground">
      {sourceTypeLabel(row.original.sourceType)}
    </span>
  ),
  meta: { label: "Type", headerClassName: "w-24", cellClassName: "w-24" },
});

const statusColumn = helper.accessor("status", {
  id: "status",
  header: "Status",
  filterFn: (row, _columnId, filterValue) => {
    if (!filterValue || filterValue === "ALL") return true;
    if (filterValue === "FAILED") {
      return (
        row.original.status === "FAILED" ||
        (row.original.status === "PROCESSING" && isProcessingClaimStale(row.original.updatedAt))
      );
    }
    return row.original.status === filterValue;
  },
  cell: ({ row }) => {
    const doc = row.original;
    const staleProcessing = doc.status === "PROCESSING" && isProcessingClaimStale(doc.updatedAt);
    return (
      <span
        className={cn(
          "inline-flex h-6 items-center gap-1 rounded-sm px-2 text-xs font-medium whitespace-nowrap",
          sourceStatusClass(doc.status, staleProcessing),
        )}
      >
        {doc.status === "PROCESSING" && !staleProcessing && (
          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        )}
        {staleProcessing && <AlertTriangle className="size-3" aria-hidden="true" />}
        {sourceStatusLabel(doc.status, staleProcessing)}
      </span>
    );
  },
  meta: { label: "Status", headerClassName: "w-32", cellClassName: "w-32" },
});

const chunksColumn = helper.accessor("chunkCount", {
  id: "chunkCount",
  header: "Chunks",
  cell: ({ row }) => (
    <span className="text-xs text-muted-foreground tabular-nums">{row.original.chunkCount}</span>
  ),
  meta: { label: "Chunks", align: "right", headerClassName: "w-24", cellClassName: "w-24" },
});

const revisionColumn = helper.accessor((row) => row.revisionNumber ?? 0, {
  id: "revisionNumber",
  header: "Revision",
  cell: ({ row }) => (
    <span className="text-xs text-muted-foreground tabular-nums">
      {row.original.revisionNumber !== null ? `v${row.original.revisionNumber}` : "—"}
    </span>
  ),
  meta: { label: "Revision", align: "right", headerClassName: "w-24", cellClassName: "w-24" },
});

const lastSyncedColumn = helper.accessor((row) => row.lastSyncedAt ?? "", {
  id: "lastSyncedAt",
  header: "Last synced",
  cell: ({ row }) => (
    <span
      className="text-xs whitespace-nowrap text-muted-foreground tabular-nums"
      title={formatDateTime(row.original.lastSyncedAt)}
    >
      {row.original.lastSyncedAt ? formatShortDate(row.original.lastSyncedAt) : "Never"}
    </span>
  ),
  meta: { label: "Last synced", align: "right", headerClassName: "w-28", cellClassName: "w-28" },
});

const updatedColumn = helper.accessor("updatedAt", {
  id: "updatedAt",
  header: "Updated",
  cell: ({ row }) => (
    <span
      className="text-xs whitespace-nowrap text-muted-foreground tabular-nums"
      title={formatDateTime(row.original.updatedAt)}
    >
      {formatShortDate(row.original.updatedAt)}
    </span>
  ),
  meta: { label: "Updated", align: "right", headerClassName: "w-28", cellClassName: "w-28" },
});

const actionsColumn = helper.display({
  id: "actions",
  enableHiding: false,
  enableSorting: false,
  header: () => <span className="sr-only">Actions</span>,
  cell: ({ row, table }) => {
    const meta = table.options.meta;
    if (!meta?.canManage) return null;
    const doc = row.original;
    const showResync = canResyncSource(doc);
    const syncing = meta.syncingId === doc.id;
    const toggling = meta.togglingSourceId === doc.id;
    const rowBusy = meta.actionBusy;
    return (
      <div className="flex items-center justify-end gap-1">
        {showResync && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Sync ${doc.title}`}
                  disabled={rowBusy}
                  onClick={() => meta.onResync(doc.id)}
                  className="size-9 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground sm:size-8"
                >
                  <RefreshCw
                    className={cn("size-4", syncing && "animate-spin")}
                    aria-hidden="true"
                  />
                </Button>
              }
            />
            <TooltipContent side="top">
              {doc.status === "FAILED" ? "Retry sync" : "Sync source"}
            </TooltipContent>
          </Tooltip>
        )}
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`${doc.status === "DISABLED" ? "Enable" : "Disable"} ${doc.title}`}
                disabled={rowBusy}
                onClick={() => meta.onToggleSource(doc)}
                className="size-9 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground sm:size-8"
              >
                {toggling ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : doc.status === "DISABLED" ? (
                  <Play className="size-4" aria-hidden="true" />
                ) : (
                  <Pause className="size-4" aria-hidden="true" />
                )}
              </Button>
            }
          />
          <TooltipContent side="top">
            {doc.status === "DISABLED" ? "Enable source" : "Disable source"}
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Delete ${doc.title}`}
                disabled={rowBusy}
                onClick={() => meta.onRequestDelete(doc)}
                className="size-9 rounded-full text-muted-foreground hover:bg-destructive-muted hover:text-destructive-foreground sm:size-8"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            }
          />
          <TooltipContent side="top">Delete source</TooltipContent>
        </Tooltip>
      </div>
    );
  },
  meta: { headerClassName: "w-28", cellClassName: "w-28" },
});

const MANAGER_SOURCE_COLUMNS = helper.columns([
  selectColumn,
  titleColumn,
  typeColumn,
  statusColumn,
  chunksColumn,
  revisionColumn,
  lastSyncedColumn,
  updatedColumn,
  actionsColumn,
]);

const VIEWER_SOURCE_COLUMNS = helper.columns([
  titleColumn,
  typeColumn,
  statusColumn,
  chunksColumn,
  revisionColumn,
  lastSyncedColumn,
  updatedColumn,
]);

const INTERACTIVE_DESCENDANT =
  "button,a,input,[role='checkbox'],[role='switch'],[data-slot='checkbox'],[data-slot='switch']";

function SourcesListTable({
  table,
  canManage,
  syncingId,
  togglingSourceId,
  bulkBusy,
  density,
  onOpenSource,
}: {
  table: ReturnType<typeof useTable<typeof features, KnowledgeDocumentRow>>;
  canManage: boolean;
  syncingId: string | null;
  togglingSourceId: string | null;
  bulkBusy: "enable" | "disable" | "delete" | "sync" | null;
  density: DataTableDensity;
  onOpenSource: (id: string) => void;
}) {
  const rowPadClass = density === "compact" ? "py-2" : "py-3";

  function handleRowClick(event: MouseEvent<HTMLTableRowElement>, docId: string) {
    if ((event.target as HTMLElement | null)?.closest(INTERACTIVE_DESCENDANT)) return;
    onOpenSource(docId);
  }

  function handleRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, docId: string) {
    if (event.key !== "Enter" && event.key !== " ") return;
    if ((event.target as HTMLElement | null)?.closest(INTERACTIVE_DESCENDANT)) return;
    event.preventDefault();
    onOpenSource(docId);
  }

  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table
        className={cn("w-full text-left text-sm", canManage ? "min-w-[740px]" : "min-w-[540px]")}
      >
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const colMeta = header.column.columnDef.meta;
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={
                      header.column.getCanSort()
                        ? getAriaSort(header.column.getIsSorted())
                        : undefined
                    }
                    className={cn(
                      "px-3 py-2 font-medium",
                      colMeta?.align === "right" ? "text-right" : "text-left",
                      colMeta?.headerClassName,
                    )}
                  >
                    {header.isPlaceholder ? null : colMeta?.label ? (
                      <DataTableSortableHeader
                        label={colMeta.label}
                        canSort={header.column.getCanSort()}
                        sorted={header.column.getIsSorted()}
                        onToggleSort={header.column.getToggleSortingHandler()}
                        align={colMeta.align}
                      />
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => {
            const doc = row.original;
            const rowBusy =
              syncingId === doc.id || togglingSourceId === doc.id || bulkBusy !== null;
            const selected = row.getIsSelected();
            return (
              <tr
                key={row.id}
                aria-busy={rowBusy || undefined}
                onClick={(event) => handleRowClick(event, doc.id)}
                onKeyDown={(event) => handleRowKeyDown(event, doc.id)}
                className={cn(
                  "cursor-pointer transition-[background-color] duration-150 ease-out",
                  selected ? "bg-active-subtle" : "hover:bg-hover-subtle",
                )}
              >
                {row.getVisibleCells().map((cell) => {
                  const colMeta = cell.column.columnDef.meta;
                  return (
                    // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- cell content is rendered by the table adapter
                    <td
                      key={cell.id}
                      className={cn(
                        "px-3 align-middle first:rounded-l-xl last:rounded-r-xl",
                        rowPadClass,
                        colMeta?.align === "right" && "text-right",
                        colMeta?.cellClassName,
                      )}
                    >
                      <table.FlexRender cell={cell} />
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function SourcesTable({
  documents,
  canManage,
  statusFilter,
  onStatusFilterChange,
  actionBusy,
  bulkBusy,
  syncingId,
  togglingSourceId,
  syncProgress,
  onOpenSource,
  onOpenComposer,
  onResync,
  onSyncMany,
  onToggleSource,
  onBulkSetEnabled,
  onRequestDelete,
  onRequestBulkDelete,
}: {
  documents: KnowledgeDocumentRow[];
  canManage: boolean;
  statusFilter: StatusFilter;
  onStatusFilterChange: (next: StatusFilter) => void;
  actionBusy: boolean;
  bulkBusy: "enable" | "disable" | "delete" | "sync" | null;
  syncingId: string | null;
  togglingSourceId: string | null;
  syncProgress: string | null;
  onOpenSource: (id: string) => void;
  onOpenComposer: () => void;
  onResync: (id: string) => void;
  onSyncMany: (docs: KnowledgeDocumentRow[]) => Promise<boolean>;
  onToggleSource: (doc: KnowledgeDocumentRow) => void;
  onBulkSetEnabled: (ids: string[], enabled: boolean) => Promise<boolean>;
  onRequestDelete: (doc: KnowledgeDocumentRow) => void;
  onRequestBulkDelete: (ids: string[], clearSelection: () => void) => void;
}) {
  const [globalFilter, setGlobalFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [sorting, setSorting] = useState<SortingState>([{ id: "updatedAt", desc: true }]);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({
    revisionNumber: false,
    lastSyncedAt: false,
  });
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [viewMode, setViewMode] = useState<DataTableViewMode>("table");
  const [density, setDensity] = useState<DataTableDensity>("comfortable");

  const data = useMemo(() => (documents.length > 0 ? documents : EMPTY_DOCS), [documents]);

  const columnFilters = useMemo<ColumnFiltersState>(() => {
    const next: ColumnFiltersState = [];
    if (statusFilter !== "ALL") next.push({ id: "status", value: statusFilter });
    if (typeFilter !== "ALL") next.push({ id: "sourceType", value: typeFilter });
    return next;
  }, [statusFilter, typeFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      ALL: documents.length,
      READY: 0,
      PROCESSING: 0,
      FAILED: 0,
      DISABLED: 0,
    };
    for (const doc of documents) {
      if (doc.status === "READY") counts.READY += 1;
      else if (doc.status === "DISABLED") counts.DISABLED += 1;
      else if (doc.status === "FAILED") counts.FAILED += 1;
      else if (doc.status === "PROCESSING") {
        if (isProcessingClaimStale(doc.updatedAt)) counts.FAILED += 1;
        else counts.PROCESSING += 1;
      }
    }
    return counts;
  }, [documents]);

  const syncableCount = useMemo(() => documents.filter(canResyncSource).length, [documents]);

  const meta: SourceTableMeta = {
    canManage,
    actionBusy,
    syncingId,
    togglingSourceId,
    onOpenSource,
    onResync,
    onToggleSource,
    onRequestDelete,
  };

  const table = useTable({
    features,
    columns: canManage ? MANAGER_SOURCE_COLUMNS : VIEWER_SOURCE_COLUMNS,
    data,
    meta,
    getRowId: (row) => row.id,
    globalFilterFn: (row, _columnId, rawValue) => {
      const query = String(rawValue ?? "")
        .trim()
        .toLowerCase();
      if (!query) return true;
      const doc = row.original;
      return [doc.title, doc.sourceUrl ?? "", doc.status, doc.sourceType, doc.errorMessage ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(query);
    },
    state: { globalFilter, columnFilters, sorting, columnVisibility, rowSelection, pagination },
    onGlobalFilterChange: (updater) => {
      setGlobalFilter(updater);
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    },
    onColumnFiltersChange: () => setPagination((prev) => ({ ...prev, pageIndex: 0 })),
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
  });

  const filteredRows = table.getPrePaginatedRowModel().rows;
  const pageRows = table.getRowModel().rows;
  const selectedIds = useMemo(
    () => Object.keys(rowSelection).filter((id) => rowSelection[id]),
    [rowSelection],
  );
  const selectedDocs = useMemo(
    () => documents.filter((doc) => Boolean(rowSelection[doc.id])),
    [documents, rowSelection],
  );
  const gridItems: SourceCardGridItem[] = pageRows.map((row) => ({
    id: row.id,
    doc: row.original,
    isSelected: row.getIsSelected(),
    onToggleSelected: (checked, shiftKey) => {
      row.getToggleSelectedHandler()({ target: { checked }, shiftKey });
    },
  }));

  const hasActiveFilter =
    globalFilter.trim().length > 0 || statusFilter !== "ALL" || typeFilter !== "ALL";

  const toggleableColumns: DataTableToggleableColumn[] = table
    .getAllLeafColumns()
    .filter((column) => column.getCanHide())
    .map((column) => ({
      id: column.id,
      label: column.columnDef.meta?.label ?? column.id,
      isVisible: column.getIsVisible(),
      onToggle: (visible) => column.toggleVisibility(visible),
    }));

  function resetFilters() {
    setGlobalFilter("");
    setTypeFilter("ALL");
    onStatusFilterChange("ALL");
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }

  function clearSelection() {
    table.resetRowSelection(true);
  }

  function selectAllFiltered() {
    const next: RowSelectionState = {};
    for (const row of filteredRows) next[row.id] = true;
    setRowSelection(next);
  }

  if (documents.length === 0) {
    return (
      <EmptyState
        mode="pane"
        icon={BookOpen}
        title="No sources indexed."
        titleAs="h2"
        className="mt-4 min-h-48 rounded-2xl bg-surface-subtle"
      >
        <Button
          disabled={!canManage}
          type="button"
          onClick={onOpenComposer}
          className="min-h-11 gap-2 rounded-full px-4 text-sm sm:min-h-9"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add source
        </Button>
      </EmptyState>
    );
  }

  return (
    <section className="mt-4 space-y-3" aria-label="Sources">
      <SourcesTableToolbar
        globalFilter={globalFilter}
        typeFilter={typeFilter}
        statusFilter={statusFilter}
        statusCounts={statusCounts}
        hasActiveFilter={hasActiveFilter}
        canManage={canManage}
        syncableCount={syncableCount}
        actionBusy={actionBusy}
        bulkBusy={bulkBusy}
        syncProgress={syncProgress}
        viewMode={viewMode}
        toggleableColumns={toggleableColumns}
        density={density}
        onSearchChange={(value) => table.setGlobalFilter(value)}
        onTypeFilterChange={(next) => {
          setTypeFilter(next);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        onStatusFilterChange={(next) => {
          onStatusFilterChange(next);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        onResetFilters={resetFilters}
        onSyncAll={() => void onSyncMany(documents)}
        onDensityChange={setDensity}
        onViewModeChange={setViewMode}
      />

      {canManage && (
        <SourcesSelectionBar
          selectedDocs={selectedDocs}
          selectedIds={selectedIds}
          filteredCount={filteredRows.length}
          actionBusy={actionBusy}
          onSelectAllFiltered={selectAllFiltered}
          onClearSelection={clearSelection}
          onSyncMany={onSyncMany}
          onBulkSetEnabled={onBulkSetEnabled}
          onRequestBulkDelete={onRequestBulkDelete}
        />
      )}

      {filteredRows.length === 0 ? (
        <EmptyState
          mode="inline"
          icon={Search}
          title="No matching sources."
          titleAs="h2"
          className="min-h-32 rounded-2xl bg-surface-subtle"
        >
          <Button
            type="button"
            variant="secondary"
            onClick={resetFilters}
            className="min-h-11 rounded-full px-4 text-sm sm:min-h-9"
          >
            Clear filters
          </Button>
        </EmptyState>
      ) : viewMode === "table" ? (
        <SourcesListTable
          table={table}
          canManage={canManage}
          syncingId={syncingId}
          togglingSourceId={togglingSourceId}
          bulkBusy={bulkBusy}
          density={density}
          onOpenSource={onOpenSource}
        />
      ) : (
        <SourcesCardGrid items={gridItems} canManage={canManage} onOpenSource={onOpenSource} />
      )}

      <DataTablePagination
        pageIndex={pagination.pageIndex}
        pageSize={pagination.pageSize}
        totalRows={filteredRows.length}
        pageCount={table.getPageCount()}
        canPreviousPage={table.getCanPreviousPage()}
        canNextPage={table.getCanNextPage()}
        onPageIndexChange={(pageIndex) => table.setPageIndex(pageIndex)}
        onPageSizeChange={(pageSize) => table.setPageSize(pageSize)}
      />
    </section>
  );
}
