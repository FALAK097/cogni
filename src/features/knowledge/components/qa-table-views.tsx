import { Search, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DataTableSelectionBar,
  DataTableViewModeToggle,
  DataTableViewOptions,
  type DataTableDensity,
  type DataTableToggleableColumn,
  type DataTableViewMode,
} from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { KnowledgeQaRow } from "@/features/knowledge/server-fn";
import { cn } from "@/lib/utils";

import { formatShortDate, QA_STATUS_FILTERS, type QaStatusFilter } from "./knowledge-utils";
import type { QaTableRow } from "./qa-table";

export function QaTableToolbar({
  globalFilter,
  effectiveCategory,
  categoryOptions,
  showCategoryFilter,
  statusFilter,
  statusCounts,
  hasActiveFilter,
  viewMode,
  toggleableColumns,
  density,
  onSearchChange,
  onCategoryChange,
  onStatusFilterChange,
  onResetFilters,
  onDensityChange,
  onViewModeChange,
}: {
  globalFilter: string;
  effectiveCategory: string;
  categoryOptions: { value: string; label: string }[];
  showCategoryFilter: boolean;
  statusFilter: QaStatusFilter;
  statusCounts: Record<QaStatusFilter, number>;
  hasActiveFilter: boolean;
  viewMode: DataTableViewMode;
  toggleableColumns: DataTableToggleableColumn[];
  density: DataTableDensity;
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onStatusFilterChange: (value: QaStatusFilter) => void;
  onResetFilters: () => void;
  onDensityChange: (density: DataTableDensity) => void;
  onViewModeChange: (mode: DataTableViewMode) => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-h-11 min-w-48 flex-1 items-center rounded-xl bg-muted transition-[box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-ring sm:min-h-10">
          <label
            htmlFor="knowledge-qa-search-input"
            className="flex min-h-11 min-w-0 flex-1 cursor-text items-center gap-2 pr-2 pl-3 sm:min-h-10"
          >
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Input
              id="knowledge-qa-search-input"
              type="search"
              className="h-auto min-h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0 sm:min-h-10 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
              aria-label="Search Q&A"
              placeholder="Search Q&A"
              value={globalFilter}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </label>
          {globalFilter && (
            <div className="pr-1">
              <button
                type="button"
                aria-label="Clear Q&A search"
                onClick={() => onSearchChange("")}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {showCategoryFilter && (
          <Select
            value={effectiveCategory}
            items={categoryOptions}
            onValueChange={(next) => {
              if (typeof next === "string") onCategoryChange(next);
            }}
          >
            <SelectTrigger
              aria-label="Filter Q&A category"
              className="h-11 w-full min-w-0 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:h-10 sm:w-44 sm:text-xs sm:data-[size=default]:h-10"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categoryOptions.map((option) => (
                <SelectItem key={option.value} value={option.value} className="min-h-11 sm:min-h-9">
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {hasActiveFilter && (
          <Button
            type="button"
            variant="ghost"
            onClick={onResetFilters}
            className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-9"
          >
            Reset
          </Button>
        )}

        <DataTableViewOptions
          columns={viewMode === "table" ? toggleableColumns : []}
          density={viewMode === "table" ? density : undefined}
          onDensityChange={viewMode === "table" ? onDensityChange : undefined}
        />

        <DataTableViewModeToggle value={viewMode} onChange={onViewModeChange} />
      </div>

      <fieldset
        aria-label="Filter Q&A by status"
        className="m-0 flex items-center gap-1 overflow-x-auto p-0"
      >
        {QA_STATUS_FILTERS.map((option) => {
          const active = statusFilter === option.value;
          return (
            <Button
              key={option.value}
              type="button"
              variant="ghost"
              aria-pressed={active}
              onClick={() => onStatusFilterChange(option.value)}
              className={cn(
                "min-h-11 shrink-0 rounded-full px-3 text-xs font-medium sm:min-h-8",
                active
                  ? "bg-foreground text-background hover:bg-foreground hover:text-background"
                  : "text-muted-foreground hover:bg-hover-subtle hover:text-foreground",
              )}
            >
              <span>{option.label}</span>
              <span
                className={cn(
                  "ml-1 tabular-nums",
                  active ? "text-background/70" : "text-muted-foreground",
                )}
              >
                {statusCounts[option.value]}
              </span>
            </Button>
          );
        })}
      </fieldset>
    </>
  );
}

export function QaSelectionBar({
  selectedIds,
  filteredCount,
  bulkBusy,
  onSelectAllFiltered,
  onClearSelection,
  onBulkSetEnabled,
  onRequestBulkDelete,
}: {
  selectedIds: string[];
  filteredCount: number;
  bulkBusy: boolean;
  onSelectAllFiltered: () => void;
  onClearSelection: () => void;
  onBulkSetEnabled: (ids: string[], enabled: boolean) => Promise<boolean>;
  onRequestBulkDelete: (ids: string[], clearSelection: () => void) => void;
}) {
  async function handleBulkEnabled(enabled: boolean) {
    const ok = await onBulkSetEnabled(selectedIds, enabled);
    if (ok) onClearSelection();
  }

  return (
    <DataTableSelectionBar
      selectedCount={selectedIds.length}
      filteredCount={filteredCount}
      onSelectAllFiltered={onSelectAllFiltered}
      onClearSelection={onClearSelection}
    >
      <Button
        type="button"
        variant="ghost"
        disabled={bulkBusy}
        onClick={() => void handleBulkEnabled(true)}
        className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
      >
        Enable
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={bulkBusy}
        onClick={() => void handleBulkEnabled(false)}
        className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
      >
        Disable
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={bulkBusy}
        onClick={() => onRequestBulkDelete(selectedIds, onClearSelection)}
        className="min-h-11 rounded-full px-3 text-xs font-medium text-destructive-foreground hover:bg-destructive-muted sm:min-h-8"
      >
        Delete
      </Button>
    </DataTableSelectionBar>
  );
}

export function QaCardGrid({
  rows,
  canManage,
  onEdit,
}: {
  rows: QaTableRow[];
  canManage: boolean;
  onEdit: (item: KnowledgeQaRow) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map((row) => {
        const item = row.original;
        const selected = row.getIsSelected();
        return (
          <article
            key={row.id}
            className={cn(
              "flex flex-col gap-3 rounded-2xl p-4 transition-[background-color] duration-150 ease-out",
              selected ? "bg-active-subtle" : "bg-surface-subtle hover:bg-muted",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {canManage && (
                  <Checkbox
                    checked={selected}
                    onCheckedChange={(checked, details) => {
                      const shiftKey =
                        typeof details.event === "object" &&
                        details.event !== null &&
                        "shiftKey" in details.event &&
                        Boolean(details.event.shiftKey);
                      row.getToggleSelectedHandler()({ target: { checked }, shiftKey });
                    }}
                    aria-label={`Select Q&A: ${item.question}`}
                    className="size-4"
                  />
                )}
                <span className="inline-flex h-6 items-center rounded-sm bg-background px-2 text-xs font-medium text-muted-foreground">
                  {item.category}
                </span>
              </div>
              <span
                className={cn(
                  "inline-flex h-6 items-center rounded-sm px-2 text-xs font-medium",
                  item.enabled
                    ? "bg-success-muted text-success-foreground"
                    : "bg-background text-muted-foreground",
                )}
              >
                {item.enabled ? "On" : "Off"}
              </span>
            </div>

            {canManage ? (
              <button
                type="button"
                onClick={() => onEdit(item)}
                className={cn(
                  "rounded-lg text-left text-sm font-medium break-words hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  item.enabled ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {item.question}
              </button>
            ) : (
              <h3
                className={cn(
                  "text-sm font-medium break-words",
                  item.enabled ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {item.question}
              </h3>
            )}
            <p className="line-clamp-3 text-xs leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
              {item.answer}
            </p>

            <div className="mt-auto pt-1 text-xs text-muted-foreground tabular-nums">
              Updated {formatShortDate(item.updatedAt)}
            </div>
          </article>
        );
      })}
    </div>
  );
}
