"use client";

import type { ReactNode } from "react";

import {
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  LayoutGrid,
  Sliders,
  Table as TableIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type DataTableDensity = "comfortable" | "compact";
export type DataTableViewMode = "table" | "grid";

export type AriaSortValue = "ascending" | "descending" | "none";

export function getAriaSort(sorted: false | "asc" | "desc"): AriaSortValue {
  if (sorted === "asc") return "ascending";
  if (sorted === "desc") return "descending";
  return "none";
}

export function DataTableSortableHeader({
  label,
  canSort,
  sorted,
  onToggleSort,
  align = "left",
  className,
}: {
  label: string;
  canSort: boolean;
  sorted: false | "asc" | "desc";
  onToggleSort?: (event: unknown) => void;
  align?: "left" | "right";
  className?: string;
}) {
  if (!canSort) {
    return (
      <span
        className={cn(
          "inline-flex items-center text-xs font-medium text-muted-foreground",
          align === "right" && "justify-end",
          className,
        )}
      >
        {label}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggleSort}
      className={cn(
        "group inline-flex min-h-8 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium whitespace-nowrap transition-[background-color,color] duration-150 ease-out hover:bg-hover-subtle hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        sorted ? "text-foreground" : "text-muted-foreground",
        align === "right" ? "-mr-2 ml-auto justify-end" : "-ml-2",
        className,
      )}
    >
      <span>{label}</span>
      {sorted === "asc" ? (
        <ChevronUp className="size-3 shrink-0 text-foreground" aria-hidden="true" />
      ) : sorted === "desc" ? (
        <ChevronDown className="size-3 shrink-0 text-foreground" aria-hidden="true" />
      ) : (
        <ArrowUpDown
          className="size-3 shrink-0 opacity-40 transition-opacity duration-150 ease-out group-hover:opacity-100"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

export type DataTableToggleableColumn = {
  id: string;
  label: string;
  isVisible: boolean;
  onToggle: (visible: boolean) => void;
};

export function DataTableViewOptions({
  columns,
  density,
  onDensityChange,
  align = "end",
  className,
}: {
  columns: DataTableToggleableColumn[];
  density?: DataTableDensity;
  onDensityChange?: (density: DataTableDensity) => void;
  align?: "start" | "center" | "end";
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            className={cn(
              "min-h-11 gap-2 rounded-full bg-muted px-3 text-xs font-medium text-foreground hover:bg-accent sm:min-h-9",
              className,
            )}
          >
            <Sliders className="size-4" aria-hidden="true" />
            <span>View</span>
          </Button>
        }
      />
      <DropdownMenuContent align={align} className="w-48">
        {columns.length > 0 && (
          <DropdownMenuGroup>
            <DropdownMenuLabel>Columns</DropdownMenuLabel>
            {columns.map((column) => (
              <DropdownMenuCheckboxItem
                key={column.id}
                checked={column.isVisible}
                onCheckedChange={(checked) => column.onToggle(Boolean(checked))}
              >
                {column.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuGroup>
        )}
        {density && onDensityChange && (
          <>
            {columns.length > 0 && <DropdownMenuSeparator />}
            <DropdownMenuGroup>
              <DropdownMenuLabel>Density</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={density}
                onValueChange={(next) => {
                  if (next === "comfortable" || next === "compact") {
                    onDensityChange(next);
                  }
                }}
              >
                <DropdownMenuRadioItem value="comfortable">Comfortable</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="compact">Compact</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DataTableViewModeToggle({
  value,
  onChange,
  className,
}: {
  value: DataTableViewMode;
  onChange: (mode: DataTableViewMode) => void;
  className?: string;
}) {
  return (
    <fieldset
      aria-label="Layout view"
      className={cn(
        "m-0 inline-flex shrink-0 items-center gap-1 rounded-full bg-muted p-1",
        className,
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Table view"
        aria-pressed={value === "table"}
        onClick={() => onChange("table")}
        className={cn(
          "size-9 rounded-full sm:size-8",
          value === "table"
            ? "bg-background text-foreground hover:bg-background"
            : "text-muted-foreground hover:bg-hover-subtle hover:text-foreground",
        )}
      >
        <TableIcon className="size-4" aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Grid view"
        aria-pressed={value === "grid"}
        onClick={() => onChange("grid")}
        className={cn(
          "size-9 rounded-full sm:size-8",
          value === "grid"
            ? "bg-background text-foreground hover:bg-background"
            : "text-muted-foreground hover:bg-hover-subtle hover:text-foreground",
        )}
      >
        <LayoutGrid className="size-4" aria-hidden="true" />
      </Button>
    </fieldset>
  );
}

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

export function DataTablePagination({
  pageIndex,
  pageSize,
  totalRows,
  pageCount,
  canPreviousPage,
  canNextPage,
  onPageIndexChange,
  onPageSizeChange,
  className,
}: {
  pageIndex: number;
  pageSize: number;
  totalRows: number;
  pageCount: number;
  canPreviousPage: boolean;
  canNextPage: boolean;
  onPageIndexChange: (index: number) => void;
  onPageSizeChange: (size: number) => void;
  className?: string;
}) {
  if (totalRows === 0) return null;

  const startRow = pageIndex * pageSize + 1;
  const endRow = Math.min(totalRows, (pageIndex + 1) * pageSize);
  const safePageCount = Math.max(1, pageCount);
  const pageSizeItems = PAGE_SIZE_OPTIONS.map((size) => ({
    value: String(size),
    label: `${size} / page`,
  }));

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-muted-foreground",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums">
          Showing {startRow}–{endRow} of {totalRows}
        </span>
        <Select
          value={String(pageSize)}
          items={pageSizeItems}
          onValueChange={(next) => {
            if (typeof next !== "string") return;
            const parsed = Number(next);
            if (parsed === 10 || parsed === 20 || parsed === 50) {
              onPageSizeChange(parsed);
            }
          }}
        >
          <SelectTrigger
            aria-label="Rows per page"
            className="h-9 w-auto min-w-24 rounded-full border-0 bg-muted px-3 text-xs font-medium text-foreground shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-9 sm:h-8 sm:data-[size=default]:h-8"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {pageSizeItems.map((option) => (
              <SelectItem key={option.value} value={option.value} className="min-h-11 sm:min-h-9">
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {safePageCount > 1 && (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={!canPreviousPage}
            onClick={() => onPageIndexChange(pageIndex - 1)}
            className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Previous
          </Button>
          <span className="font-medium text-foreground tabular-nums">
            Page {pageIndex + 1} of {safePageCount}
          </span>
          <Button
            type="button"
            variant="ghost"
            disabled={!canNextPage}
            onClick={() => onPageIndexChange(pageIndex + 1)}
            className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
          >
            Next
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}

export function DataTableSelectionBar({
  selectedCount,
  filteredCount,
  onSelectAllFiltered,
  onClearSelection,
  children,
  className,
}: {
  selectedCount: number;
  filteredCount?: number;
  onSelectAllFiltered?: () => void;
  onClearSelection: () => void;
  children: ReactNode;
  className?: string;
}) {
  if (selectedCount === 0) return null;

  return (
    <section
      aria-label="Bulk actions"
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-2xl bg-surface-subtle px-4 py-2",
        className,
      )}
    >
      <span aria-live="polite" className="text-xs font-semibold text-foreground tabular-nums">
        {selectedCount} selected
      </span>
      {filteredCount !== undefined &&
        onSelectAllFiltered !== undefined &&
        filteredCount > selectedCount && (
          <Button
            type="button"
            variant="ghost"
            onClick={onSelectAllFiltered}
            className="min-h-11 rounded-full px-3 text-xs font-medium text-primary hover:bg-hover-subtle sm:min-h-8"
          >
            Select all {filteredCount}
          </Button>
        )}
      <div className="ml-auto flex flex-wrap items-center gap-1">
        {children}
        <Button
          type="button"
          variant="ghost"
          onClick={onClearSelection}
          className="min-h-11 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-hover-subtle hover:text-foreground sm:min-h-8"
        >
          Clear
        </Button>
      </div>
    </section>
  );
}
