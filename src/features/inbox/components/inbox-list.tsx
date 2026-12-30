import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  CheckCircle,
  Clock,
  Filter,
  HelpCircle,
  Loader2,
  MinusCircle,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sliders,
  Square,
  User,
  X,
} from "@/components/icons";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SNOOZE_PRESET_OPTIONS } from "@/features/conversations/snooze-schedule";
import { cn } from "@/lib/utils";

import { formatEnumLabel, formatRelativeTime, getUrgencyBadge } from "../format";
import { MACRO_PRIORITIES } from "../macro-types";
import type {
  InboxBulkAction,
  InboxChannel,
  InboxCounts,
  InboxFilter,
  InboxListItem,
  InboxMember,
  InboxSavedView,
} from "../types";
import { InboxIconButton, Pill } from "./ui";

const PRIMARY_FILTERS: Array<{ value: InboxFilter; label: string; countKey: keyof InboxCounts }> = [
  { value: "open", label: "Open", countKey: "open" },
  { value: "unread", label: "Unread", countKey: "unread" },
  { value: "mine", label: "Mine", countKey: "mine" },
  { value: "all", label: "All", countKey: "all" },
];

const SECONDARY_FILTERS: Array<{
  value: InboxFilter;
  label: string;
  countKey: keyof InboxCounts;
}> = [
  { value: "snoozed", label: "Snoozed", countKey: "snoozed" },
  { value: "unassigned", label: "Unassigned", countKey: "unassigned" },
  { value: "closed", label: "Closed", countKey: "closed" },
];

const CHANNEL_OPTIONS: Array<{ value: InboxChannel; label: string }> = [
  { value: "WIDGET", label: "Widget" },
  { value: "DISCORD", label: "Discord" },
  { value: "GCHAT", label: "Google Chat" },
  { value: "SLACK", label: "Slack" },
  { value: "TEAMS", label: "Teams" },
  { value: "WHATSAPP", label: "WhatsApp" },
];

const BULK_BUTTON_CLASS =
  "inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-primary/[0.05] hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45 motion-reduce:active:scale-100 md:min-h-8";

const DROPDOWN_CONTENT_CLASS =
  "w-56 rounded-xl border-0 bg-muted p-1.5 text-popover-foreground shadow-none";

const MENU_ITEM_CLASS = "min-h-11 cursor-pointer md:min-h-9";

export type InboxListProps = {
  conversations: InboxListItem[];
  counts: InboxCounts | undefined;
  members: InboxMember[];
  filter: InboxFilter;
  onFilterChange: (filter: InboxFilter) => void;
  label: string | null;
  labels: string[];
  onLabelChange: (label: string | null) => void;
  assignee: string | null;
  onAssigneeChange: (assignee: string | null) => void;
  channel: InboxChannel | null;
  onChannelChange: (channel: InboxChannel | null) => void;
  onClearFilters: () => void;
  views: InboxSavedView[];
  onApplyView: (view: InboxSavedView) => void;
  onCreateView: (name: string) => Promise<boolean>;
  onDeleteView: (id: string) => void;
  savingView: boolean;
  deletingViewId: string | null;
  search: string;
  onSearchChange: (value: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onPrefetch: (id: string) => void;
  selectionMode: boolean;
  onToggleSelectionMode: () => void;
  selectedIds: ReadonlySet<string>;
  onToggleSelect: (id: string) => void;
  onSelectAllVisible: () => void;
  onClearSelection: () => void;
  onBulkAction: (action: InboxBulkAction) => void;
  bulkPending: boolean;
  onOpenShortcuts: () => void;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  className?: string;
};

export function InboxList({
  conversations,
  counts,
  members,
  filter,
  onFilterChange,
  label,
  labels,
  onLabelChange,
  assignee,
  onAssigneeChange,
  channel,
  onChannelChange,
  onClearFilters,
  views,
  onApplyView,
  onCreateView,
  onDeleteView,
  savingView,
  deletingViewId,
  search,
  onSearchChange,
  searchInputRef,
  selectedId,
  onSelect,
  onPrefetch,
  selectionMode,
  onToggleSelectionMode,
  selectedIds,
  onToggleSelect,
  onSelectAllVisible,
  onClearSelection,
  onBulkAction,
  bulkPending,
  onOpenShortcuts,
  isLoading,
  isError,
  onRetry,
  hasMore,
  isLoadingMore,
  onLoadMore,
  className,
}: InboxListProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewName, setViewName] = useState("");

  const trimmedSearch = search.trim();
  const labelOptions = label && !labels.includes(label) ? [label, ...labels] : labels;
  const hasSecondaryFilter = !PRIMARY_FILTERS.some((tab) => tab.value === filter);
  const hasActiveFilters = Boolean(label || assignee || channel) || hasSecondaryFilter;
  const assigneeLabel =
    assignee === "unassigned"
      ? "Unassigned"
      : assignee
        ? (members.find((member) => member.id === assignee)?.name ?? "Assigned")
        : null;
  const channelLabel = channel
    ? (CHANNEL_OPTIONS.find((option) => option.value === channel)?.label ?? channel)
    : null;
  const activeFilterSummary = [
    hasSecondaryFilter ? formatEnumLabel(filter) : null,
    assigneeLabel,
    channelLabel,
    label,
  ].filter(Boolean);
  const allVisibleSelected =
    conversations.length > 0 && conversations.every((item) => selectedIds.has(item.id));
  const someVisibleSelected = conversations.some((item) => selectedIds.has(item.id));

  async function handleSaveView(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = viewName.trim();
    if (!name || savingView) return;
    const saved = await onCreateView(name);
    if (saved) {
      setViewName("");
    }
  }

  return (
    <section
      aria-label="Conversations"
      className={cn(
        "h-full min-h-0 min-w-0 flex-col bg-surface-subtle md:w-[304px] md:shrink-0 xl:w-[340px]",
        className,
      )}
    >
      <div className="shrink-0 px-3 pt-3 pb-1 md:px-4 md:pt-4">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex min-w-0 items-baseline gap-2">
            <h1 className="truncate font-display text-base font-semibold tracking-tight text-foreground md:text-lg">
              Conversations
            </h1>
            <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
              {counts?.total ?? conversations.length}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <DropdownMenuTrigger
                      render={
                        <button
                          type="button"
                          aria-label="More inbox options"
                          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-primary/[0.05] hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100 md:size-8"
                        >
                          <MoreHorizontal className="size-4" aria-hidden="true" />
                        </button>
                      }
                    />
                  }
                />
                <TooltipContent side="bottom">More options</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end" className={DROPDOWN_CONTENT_CLASS}>
                <DropdownMenuItem
                  className={cn(MENU_ITEM_CLASS, "gap-2")}
                  onClick={onToggleSelectionMode}
                >
                  {selectionMode ? (
                    <CheckCircle className="size-4" aria-hidden="true" />
                  ) : (
                    <Square className="size-4" aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1 truncate">
                    {selectionMode ? "Done selecting" : "Select conversations"}
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={cn(MENU_ITEM_CLASS, "gap-2")}
                  onClick={onOpenShortcuts}
                >
                  <HelpCircle className="size-4" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">Keyboard shortcuts</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              ref={searchInputRef}
              type="text"
              inputMode="search"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search conversations"
              aria-label="Search conversations"
              className="h-11 min-h-11 w-full rounded-xl border-0 bg-muted pr-11 pl-9 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring md:h-9 md:min-h-9 md:text-sm"
            />
            {search.length > 0 && (
              <InboxIconButton
                label="Clear search"
                side="bottom"
                onClick={() => onSearchChange("")}
                className="absolute top-1/2 right-0 -translate-y-1/2"
              >
                <X className="size-4" aria-hidden="true" />
              </InboxIconButton>
            )}
          </div>
          <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
            <Tooltip>
              <TooltipTrigger
                render={
                  <PopoverTrigger
                    render={
                      <button
                        type="button"
                        aria-label={
                          hasActiveFilters
                            ? "Filters and saved views, active filters"
                            : "Filters and saved views"
                        }
                        className={cn(
                          "relative flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-[background-color,color,transform] duration-150 ease-out hover:bg-primary/[0.05] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100 md:size-9",
                          hasActiveFilters
                            ? "text-foreground"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Filter className="size-4" aria-hidden="true" />
                        {hasActiveFilters && (
                          <span
                            className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    }
                  />
                }
              />
              <TooltipContent side="bottom">Filters and saved views</TooltipContent>
            </Tooltip>
            <PopoverContent
              align="start"
              data-inbox-overlay="true"
              className="chat-scrollbar max-h-[min(75vh,34rem)] w-72 max-w-[calc(100vw-2rem)] gap-0 overflow-y-auto rounded-xl border-0 bg-muted p-2 text-popover-foreground shadow-none"
            >
              <div className="space-y-0.5">
                <p className="px-2 pt-1 pb-0.5 text-[11px] font-medium text-muted-foreground">
                  Status
                </p>
                {SECONDARY_FILTERS.map((option) => (
                  <FilterOptionRow
                    key={option.value}
                    active={filter === option.value}
                    label={option.label}
                    meta={counts?.[option.countKey]}
                    onClick={() => onFilterChange(filter === option.value ? "open" : option.value)}
                  />
                ))}
              </div>

              <div className="mt-2.5 space-y-0.5">
                <p className="px-2 pb-0.5 text-[11px] font-medium text-muted-foreground">
                  Assignee
                </p>
                <div className="chat-scrollbar max-h-36 space-y-0.5 overflow-y-auto">
                  <FilterOptionRow
                    active={!assignee}
                    label="All assignees"
                    onClick={() => onAssigneeChange(null)}
                  />
                  <FilterOptionRow
                    active={assignee === "unassigned"}
                    label="Unassigned"
                    onClick={() => onAssigneeChange("unassigned")}
                  />
                  {members.map((member) => (
                    <FilterOptionRow
                      key={member.id}
                      active={assignee === member.id}
                      label={member.name}
                      onClick={() => onAssigneeChange(member.id)}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-2.5 space-y-0.5">
                <p className="px-2 pb-0.5 text-[11px] font-medium text-muted-foreground">Channel</p>
                <div className="grid grid-cols-2 gap-x-1 gap-y-0.5">
                  <FilterOptionRow
                    active={!channel}
                    label="All"
                    onClick={() => onChannelChange(null)}
                  />
                  {CHANNEL_OPTIONS.map((option) => (
                    <FilterOptionRow
                      key={option.value}
                      active={channel === option.value}
                      label={option.label}
                      onClick={() => onChannelChange(option.value)}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-2.5 space-y-0.5">
                <p className="px-2 pb-0.5 text-[11px] font-medium text-muted-foreground">Labels</p>
                <div className="chat-scrollbar max-h-40 space-y-0.5 overflow-y-auto">
                  <FilterOptionRow
                    active={!label}
                    label="All labels"
                    onClick={() => onLabelChange(null)}
                  />
                  {labelOptions.map((option) => (
                    <FilterOptionRow
                      key={option}
                      active={label === option}
                      label={option}
                      onClick={() => onLabelChange(option)}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-2.5 space-y-0.5">
                <p className="px-2 pb-0.5 text-[11px] font-medium text-muted-foreground">
                  Saved views
                </p>
                {views.length > 0 && (
                  <div className="chat-scrollbar max-h-40 space-y-0.5 overflow-y-auto">
                    {views.map((view) => {
                      const viewAssignee =
                        view.assigneeFilter === "all" ? null : view.assigneeFilter;
                      const active =
                        view.filter === filter &&
                        (view.labelFilter ?? null) === (label ?? null) &&
                        viewAssignee === (assignee ?? null) &&
                        (view.channel ?? null) === (channel ?? null);
                      const deleting = deletingViewId === view.id;
                      return (
                        <div key={view.id} className="flex items-center gap-0.5">
                          <button
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              onApplyView(view);
                              setFiltersOpen(false);
                            }}
                            className={cn(
                              "flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-xs transition-[color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                              active
                                ? "font-semibold text-foreground"
                                : "font-medium text-muted-foreground hover:text-foreground",
                            )}
                          >
                            <span
                              className={cn(
                                "size-1.5 shrink-0 rounded-full",
                                active ? "bg-primary" : "bg-transparent",
                              )}
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1 truncate">{view.name}</span>
                          </button>
                          <InboxIconButton
                            label={`Delete view ${view.name}`}
                            tooltip="Delete view"
                            side="left"
                            disabled={deleting}
                            onClick={() => onDeleteView(view.id)}
                            className="rounded-lg md:size-8"
                          >
                            {deleting ? (
                              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <X className="size-3.5" aria-hidden="true" />
                            )}
                          </InboxIconButton>
                        </div>
                      );
                    })}
                  </div>
                )}
                <form onSubmit={handleSaveView} className="flex items-center gap-1.5 px-0.5 pt-1">
                  <Input
                    type="text"
                    value={viewName}
                    maxLength={80}
                    onChange={(event) => setViewName(event.target.value)}
                    placeholder="Save current view"
                    aria-label="Saved view name"
                    className="h-11 min-h-11 min-w-0 flex-1 rounded-lg border-0 bg-background px-2.5 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring md:h-8 md:min-h-8 md:text-xs"
                  />
                  <InboxIconButton
                    label="Save view"
                    side="left"
                    type="submit"
                    disabled={!viewName.trim() || savingView}
                    className="rounded-full bg-primary text-primary-foreground hover:bg-primary-hover hover:text-primary-foreground md:size-8"
                  >
                    {savingView ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="size-3.5" aria-hidden="true" />
                    )}
                  </InboxIconButton>
                </form>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        <fieldset
          aria-label="Conversation filter"
          className="m-0 mt-2 flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {PRIMARY_FILTERS.map((tab) => {
            const active = tab.value === filter;
            const count = counts?.[tab.countKey];
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange(tab.value)}
                className={cn(
                  "relative inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 px-2.5 text-xs transition-[color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                  active
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{tab.label}</span>
                {count !== undefined && (
                  <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                    {count}
                  </span>
                )}
                {active && (
                  <span
                    className="absolute inset-x-2 bottom-0.5 h-0.5 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </fieldset>

        {hasActiveFilters && (
          <div className="mt-0.5 flex min-w-0 items-center justify-between gap-2 px-0.5">
            <span className="min-w-0 truncate text-[11px] text-muted-foreground">
              {activeFilterSummary.join(" · ")}
            </span>
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center px-1 text-[11px] font-medium text-foreground transition-[color] duration-150 ease-out hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-7"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {selectionMode && (
        <div className="shrink-0 px-3 pb-1.5 md:px-4">
          <BulkActionBar
            selectedCount={selectedIds.size}
            allVisibleSelected={allVisibleSelected}
            someVisibleSelected={someVisibleSelected}
            members={members}
            labels={labels}
            conversations={conversations}
            selectedIds={selectedIds}
            pending={bulkPending}
            onSelectAllVisible={onSelectAllVisible}
            onClearSelection={onClearSelection}
            onDone={onToggleSelectionMode}
            onBulkAction={onBulkAction}
          />
        </div>
      )}

      <div className="chat-scrollbar min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {isLoading && conversations.length === 0 ? (
          <div className="space-y-0.5 px-0.5 pt-1" aria-hidden="true">
            {Array.from({ length: 7 }).map((_, index) => (
              <div key={index} className="flex gap-2.5 rounded-lg px-2.5 py-2.5">
                <div className="size-9 shrink-0 rounded-full bg-muted motion-safe:animate-pulse" />
                <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                  <div className="h-3 w-1/2 rounded-full bg-muted motion-safe:animate-pulse" />
                  <div className="h-3 w-5/6 rounded-full bg-muted/70 motion-safe:animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : isError && conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <p className="text-sm font-medium text-foreground">Couldn't load conversations.</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 min-h-11 cursor-pointer rounded-full bg-muted px-4 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100 md:min-h-9"
            >
              Try again
            </button>
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <CogniMascot size={40} mood="idle" trackCursor={false} />
            <p className="mt-3 text-sm font-medium text-foreground">
              {trimmedSearch ? "No matches" : "No conversations"}
            </p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {conversations.map((item) => (
              <ConversationRow
                key={item.id}
                item={item}
                active={item.id === selectedId}
                onSelect={onSelect}
                onPrefetch={onPrefetch}
                selectionMode={selectionMode}
                selected={selectedIds.has(item.id)}
                onToggleSelect={onToggleSelect}
              />
            ))}
            {hasMore && (
              <button
                type="button"
                disabled={isLoadingMore}
                onClick={onLoadMore}
                className="mt-1 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-xs font-medium text-muted-foreground transition-[background-color,color,transform,opacity] duration-150 ease-out hover:bg-primary/[0.05] hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:active:scale-100 md:min-h-9"
              >
                {isLoadingMore && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Load more
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function FilterOptionRow({
  active,
  label,
  meta,
  onClick,
}: {
  active: boolean;
  label: string;
  meta?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-xs transition-[color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
        active
          ? "font-semibold text-foreground"
          : "font-medium text-muted-foreground hover:text-foreground",
      )}
    >
      <span
        className={cn("size-1.5 shrink-0 rounded-full", active ? "bg-primary" : "bg-transparent")}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {meta !== undefined && (
        <span className="shrink-0 text-[11px] font-medium text-muted-foreground tabular-nums">
          {meta}
        </span>
      )}
    </button>
  );
}

function BulkActionBar({
  selectedCount,
  allVisibleSelected,
  someVisibleSelected,
  members,
  labels,
  conversations,
  selectedIds,
  pending,
  onSelectAllVisible,
  onClearSelection,
  onDone,
  onBulkAction,
}: {
  selectedCount: number;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
  members: InboxMember[];
  labels: string[];
  conversations: InboxListItem[];
  selectedIds: ReadonlySet<string>;
  pending: boolean;
  onSelectAllVisible: () => void;
  onClearSelection: () => void;
  onDone: () => void;
  onBulkAction: (action: InboxBulkAction) => void;
}) {
  const [addingLabel, setAddingLabel] = useState(false);
  const [bulkLabel, setBulkLabel] = useState("");
  const labelInputRef = useRef<HTMLInputElement>(null);
  const hasSelection = selectedCount > 0;
  const actionsDisabled = !hasSelection || pending;

  useEffect(() => {
    if (addingLabel) labelInputRef.current?.focus();
  }, [addingLabel]);

  const removableLabels = [
    ...new Set(
      conversations.filter((item) => selectedIds.has(item.id)).flatMap((item) => item.labels),
    ),
  ].sort((left, right) => left.localeCompare(right));
  const selectedLabelSet = new Set(removableLabels);
  const addableLabels = labels.filter((label) => !selectedLabelSet.has(label));

  function submitLabel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = bulkLabel.trim();
    if (!label || actionsDisabled) return;
    onBulkAction({ action: "add_label", label });
    setBulkLabel("");
    setAddingLabel(false);
  }

  function runAction(action: InboxBulkAction) {
    if (actionsDisabled) return;
    onBulkAction(action);
  }

  return (
    <section className="space-y-0.5" aria-label="Bulk actions" aria-busy={pending}>
      <div className="flex min-h-11 items-center gap-1 md:min-h-8">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate px-1 text-xs font-semibold text-foreground tabular-nums">
          {pending && <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />}
          {selectedCount} selected
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          <Label className="min-h-11 cursor-pointer gap-1.5 px-1.5 text-xs font-medium text-muted-foreground md:min-h-8">
            <Checkbox
              checked={allVisibleSelected}
              indeterminate={!allVisibleSelected && someVisibleSelected}
              onCheckedChange={() => onSelectAllVisible()}
              className="cursor-pointer border-0 bg-muted shadow-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            All
          </Label>
          {hasSelection && (
            <button
              type="button"
              onClick={onClearSelection}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-full px-2 text-xs font-medium text-muted-foreground transition-[color] duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onDone}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-full px-2 text-xs font-medium text-foreground transition-[color] duration-150 ease-out hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8"
          >
            Done
          </button>
        </div>
      </div>

      <div className="chat-scrollbar -mx-0.5 flex items-center gap-0.5 overflow-x-auto px-0.5 pb-0.5">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                disabled={actionsDisabled}
                aria-label="Assign selected conversations"
                className={BULK_BUTTON_CLASS}
              >
                <User className="size-3.5" aria-hidden="true" />
                Assign
              </button>
            }
          />
          <DropdownMenuContent align="start" className={DROPDOWN_CONTENT_CLASS}>
            <DropdownMenuItem
              disabled={pending}
              className={MENU_ITEM_CLASS}
              onClick={() => runAction({ action: "assign", memberId: null })}
            >
              <span className="min-w-0 flex-1 truncate">Unassigned</span>
            </DropdownMenuItem>
            {members.length > 0 && <DropdownMenuSeparator className="bg-muted" />}
            {members.map((member) => (
              <DropdownMenuItem
                key={member.id}
                disabled={pending}
                className={MENU_ITEM_CLASS}
                onClick={() => runAction({ action: "assign", memberId: member.id })}
              >
                <span className="min-w-0 flex-1 truncate">{member.name}</span>
                <span className="text-[11px] text-muted-foreground">
                  {formatEnumLabel(member.role)}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          disabled={actionsDisabled}
          aria-expanded={addingLabel}
          aria-label="Add label to selected conversations"
          onClick={() => {
            setAddingLabel((previous) => !previous);
            setBulkLabel("");
          }}
          className={BULK_BUTTON_CLASS}
        >
          <Plus className="size-3.5" aria-hidden="true" />
          Add label
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                disabled={actionsDisabled || removableLabels.length === 0}
                aria-label="Remove label from selected conversations"
                className={BULK_BUTTON_CLASS}
              >
                <MinusCircle className="size-3.5" aria-hidden="true" />
                Remove label
              </button>
            }
          />
          <DropdownMenuContent align="start" className={DROPDOWN_CONTENT_CLASS}>
            {removableLabels.map((label) => (
              <DropdownMenuItem
                key={label}
                disabled={pending}
                className={MENU_ITEM_CLASS}
                onClick={() => runAction({ action: "remove_label", label })}
              >
                <span className="min-w-0 flex-1 truncate">{label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                disabled={actionsDisabled}
                aria-label="Snooze selected conversations"
                className={BULK_BUTTON_CLASS}
              >
                <Clock className="size-3.5" aria-hidden="true" />
                Snooze
              </button>
            }
          />
          <DropdownMenuContent
            align="start"
            className="w-52 rounded-xl border-0 bg-muted p-1.5 shadow-none"
          >
            {SNOOZE_PRESET_OPTIONS.map((option) => (
              <DropdownMenuItem
                key={option.value}
                disabled={pending}
                className={MENU_ITEM_CLASS}
                onClick={() => runAction({ action: "snooze", snoozePreset: option.value })}
              >
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                disabled={actionsDisabled}
                aria-label="Set priority for selected conversations"
                className={BULK_BUTTON_CLASS}
              >
                <Sliders className="size-3.5" aria-hidden="true" />
                Priority
              </button>
            }
          />
          <DropdownMenuContent
            align="start"
            className="w-44 rounded-xl border-0 bg-muted p-1.5 shadow-none"
          >
            {MACRO_PRIORITIES.map((priority) => (
              <DropdownMenuItem
                key={priority}
                disabled={pending}
                className={MENU_ITEM_CLASS}
                onClick={() => runAction({ action: "set_priority", priority })}
              >
                <span className="min-w-0 flex-1 truncate">{formatEnumLabel(priority)}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          disabled={actionsDisabled}
          aria-label="Close selected conversations"
          onClick={() => runAction({ action: "close" })}
          className={BULK_BUTTON_CLASS}
        >
          <CheckCircle className="size-3.5" aria-hidden="true" />
          Close
        </button>
        <button
          type="button"
          disabled={actionsDisabled}
          aria-label="Reopen selected conversations"
          onClick={() => runAction({ action: "reopen" })}
          className={BULK_BUTTON_CLASS}
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Reopen
        </button>
      </div>

      {addingLabel && (
        <div className="pt-1">
          <form onSubmit={submitLabel} className="flex items-center gap-1.5">
            <Input
              ref={labelInputRef}
              type="text"
              value={bulkLabel}
              maxLength={40}
              disabled={pending}
              onChange={(event) => setBulkLabel(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  setAddingLabel(false);
                  setBulkLabel("");
                }
              }}
              placeholder="Label name"
              aria-label="Label to add"
              className="h-11 min-h-11 min-w-0 flex-1 rounded-xl border-0 bg-muted px-3 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring md:h-9 md:min-h-9 md:text-xs"
            />
            <button
              type="submit"
              disabled={!bulkLabel.trim() || pending}
              className="min-h-11 shrink-0 cursor-pointer rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:active:scale-100 md:min-h-9"
            >
              Add
            </button>
          </form>
          {addableLabels.length > 0 && (
            <div className="chat-scrollbar mt-1 flex items-center gap-1 overflow-x-auto pb-0.5">
              {addableLabels.map((label) => (
                <button
                  key={label}
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    onBulkAction({ action: "add_label", label });
                    setBulkLabel("");
                    setAddingLabel(false);
                  }}
                  className="min-h-11 shrink-0 cursor-pointer rounded-full bg-muted px-3 text-xs font-medium text-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:active:scale-100 md:min-h-8"
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ConversationRow({
  item,
  active,
  onSelect,
  onPrefetch,
  selectionMode,
  selected,
  onToggleSelect,
}: {
  item: InboxListItem;
  active: boolean;
  onSelect: (id: string) => void;
  onPrefetch: (id: string) => void;
  selectionMode: boolean;
  selected: boolean;
  onToggleSelect: (id: string) => void;
}) {
  const badge = getUrgencyBadge({
    status: item.status,
    priority: item.priority,
    contactUrgency: item.contactUrgency,
  });
  const unread = item.unreadCount > 0;

  const content = (
    <>
      <ClientAvatar
        seed={item.contactId || item.contactName}
        imageUrl={item.contactAvatarUrl}
        alt={item.contactName}
        size={36}
        variant="profiles"
        shape="circle"
        className="mt-0.5"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-sm text-foreground",
              unread ? "font-semibold" : "font-medium",
            )}
          >
            {item.contactName}
          </span>
          {badge && (
            <Pill tone="tag" className="shrink-0">
              {badge}
            </Pill>
          )}
          <span
            className={cn(
              "shrink-0 text-[11px] tabular-nums",
              unread ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {formatRelativeTime(item.lastMessageAt)}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <p
            className={cn(
              "min-w-0 flex-1 truncate text-xs",
              unread ? "text-foreground/80" : "text-muted-foreground",
            )}
          >
            {item.preview || item.subject}
          </p>
          {unread && (
            <span
              className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums"
              aria-label={`${item.unreadCount} unread`}
            >
              {item.unreadCount}
            </span>
          )}
        </div>
      </div>
    </>
  );

  if (selectionMode) {
    return (
      <div
        className={cn(
          "flex min-h-[60px] w-full items-start gap-1 rounded-lg px-1 py-2 transition-[background-color] duration-150 ease-out",
          selected ? "bg-primary/[0.07]" : "hover:bg-primary/[0.04]",
        )}
      >
        <span className="flex size-11 shrink-0 items-start justify-center pt-1.5">
          <Checkbox
            checked={selected}
            onCheckedChange={() => onToggleSelect(item.id)}
            aria-label={`Select ${item.contactName}`}
            className={cn(
              "cursor-pointer border-0 shadow-none focus-visible:ring-2 focus-visible:ring-ring",
              selected ? "bg-background data-checked:bg-primary" : "bg-muted",
            )}
          />
        </span>
        <button
          type="button"
          onClick={() => onToggleSelect(item.id)}
          aria-pressed={selected}
          className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 rounded-lg text-left transition-[transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:active:scale-100"
        >
          {content}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      onMouseEnter={() => onPrefetch(item.id)}
      onFocus={() => onPrefetch(item.id)}
      onTouchStart={() => onPrefetch(item.id)}
      aria-current={active ? "true" : undefined}
      className={cn(
        "relative flex min-h-[60px] w-full cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-[background-color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100",
        active ? "bg-primary/[0.07]" : "hover:bg-primary/[0.04]",
      )}
    >
      {active && (
        <span
          className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary"
          aria-hidden="true"
        />
      )}
      {content}
    </button>
  );
}
