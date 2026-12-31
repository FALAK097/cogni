import { FileText, Globe, Loader2, RefreshCw, Search, X } from "@/components/icons";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isProcessingClaimStale } from "@/features/knowledge/processing";
import type { KnowledgeDocumentRow } from "@/features/knowledge/server-fn";
import { cn } from "@/lib/utils";

import {
  canResyncSource,
  formatShortDate,
  sourceStatusClass,
  sourceStatusLabel,
  sourceTypeLabel,
  STATUS_FILTERS,
  TYPE_FILTERS,
  type StatusFilter,
  type TypeFilter,
} from "./knowledge-utils";

function isTypeFilter(value: string): value is TypeFilter {
  return (
    value === "ALL" ||
    value === "URL" ||
    value === "SITEMAP" ||
    value === "FILE" ||
    value === "TEXT"
  );
}

export function SourcesTableToolbar({
  globalFilter,
  typeFilter,
  statusFilter,
  statusCounts,
  hasActiveFilter,
  canManage,
  syncableCount,
  actionBusy,
  bulkBusy,
  syncProgress,
  viewMode,
  toggleableColumns,
  density,
  onSearchChange,
  onTypeFilterChange,
  onStatusFilterChange,
  onResetFilters,
  onSyncAll,
  onDensityChange,
  onViewModeChange,
}: {
  globalFilter: string;
  typeFilter: TypeFilter;
  statusFilter: StatusFilter;
  statusCounts: Record<StatusFilter, number>;
  hasActiveFilter: boolean;
  canManage: boolean;
  syncableCount: number;
  actionBusy: boolean;
  bulkBusy: "enable" | "disable" | "delete" | "sync" | null;
  syncProgress: string | null;
  viewMode: DataTableViewMode;
  toggleableColumns: DataTableToggleableColumn[];
  density: DataTableDensity;
  onSearchChange: (value: string) => void;
  onTypeFilterChange: (next: TypeFilter) => void;
  onStatusFilterChange: (next: StatusFilter) => void;
  onResetFilters: () => void;
  onSyncAll: () => void;
  onDensityChange: (density: DataTableDensity) => void;
  onViewModeChange: (mode: DataTableViewMode) => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-h-11 min-w-48 flex-1 basis-52 items-center rounded-xl bg-muted transition-[box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-ring sm:min-h-10">
          <label
            htmlFor="knowledge-sources-search-input"
            className="flex min-h-11 min-w-0 flex-1 cursor-text items-center gap-2 pr-2 pl-3 sm:min-h-10"
          >
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Input
              id="knowledge-sources-search-input"
              type="search"
              className="h-auto min-h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0 sm:min-h-10 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
              aria-label="Search sources"
              placeholder="Search sources"
              value={globalFilter}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </label>
          {globalFilter && (
            <div className="pr-1">
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onSearchChange("")}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <Select
          value={typeFilter}
          items={TYPE_FILTERS}
          onValueChange={(next) => {
            if (typeof next === "string" && isTypeFilter(next)) onTypeFilterChange(next);
          }}
        >
          <SelectTrigger
            aria-label="Filter sources by type"
            className="h-11 w-auto min-w-28 flex-1 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:h-10 sm:w-32 sm:flex-none sm:text-xs sm:data-[size=default]:h-10"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TYPE_FILTERS.map((option) => (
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
            onClick={onResetFilters}
            className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-9"
          >
            Reset
          </Button>
        )}

        {canManage && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Sync all sources"
                  disabled={syncableCount === 0 || actionBusy}
                  onClick={onSyncAll}
                  className="min-h-11 gap-2 rounded-full bg-muted px-3 text-xs font-medium text-foreground hover:bg-accent sm:min-h-9"
                >
                  {bulkBusy === "sync" ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="size-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">Sync all</span>
                </Button>
              }
            />
            <TooltipContent side="bottom">Sync all sources</TooltipContent>
          </Tooltip>
        )}

        <DataTableViewOptions
          columns={viewMode === "table" ? toggleableColumns : []}
          density={viewMode === "table" ? density : undefined}
          onDensityChange={viewMode === "table" ? onDensityChange : undefined}
        />

        <DataTableViewModeToggle value={viewMode} onChange={onViewModeChange} />
      </div>

      <fieldset
        aria-label="Filter sources by status"
        className="m-0 flex items-center gap-1 overflow-x-auto p-0"
      >
        {STATUS_FILTERS.map((option) => {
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

      {syncProgress && (
        <output
          aria-live="polite"
          className="flex items-center gap-2 text-xs text-muted-foreground"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {syncProgress}
        </output>
      )}
    </>
  );
}

export function SourcesSelectionBar({
  selectedDocs,
  selectedIds,
  filteredCount,
  actionBusy,
  onSelectAllFiltered,
  onClearSelection,
  onSyncMany,
  onBulkSetEnabled,
  onRequestBulkDelete,
}: {
  selectedDocs: KnowledgeDocumentRow[];
  selectedIds: string[];
  filteredCount: number;
  actionBusy: boolean;
  onSelectAllFiltered: () => void;
  onClearSelection: () => void;
  onSyncMany: (docs: KnowledgeDocumentRow[]) => Promise<boolean>;
  onBulkSetEnabled: (ids: string[], enabled: boolean) => Promise<boolean>;
  onRequestBulkDelete: (ids: string[], clearSelection: () => void) => void;
}) {
  async function handleSync() {
    const ok = await onSyncMany(selectedDocs);
    if (ok) onClearSelection();
  }

  async function handleBulkEnabled(enabled: boolean) {
    const ok = await onBulkSetEnabled(selectedIds, enabled);
    if (ok) onClearSelection();
  }

  return (
    <DataTableSelectionBar
      selectedCount={selectedDocs.length}
      filteredCount={filteredCount}
      onSelectAllFiltered={onSelectAllFiltered}
      onClearSelection={onClearSelection}
    >
      <Button
        type="button"
        variant="ghost"
        disabled={actionBusy || !selectedDocs.some(canResyncSource)}
        onClick={() => void handleSync()}
        className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
      >
        Sync
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={actionBusy}
        onClick={() => void handleBulkEnabled(true)}
        className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
      >
        Enable
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={actionBusy}
        onClick={() => void handleBulkEnabled(false)}
        className="min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8"
      >
        Disable
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={actionBusy}
        onClick={() => onRequestBulkDelete(selectedIds, onClearSelection)}
        className="min-h-11 rounded-full px-3 text-xs font-medium text-destructive-foreground hover:bg-destructive-muted sm:min-h-8"
      >
        Delete
      </Button>
    </DataTableSelectionBar>
  );
}

export type SourceCardGridItem = {
  id: string;
  doc: KnowledgeDocumentRow;
  isSelected: boolean;
  onToggleSelected: (checked: boolean, shiftKey: boolean) => void;
};

export function SourcesCardGrid({
  items,
  canManage,
  onOpenSource,
}: {
  items: SourceCardGridItem[];
  canManage: boolean;
  onOpenSource: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map(({ id, doc, isSelected, onToggleSelected }) => {
        const staleProcessing =
          doc.status === "PROCESSING" && isProcessingClaimStale(doc.updatedAt);
        const isUrl = doc.sourceType === "URL" || doc.sourceType === "SITEMAP";
        return (
          <article
            key={id}
            className={cn(
              "flex flex-col gap-3 rounded-2xl p-4 transition-[background-color] duration-150 ease-out",
              isSelected ? "bg-active-subtle" : "bg-surface-subtle hover:bg-muted",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {canManage && (
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={(checked, details) => {
                      const shiftKey =
                        typeof details.event === "object" &&
                        details.event !== null &&
                        "shiftKey" in details.event &&
                        Boolean(details.event.shiftKey);
                      onToggleSelected(Boolean(checked), shiftKey);
                    }}
                    aria-label={`Select ${doc.title}`}
                    className="size-4"
                  />
                )}
                {isUrl ? (
                  <Globe className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                ) : (
                  <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
                <button
                  type="button"
                  onClick={() => onOpenSource(doc.id)}
                  className="min-w-0 truncate rounded-lg text-left text-sm font-medium text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {doc.title}
                </button>
              </div>
              <span
                className={cn(
                  "inline-flex h-6 shrink-0 items-center gap-1 rounded-sm px-2 text-xs font-medium",
                  sourceStatusClass(doc.status, staleProcessing),
                )}
              >
                {sourceStatusLabel(doc.status, staleProcessing)}
              </span>
            </div>

            {doc.sourceUrl && (
              <p className="truncate text-xs text-muted-foreground" title={doc.sourceUrl}>
                {doc.sourceUrl}
              </p>
            )}

            {doc.errorMessage && (
              <p
                className={cn(
                  "line-clamp-2 text-xs break-words",
                  doc.status === "FAILED" ? "text-destructive-foreground" : "text-muted-foreground",
                )}
              >
                {doc.errorMessage}
              </p>
            )}

            <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs text-muted-foreground tabular-nums">
              <span>
                {sourceTypeLabel(doc.sourceType)} · {doc.chunkCount} chunks
              </span>
              <span>{formatShortDate(doc.updatedAt)}</span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
