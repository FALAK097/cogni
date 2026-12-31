import { useMemo, useState } from "react";
import {
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";

import { BookOpen } from "@/components/icons";
import { DataTablePagination, DataTableSortableHeader } from "@/components/ui/data-table";
import { getAriaSort } from "@/components/ui/data-table-utils";
import { EmptyState } from "@/components/ui/empty-state";
import type { CitedSourceItem } from "@/features/analytics/types";
import { cn } from "@/lib/utils";

import { formatCount } from "../utils";

const citedFeatures = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
  columnMeta: {} as { label?: string; align?: "left" | "right"; className?: string },
});

const helper = createColumnHelper<typeof citedFeatures, CitedSourceItem>();
const EMPTY_SOURCES: CitedSourceItem[] = [];

function helpfulRate(source: CitedSourceItem): number | null {
  const total = source.positiveFeedback + source.negativeFeedback;
  if (total === 0) return null;
  return Math.round((source.positiveFeedback / total) * 100);
}

const columns = helper.columns([
  helper.accessor("title", {
    id: "title",
    header: "Source",
    cell: ({ row }) => (
      <span className="line-clamp-1 font-medium text-foreground">{row.original.title}</span>
    ),
    meta: { label: "Source", className: "min-w-48" },
  }),
  helper.accessor("citations", {
    id: "citations",
    header: "Citations",
    cell: ({ row }) => (
      <span className="text-xs font-medium text-foreground tabular-nums">
        {formatCount(row.original.citations)}
      </span>
    ),
    meta: { label: "Citations", align: "right", className: "w-24" },
  }),
  helper.accessor("conversations", {
    id: "conversations",
    header: "Conversations",
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground tabular-nums">
        {formatCount(row.original.conversations)}
      </span>
    ),
    meta: { label: "Conversations", align: "right", className: "w-32" },
  }),
  helper.accessor((row) => helpfulRate(row) ?? -1, {
    id: "helpful",
    header: "Helpful",
    cell: ({ row }) => {
      const rate = helpfulRate(row.original);
      if (rate === null) return <span className="text-xs text-muted-foreground">—</span>;
      return (
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-full px-2 text-xs font-medium tabular-nums",
            rate >= 75
              ? "bg-success-muted text-success-foreground"
              : rate >= 50
                ? "bg-muted text-foreground"
                : "bg-warning-muted text-warning-foreground",
          )}
        >
          {rate}%
        </span>
      );
    },
    meta: { label: "Helpful", align: "right", className: "w-24" },
  }),
  helper.accessor("handoffRate", {
    id: "handoffRate",
    header: "Handoff rate",
    cell: ({ row }) => {
      const rate = Math.round(row.original.handoffRate);
      return (
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-full px-2 text-xs font-medium tabular-nums",
            rate > 35 ? "bg-warning-muted text-warning-foreground" : "bg-muted text-foreground",
          )}
        >
          {rate}%
        </span>
      );
    },
    meta: { label: "Handoff rate", align: "right", className: "w-28" },
  }),
]);

export function CitedSourcesTable({ sources }: { sources: CitedSourceItem[] }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "citations", desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const data = useMemo(() => (sources.length > 0 ? sources : EMPTY_SOURCES), [sources]);

  const table = useTable({
    features: citedFeatures,
    columns,
    data,
    getRowId: (row) => row.documentId,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
  });

  return (
    <section aria-labelledby="cited-sources-heading" className="rounded-2xl bg-surface-subtle p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="cited-sources-heading" className="text-sm font-semibold text-foreground">
          Top cited sources
        </h2>
        {data.length > 0 && (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {formatCount(data.length)} {data.length === 1 ? "source" : "sources"}
          </span>
        )}
      </div>

      {data.length === 0 ? (
        <EmptyState
          mode="inline"
          icon={BookOpen}
          title="No source citations in this period."
          className="min-h-0 py-8"
        />
      ) : (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                {table.getHeaderGroups().map((group) => (
                  <tr key={group.id}>
                    {group.headers.map((header) => {
                      const meta = header.column.columnDef.meta;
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
                            meta?.align === "right" ? "text-right" : "text-left",
                            meta?.className,
                          )}
                        >
                          {header.isPlaceholder ? null : (
                            <DataTableSortableHeader
                              label={meta?.label ?? header.id}
                              canSort={header.column.getCanSort()}
                              sorted={header.column.getIsSorted()}
                              onToggleSort={header.column.getToggleSortingHandler()}
                              align={meta?.align}
                            />
                          )}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className="transition-[background-color] duration-150 ease-out hover:bg-background"
                  >
                    {row.getAllCells().map((cell) => {
                      const meta = cell.column.columnDef.meta;
                      return (
                        // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- cell content is rendered by the table adapter
                        <td
                          key={cell.id}
                          className={cn(
                            "px-3 py-3 align-middle first:rounded-l-xl last:rounded-r-xl",
                            meta?.align === "right" && "text-right",
                            meta?.className,
                          )}
                        >
                          <table.FlexRender cell={cell} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <DataTablePagination
            pageIndex={pagination.pageIndex}
            pageSize={pagination.pageSize}
            totalRows={table.getPrePaginatedRowModel().rows.length}
            pageCount={table.getPageCount()}
            canPreviousPage={table.getCanPreviousPage()}
            canNextPage={table.getCanNextPage()}
            onPageIndexChange={(pageIndex) => table.setPageIndex(pageIndex)}
            onPageSizeChange={(pageSize) => table.setPageSize(pageSize)}
            className="mt-2"
          />
        </>
      )}
    </section>
  );
}
