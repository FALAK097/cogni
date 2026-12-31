import { useMemo, useState, type KeyboardEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  tableFeatures,
  useTable,
  type ColumnFiltersState,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import { toast } from "sonner";

import { ArrowUpRight, BookOpen, Loader2, Search, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DataTablePagination, DataTableSortableHeader } from "@/components/ui/data-table";
import { getAriaSort } from "@/components/ui/data-table-utils";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  KnowledgeGapItem,
  KnowledgeGapReviewStatus,
  KnowledgeGapSignal,
  KnowledgeGapSummary,
} from "@/features/analytics/types";
import { resolveKnowledgeGap } from "@/features/insights/server-fn";
import {
  formatAskedAt,
  hashKnowledgeGapQuestionClient,
  INSIGHTS_QUERY_KEY,
} from "@/features/insights/utils";
import { cn } from "@/lib/utils";

import { AddAnswerDialog } from "./add-answer-dialog";

type GapTab = KnowledgeGapReviewStatus;
type SignalFilter = "ALL" | KnowledgeGapSignal;

const TABS: { value: GapTab; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "IGNORED", label: "Ignored" },
];

const EMPTY_GAP_TITLES: Record<GapTab, string> = {
  OPEN: "No open gaps.",
  RESOLVED: "No resolved gaps.",
  IGNORED: "No ignored gaps.",
};

const SIGNAL_OPTIONS: { value: SignalFilter; label: string }[] = [
  { value: "ALL", label: "All signals" },
  { value: "UNANSWERED", label: "Unanswered" },
  { value: "NO_SOURCE_MATCH", label: "No source" },
];

const SIGNAL_LABEL: Record<KnowledgeGapSignal, string> = {
  UNANSWERED: "Unanswered",
  NO_SOURCE_MATCH: "No source",
};

const EMPTY_GAPS: KnowledgeGapItem[] = [];

function tabItems(gaps: KnowledgeGapSummary, tab: GapTab): KnowledgeGapItem[] {
  if (tab === "OPEN") return gaps.open;
  if (tab === "RESOLVED") return gaps.resolved;
  return gaps.ignored;
}

function tabCount(gaps: KnowledgeGapSummary, tab: GapTab): number {
  if (tab === "OPEN") return gaps.counts.open;
  if (tab === "RESOLVED") return gaps.counts.resolved;
  return gaps.counts.ignored;
}

type GapTableMeta = {
  tab: GapTab;
  canManage: boolean;
  busy: { question: string; status: KnowledgeGapReviewStatus } | null;
  onAddAnswer: (gap: KnowledgeGapItem) => void;
  onUpdateStatus: (gap: KnowledgeGapItem, status: KnowledgeGapReviewStatus) => void;
};

type GapColumnMeta = {
  label?: string;
  align?: "left" | "right";
  className?: string;
};

const gapFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
  },
  tableMeta: {} as GapTableMeta,
  columnMeta: {} as GapColumnMeta,
});

const gapHelper = createColumnHelper<typeof gapFeatures, KnowledgeGapItem>();

const gapQuestionColumn = gapHelper.accessor("question", {
  id: "question",
  header: "Question",
  cell: ({ row }) => {
    const gap = row.original;
    return (
      <div className="flex min-w-0 items-start gap-2">
        <span className="line-clamp-2 min-w-0 flex-1 text-sm font-medium break-words text-foreground">
          {gap.question}
        </span>
        <Link
          to="/inbox"
          search={{ c: gap.conversationId }}
          aria-label="Open conversation"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    );
  },
  meta: { label: "Question", className: "min-w-60" },
});

const gapSignalsColumn = gapHelper.accessor((row) => row.signals.join(","), {
  id: "signals",
  header: "Signals",
  enableSorting: false,
  filterFn: (row, _columnId, filterValue) => {
    if (!filterValue || filterValue === "ALL") return true;
    return row.original.signals.includes(filterValue as KnowledgeGapSignal);
  },
  cell: ({ row }) => (
    <div className="flex flex-wrap items-center gap-1">
      {row.original.signals.map((signal) => (
        <span
          key={signal}
          className={cn(
            "inline-flex h-6 items-center rounded-sm px-2 text-xs font-medium whitespace-nowrap",
            signal === "UNANSWERED"
              ? "bg-warning-muted text-warning-foreground"
              : "bg-muted text-muted-foreground",
          )}
        >
          {SIGNAL_LABEL[signal]}
        </span>
      ))}
    </div>
  ),
  meta: { label: "Signals", className: "w-44" },
});

const gapCountColumn = gapHelper.accessor("count", {
  id: "count",
  header: "Asks",
  cell: ({ row }) => (
    <span className="text-xs font-semibold text-foreground tabular-nums">{row.original.count}</span>
  ),
  meta: { label: "Asks", align: "right", className: "w-20" },
});

const gapAskedAtColumn = gapHelper.accessor("askedAt", {
  id: "askedAt",
  header: "Last asked",
  cell: ({ row }) => (
    <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      {formatAskedAt(row.original.askedAt)}
    </span>
  ),
  meta: { label: "Last asked", align: "right", className: "w-36" },
});

const gapActionsColumn = gapHelper.display({
  id: "actions",
  header: () => <span className="sr-only">Actions</span>,
  enableSorting: false,
  cell: ({ row, table }) => {
    const meta = table.options.meta;
    if (!meta?.canManage) return null;
    const gap = row.original;
    const rowBusy = meta.busy?.question === gap.question;
    const busyStatus = rowBusy ? meta.busy?.status : undefined;
    const actionsDisabled = meta.busy !== null;
    return (
      <div className="flex items-center justify-end gap-1">
        {meta.tab === "OPEN" ? (
          <>
            <Button
              type="button"
              disabled={actionsDisabled}
              onClick={() => meta.onAddAnswer(gap)}
              className="min-h-11 rounded-full px-3 text-xs font-medium whitespace-nowrap sm:min-h-8"
            >
              Add answer
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={actionsDisabled}
              onClick={() => meta.onUpdateStatus(gap, "RESOLVED")}
              className="min-h-11 rounded-full px-3 text-xs font-medium text-foreground hover:bg-muted sm:min-h-8"
            >
              {busyStatus === "RESOLVED" && (
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              )}
              Resolve
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={actionsDisabled}
              onClick={() => meta.onUpdateStatus(gap, "IGNORED")}
              className="min-h-11 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:min-h-8"
            >
              {busyStatus === "IGNORED" && (
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              )}
              Ignore
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="ghost"
            disabled={actionsDisabled}
            onClick={() => meta.onUpdateStatus(gap, "OPEN")}
            className="min-h-11 rounded-full px-3 text-xs font-medium text-foreground hover:bg-muted sm:min-h-8"
          >
            {busyStatus === "OPEN" && (
              <Loader2
                className="size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            )}
            Reopen
          </Button>
        )}
      </div>
    );
  },
  meta: { align: "right", className: "w-64" },
});

const MANAGER_GAP_COLUMNS = gapHelper.columns([
  gapQuestionColumn,
  gapSignalsColumn,
  gapCountColumn,
  gapAskedAtColumn,
  gapActionsColumn,
]);

const VIEWER_GAP_COLUMNS = gapHelper.columns([
  gapQuestionColumn,
  gapSignalsColumn,
  gapCountColumn,
  gapAskedAtColumn,
]);

function GapStatusTabs({
  gaps,
  tab,
  onSelect,
}: {
  gaps: KnowledgeGapSummary;
  tab: GapTab;
  onSelect: (next: GapTab) => void;
}) {
  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    const next = TABS[nextIndex];
    if (!next) return;
    event.preventDefault();
    onSelect(next.value);
    const tabs =
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs?.[nextIndex]?.focus();
  }

  return (
    <div
      className="inline-flex items-center gap-1 overflow-x-auto rounded-full bg-muted p-1"
      role="tablist"
      aria-label="Knowledge gap status"
    >
      {TABS.map((entry, index) => {
        const active = tab === entry.value;
        return (
          <Button
            key={entry.value}
            type="button"
            variant="ghost"
            role="tab"
            id={`gap-tab-${entry.value.toLowerCase()}`}
            aria-controls="gap-tabpanel"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
            onClick={() => onSelect(entry.value)}
            className={cn(
              "min-h-11 shrink-0 rounded-full px-3 text-xs font-medium sm:min-h-8",
              active
                ? "bg-background text-foreground hover:bg-background"
                : "text-muted-foreground hover:bg-hover-subtle hover:text-foreground",
            )}
          >
            {entry.label}{" "}
            <span className="ml-1 text-muted-foreground tabular-nums">
              {tabCount(gaps, entry.value)}
            </span>
          </Button>
        );
      })}
    </div>
  );
}

function GapFilterToolbar({
  globalFilter,
  signalFilterValue,
  hasActiveFilter,
  onSearchChange,
  onSignalChange,
  onReset,
}: {
  globalFilter: string;
  signalFilterValue: SignalFilter;
  hasActiveFilter: boolean;
  onSearchChange: (value: string) => void;
  onSignalChange: (value: SignalFilter) => void;
  onReset: () => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <div className="flex min-h-11 min-w-48 flex-1 items-center rounded-xl bg-background transition-[box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-ring sm:min-h-9">
        <label
          htmlFor="knowledge-gaps-search-input"
          className="flex min-h-11 min-w-0 flex-1 cursor-text items-center gap-2 pr-2 pl-3 sm:min-h-9"
        >
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Input
            id="knowledge-gaps-search-input"
            type="search"
            aria-label="Search knowledge gaps"
            placeholder="Search questions"
            value={globalFilter}
            onChange={(event) => onSearchChange(event.target.value)}
            className="h-auto min-h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0 sm:min-h-9 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
        {globalFilter && (
          <div className="pr-1">
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange("")}
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <Select
        value={signalFilterValue}
        items={SIGNAL_OPTIONS}
        onValueChange={(next) => {
          if (next !== "ALL" && next !== "UNANSWERED" && next !== "NO_SOURCE_MATCH") return;
          onSignalChange(next);
        }}
      >
        <SelectTrigger
          aria-label="Filter by signal"
          className="h-11 w-full min-w-32 rounded-xl border-0 bg-background px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:h-9 sm:w-40 sm:text-xs sm:data-[size=default]:h-9"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SIGNAL_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value} className="min-h-11 sm:min-h-9">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hasActiveFilter && (
        <Button
          type="button"
          variant="ghost"
          onClick={onReset}
          className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-9"
        >
          Reset
        </Button>
      )}
    </div>
  );
}

function GapResultsBody({
  tab,
  totalCount,
  filteredCount,
  canManage,
  busyQuestion,
  pagination,
  table,
  onClearFilters,
}: {
  tab: GapTab;
  totalCount: number;
  filteredCount: number;
  canManage: boolean;
  busyQuestion: string | null;
  pagination: PaginationState;
  table: ReturnType<typeof useTable<typeof gapFeatures, KnowledgeGapItem>>;
  onClearFilters: () => void;
}) {
  if (totalCount === 0) {
    return (
      <EmptyState
        mode="inline"
        icon={BookOpen}
        title={EMPTY_GAP_TITLES[tab]}
        className="min-h-0 pt-6 pb-2"
      />
    );
  }

  if (filteredCount === 0) {
    return (
      <EmptyState
        mode="inline"
        icon={Search}
        title="No matching gaps."
        className="min-h-0 pt-6 pb-2"
      >
        <Button
          type="button"
          variant="secondary"
          onClick={onClearFilters}
          className="min-h-11 rounded-full px-4 text-xs font-medium sm:min-h-9"
        >
          Clear filters
        </Button>
      </EmptyState>
    );
  }

  return (
    <>
      <div className="mt-4 overflow-x-auto">
        <table
          className={cn("w-full text-left text-sm", canManage ? "min-w-[760px]" : "min-w-[540px]")}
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
                        colMeta?.className,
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
              const rowBusy = busyQuestion === row.original.question;
              return (
                <tr
                  key={row.id}
                  aria-busy={rowBusy || undefined}
                  className="transition-[background-color] duration-150 ease-out hover:bg-background"
                >
                  {row.getAllCells().map((cell) => {
                    const colMeta = cell.column.columnDef.meta;
                    return (
                      // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- cell content is rendered by the table adapter
                      <td
                        key={cell.id}
                        className={cn(
                          "px-3 py-3 align-middle first:rounded-l-xl last:rounded-r-xl",
                          colMeta?.align === "right" && "text-right",
                          colMeta?.className,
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

      <DataTablePagination
        pageIndex={pagination.pageIndex}
        pageSize={pagination.pageSize}
        totalRows={filteredCount}
        pageCount={table.getPageCount()}
        canPreviousPage={table.getCanPreviousPage()}
        canNextPage={table.getCanNextPage()}
        onPageIndexChange={(pageIndex) => table.setPageIndex(pageIndex)}
        onPageSizeChange={(pageSize) => table.setPageSize(pageSize)}
        className="mt-2"
      />
    </>
  );
}

export function KnowledgeGaps({
  gaps,
  canManage = true,
}: {
  gaps: KnowledgeGapSummary;
  canManage?: boolean;
}) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<GapTab>("OPEN");
  const [answerTarget, setAnswerTarget] = useState<KnowledgeGapItem | null>(null);
  const [busy, setBusy] = useState<{
    question: string;
    status: KnowledgeGapReviewStatus;
  } | null>(null);
  const [globalFilter, setGlobalFilter] = useState("");
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [sorting, setSorting] = useState<SortingState>([{ id: "count", desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });

  const statusMutation = useMutation({
    mutationFn: async (input: { question: string; status: KnowledgeGapReviewStatus }) => {
      const questionHash = await hashKnowledgeGapQuestionClient(input.question);
      return resolveKnowledgeGap({
        data: { questionHash, question: input.question, status: input.status },
      });
    },
    onSuccess: async (_data, variables) => {
      toast.success(
        variables.status === "RESOLVED"
          ? "Marked resolved."
          : variables.status === "IGNORED"
            ? "Ignored."
            : "Reopened.",
      );
      await queryClient.invalidateQueries({ queryKey: INSIGHTS_QUERY_KEY });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update gap.");
    },
  });

  function handleStatus(gap: KnowledgeGapItem, status: KnowledgeGapReviewStatus) {
    if (busy) return;
    setBusy({ question: gap.question, status });
    statusMutation.mutate({ question: gap.question, status }, { onSettled: () => setBusy(null) });
  }

  function handleSelectTab(next: GapTab) {
    setTab(next);
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }

  const rawItems = tabItems(gaps, tab);
  const data = useMemo(() => (rawItems.length > 0 ? rawItems : EMPTY_GAPS), [rawItems]);
  const columns = canManage ? MANAGER_GAP_COLUMNS : VIEWER_GAP_COLUMNS;
  const signalFilterValue =
    (columnFilters.find((f) => f.id === "signals")?.value as SignalFilter | undefined) ?? "ALL";

  const meta: GapTableMeta = {
    tab,
    canManage,
    busy,
    onAddAnswer: (gap) => setAnswerTarget(gap),
    onUpdateStatus: handleStatus,
  };

  const table = useTable({
    features: gapFeatures,
    columns,
    data,
    meta,
    getRowId: (row) => row.question,
    globalFilterFn: "includesString",
    getColumnCanGlobalFilter: (column) => column.id === "question",
    state: { globalFilter, columnFilters, sorting, pagination },
    onGlobalFilterChange: (updater) => {
      setGlobalFilter(updater);
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    },
    onColumnFiltersChange: (updater) => {
      setColumnFilters(updater);
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
  });

  const filteredCount = table.getPrePaginatedRowModel().rows.length;
  const hasActiveFilter = globalFilter.trim().length > 0 || signalFilterValue !== "ALL";

  function resetFilters() {
    table.setGlobalFilter("");
    table.setColumnFilters([]);
  }

  return (
    <section aria-labelledby="knowledge-gaps-heading" className="rounded-2xl bg-surface-subtle p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="knowledge-gaps-heading" className="text-sm font-semibold text-foreground">
          Knowledge gaps
        </h2>
        <GapStatusTabs gaps={gaps} tab={tab} onSelect={handleSelectTab} />
      </div>

      {data.length > 0 && (
        <GapFilterToolbar
          globalFilter={globalFilter}
          signalFilterValue={signalFilterValue}
          hasActiveFilter={hasActiveFilter}
          onSearchChange={(value) => table.setGlobalFilter(value)}
          onSignalChange={(value) =>
            table.setColumnFilters(value === "ALL" ? [] : [{ id: "signals", value }])
          }
          onReset={resetFilters}
        />
      )}

      <div id="gap-tabpanel" role="tabpanel" aria-labelledby={`gap-tab-${tab.toLowerCase()}`}>
        <GapResultsBody
          tab={tab}
          totalCount={data.length}
          filteredCount={filteredCount}
          canManage={canManage}
          busyQuestion={busy?.question ?? null}
          pagination={pagination}
          table={table}
          onClearFilters={resetFilters}
        />
      </div>

      {answerTarget && (
        <AddAnswerDialog
          key={answerTarget.question}
          gapQuestion={answerTarget.question}
          onClose={() => setAnswerTarget(null)}
        />
      )}
    </section>
  );
}
