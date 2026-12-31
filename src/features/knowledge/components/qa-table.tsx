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
  type Row,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";

import { BookOpen, Loader2, Pencil, Plus, Search, Trash2 } from "@/components/icons";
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
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { KnowledgeQaRow } from "@/features/knowledge/server-fn";
import { cn } from "@/lib/utils";

import { formatDateTime, formatShortDate, type QaStatusFilter } from "./knowledge-utils";
import { QaCardGrid, QaSelectionBar, QaTableToolbar } from "./qa-table-views";

type QaColumnMeta = {
  label?: string;
  align?: "left" | "right";
  headerClassName?: string;
  cellClassName?: string;
};

type QaTableMeta = {
  canManage: boolean;
  togglingQaId: string | null;
  bulkBusy: boolean;
  onToggle: (item: KnowledgeQaRow, enabled: boolean) => void;
  onEdit: (item: KnowledgeQaRow) => void;
  onRequestDelete: (item: KnowledgeQaRow) => void;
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
  tableMeta: {} as QaTableMeta,
  columnMeta: {} as QaColumnMeta,
});

const helper = createColumnHelper<typeof features, KnowledgeQaRow>();
const EMPTY_QA: KnowledgeQaRow[] = [];

export type QaTableRow = Row<typeof features, KnowledgeQaRow>;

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
        aria-label={`Select Q&A: ${row.original.question}`}
        className="size-4"
      />
    </div>
  ),
  meta: { headerClassName: "w-10", cellClassName: "w-10" },
});

const questionColumn = helper.accessor("question", {
  id: "question",
  header: "Question",
  enableHiding: false,
  cell: ({ row, table }) => {
    const meta = table.options.meta;
    const item = row.original;
    return (
      <div className="min-w-0">
        {meta?.canManage ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              meta.onEdit(item);
            }}
            className={cn(
              "block max-w-full rounded-lg text-left text-sm font-medium break-words hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              item.enabled ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {item.question}
          </button>
        ) : (
          <p
            className={cn(
              "text-sm font-medium break-words",
              item.enabled ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {item.question}
          </p>
        )}
        <p
          className={cn(
            "mt-1 line-clamp-2 text-xs break-words whitespace-pre-wrap",
            item.enabled ? "text-muted-foreground" : "text-muted-foreground/70",
          )}
          title={item.answer}
        >
          {item.answer}
        </p>
      </div>
    );
  },
  meta: { label: "Question", headerClassName: "min-w-60", cellClassName: "min-w-60 max-w-lg" },
});

const categoryColumn = helper.accessor("category", {
  id: "category",
  header: "Category",
  filterFn: (row, _columnId, filterValue) => {
    if (!filterValue || filterValue === "ALL") return true;
    return row.original.category === filterValue;
  },
  cell: ({ row }) => (
    <span className="inline-flex h-6 items-center rounded-sm bg-muted px-2 text-xs font-medium whitespace-nowrap text-muted-foreground">
      {row.original.category}
    </span>
  ),
  meta: { label: "Category", headerClassName: "w-32", cellClassName: "w-32" },
});

const enabledColumn = helper.accessor((row) => (row.enabled ? 1 : 0), {
  id: "enabled",
  header: "Status",
  filterFn: (row, _columnId, filterValue) => {
    if (!filterValue || filterValue === "ALL") return true;
    return filterValue === "ENABLED" ? row.original.enabled : !row.original.enabled;
  },
  cell: ({ row, table }) => {
    const meta = table.options.meta;
    if (!meta) return null;
    const item = row.original;
    if (!meta.canManage) {
      return (
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-sm px-2 text-xs font-medium whitespace-nowrap",
            item.enabled
              ? "bg-success-muted text-success-foreground"
              : "bg-muted text-muted-foreground",
          )}
        >
          {item.enabled ? "Enabled" : "Disabled"}
        </span>
      );
    }
    const toggling = meta.togglingQaId === item.id;
    const qaBusy = meta.togglingQaId !== null || meta.bulkBusy;
    return (
      <div className="flex items-center gap-2" aria-busy={toggling || undefined}>
        <Switch
          aria-label={`${item.enabled ? "Disable" : "Enable"} Q&A: ${item.question}`}
          checked={item.enabled}
          disabled={qaBusy}
          onCheckedChange={(checked) => meta.onToggle(item, checked)}
        />
        <span className="w-6 text-xs font-medium text-muted-foreground">
          {item.enabled ? "On" : "Off"}
        </span>
        {toggling && (
          <Loader2 className="size-3 animate-spin text-muted-foreground" aria-hidden="true" />
        )}
      </div>
    );
  },
  meta: { label: "Status", headerClassName: "w-32", cellClassName: "w-32" },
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
    const item = row.original;
    const qaBusy = meta.togglingQaId !== null || meta.bulkBusy;
    return (
      <div className="flex items-center justify-end gap-1">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Edit Q&A: ${item.question}`}
                disabled={qaBusy}
                onClick={() => meta.onEdit(item)}
                className="size-9 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground sm:size-8"
              >
                <Pencil className="size-4" aria-hidden="true" />
              </Button>
            }
          />
          <TooltipContent side="top">Edit Q&amp;A</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Delete Q&A: ${item.question}`}
                disabled={qaBusy}
                onClick={() => meta.onRequestDelete(item)}
                className="size-9 rounded-full text-muted-foreground hover:bg-destructive-muted hover:text-destructive-foreground sm:size-8"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            }
          />
          <TooltipContent side="top">Delete Q&amp;A</TooltipContent>
        </Tooltip>
      </div>
    );
  },
  meta: { headerClassName: "w-24", cellClassName: "w-24" },
});

const MANAGER_QA_COLUMNS = helper.columns([
  selectColumn,
  questionColumn,
  categoryColumn,
  enabledColumn,
  updatedColumn,
  actionsColumn,
]);

const VIEWER_QA_COLUMNS = helper.columns([
  questionColumn,
  categoryColumn,
  enabledColumn,
  updatedColumn,
]);

const INTERACTIVE_DESCENDANT =
  "button,a,input,[role='checkbox'],[role='switch'],[data-slot='checkbox'],[data-slot='switch']";

function QaListTable({
  table,
  canManage,
  togglingQaId,
  density,
  onEdit,
}: {
  table: ReturnType<typeof useTable<typeof features, KnowledgeQaRow>>;
  canManage: boolean;
  togglingQaId: string | null;
  density: DataTableDensity;
  onEdit: (item: KnowledgeQaRow) => void;
}) {
  const rowPadClass = density === "compact" ? "py-2" : "py-3";

  function handleRowClick(event: MouseEvent<HTMLTableRowElement>, item: KnowledgeQaRow) {
    if (!canManage) return;
    if ((event.target as HTMLElement | null)?.closest(INTERACTIVE_DESCENDANT)) return;
    onEdit(item);
  }

  function handleRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, item: KnowledgeQaRow) {
    if (!canManage) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    if ((event.target as HTMLElement | null)?.closest(INTERACTIVE_DESCENDANT)) return;
    event.preventDefault();
    onEdit(item);
  }

  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table
        className={cn("w-full text-left text-sm", canManage ? "min-w-[640px]" : "min-w-[480px]")}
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
            const selected = row.getIsSelected();
            return (
              <tr
                key={row.id}
                aria-busy={togglingQaId === row.original.id || undefined}
                onClick={(event) => handleRowClick(event, row.original)}
                onKeyDown={(event) => handleRowKeyDown(event, row.original)}
                className={cn(
                  "transition-[background-color] duration-150 ease-out",
                  canManage && "cursor-pointer",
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

export function QaTable({
  qaPairs,
  qaCategories,
  canManage,
  togglingQaId,
  bulkBusy,
  onToggle,
  onEdit,
  onOpenComposer,
  onBulkSetEnabled,
  onRequestDelete,
  onRequestBulkDelete,
}: {
  qaPairs: KnowledgeQaRow[];
  qaCategories: string[];
  canManage: boolean;
  togglingQaId: string | null;
  bulkBusy: boolean;
  onToggle: (item: KnowledgeQaRow, enabled: boolean) => void;
  onEdit: (item: KnowledgeQaRow) => void;
  onOpenComposer: () => void;
  onBulkSetEnabled: (ids: string[], enabled: boolean) => Promise<boolean>;
  onRequestDelete: (item: KnowledgeQaRow) => void;
  onRequestBulkDelete: (ids: string[], clearSelection: () => void) => void;
}) {
  const [globalFilter, setGlobalFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<QaStatusFilter>("ALL");
  const [sorting, setSorting] = useState<SortingState>([{ id: "updatedAt", desc: true }]);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({
    updatedAt: false,
  });
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [viewMode, setViewMode] = useState<DataTableViewMode>("table");
  const [density, setDensity] = useState<DataTableDensity>("comfortable");

  const data = useMemo(() => (qaPairs.length > 0 ? qaPairs : EMPTY_QA), [qaPairs]);
  const effectiveCategory =
    categoryFilter === "ALL" || qaCategories.includes(categoryFilter) ? categoryFilter : "ALL";

  const columnFilters = useMemo<ColumnFiltersState>(() => {
    const next: ColumnFiltersState = [];
    if (effectiveCategory !== "ALL") next.push({ id: "category", value: effectiveCategory });
    if (statusFilter !== "ALL") next.push({ id: "enabled", value: statusFilter });
    return next;
  }, [effectiveCategory, statusFilter]);

  const categoryOptions = useMemo(
    () => [
      { value: "ALL", label: "All categories" },
      ...qaCategories.map((category) => ({ value: category, label: category })),
    ],
    [qaCategories],
  );

  const statusCounts = useMemo(() => {
    const enabled = qaPairs.filter((item) => item.enabled).length;
    return { ALL: qaPairs.length, ENABLED: enabled, DISABLED: qaPairs.length - enabled };
  }, [qaPairs]);

  const meta: QaTableMeta = {
    canManage,
    togglingQaId,
    bulkBusy,
    onToggle,
    onEdit,
    onRequestDelete,
  };

  const table = useTable({
    features,
    columns: canManage ? MANAGER_QA_COLUMNS : VIEWER_QA_COLUMNS,
    data,
    meta,
    getRowId: (row) => row.id,
    globalFilterFn: (row, _columnId, rawValue) => {
      const query = String(rawValue ?? "")
        .trim()
        .toLowerCase();
      if (!query) return true;
      const item = row.original;
      return [item.question, item.answer, item.category].join(" ").toLowerCase().includes(query);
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
  const hasActiveFilter =
    globalFilter.trim().length > 0 || effectiveCategory !== "ALL" || statusFilter !== "ALL";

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
    setCategoryFilter("ALL");
    setStatusFilter("ALL");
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

  if (qaPairs.length === 0) {
    return (
      <EmptyState
        mode="pane"
        icon={BookOpen}
        title="No Q&A pairs yet."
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
          Add Q&amp;A
        </Button>
      </EmptyState>
    );
  }

  return (
    <section className="mt-4 space-y-3" aria-label="Q&A">
      <QaTableToolbar
        globalFilter={globalFilter}
        effectiveCategory={effectiveCategory}
        categoryOptions={categoryOptions}
        showCategoryFilter={qaCategories.length > 1}
        statusFilter={statusFilter}
        statusCounts={statusCounts}
        hasActiveFilter={hasActiveFilter}
        viewMode={viewMode}
        toggleableColumns={toggleableColumns}
        density={density}
        onSearchChange={(value) => table.setGlobalFilter(value)}
        onCategoryChange={(value) => {
          setCategoryFilter(value);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        onStatusFilterChange={(value) => {
          setStatusFilter(value);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        onResetFilters={resetFilters}
        onDensityChange={setDensity}
        onViewModeChange={setViewMode}
      />

      {canManage && (
        <QaSelectionBar
          selectedIds={selectedIds}
          filteredCount={filteredRows.length}
          bulkBusy={bulkBusy}
          onSelectAllFiltered={selectAllFiltered}
          onClearSelection={clearSelection}
          onBulkSetEnabled={onBulkSetEnabled}
          onRequestBulkDelete={onRequestBulkDelete}
        />
      )}

      {filteredRows.length === 0 ? (
        <EmptyState
          mode="inline"
          icon={Search}
          title="No matching Q&A."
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
        <QaListTable
          table={table}
          canManage={canManage}
          togglingQaId={togglingQaId}
          density={density}
          onEdit={onEdit}
        />
      ) : (
        <QaCardGrid rows={pageRows} canManage={canManage} onEdit={onEdit} />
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
