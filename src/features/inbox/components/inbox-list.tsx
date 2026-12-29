import { useNavigate } from "@tanstack/react-router";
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
  User,
  Users,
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
import { Pill } from "./ui";

const PRIMARY_FILTERS: Array<{ value: InboxFilter; label: string }> = [
  { value: "open", label: "Open" },
  { value: "unread", label: "Unread" },
  { value: "mine", label: "Mine" },
  { value: "all", label: "All" },
];

const SECONDARY_FILTERS: Array<{ value: InboxFilter; label: string }> = [
  { value: "snoozed", label: "Snoozed" },
  { value: "unassigned", label: "Unassigned" },
  { value: "closed", label: "Closed" },
];

const CHANNEL_OPTIONS: Array<{ value: InboxChannel; label: string }> = [
  { value: "WIDGET", label: "Widget" },
  { value: "DISCORD", label: "Discord" },
  { value: "GCHAT", label: "Google Chat" },
  { value: "SLACK", label: "Slack" },
  { value: "TEAMS", label: "Teams" },
  { value: "WHATSAPP", label: "WhatsApp" },
];

const ICON_BUTTON_CLASS =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-45 md:size-8";

const CHIP_BUTTON_CLASS =
  "inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-accent px-2.5 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8";

const BULK_BUTTON_CLASS =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-background px-3 text-xs font-medium text-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45 md:min-h-8";

const DROPDOWN_CONTENT_CLASS = "w-56 border-0 bg-muted p-1.5";

const MENU_ITEM_CLASS = "min-h-11 md:min-h-9";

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
  const navigate = useNavigate();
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
        "h-full min-h-0 min-w-0 flex-col bg-surface-subtle md:w-[300px] md:shrink-0 xl:w-[336px]",
        className,
      )}
    >
      <div className="shrink-0 px-3 pt-3 pb-1 md:px-4 md:pt-4">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex min-w-0 items-baseline gap-2">
            <h1 className="font-display text-lg font-bold tracking-tight text-foreground">Inbox</h1>
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {counts?.total ?? conversations.length}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              aria-pressed={selectionMode}
              onClick={onToggleSelectionMode}
              className={cn(
                "inline-flex min-h-11 items-center justify-center rounded-full px-2.5 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                selectionMode
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {selectionMode ? "Done" : "Select"}
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label="More inbox options"
                    title="More inbox options"
                    className={ICON_BUTTON_CLASS}
                  >
                    <MoreHorizontal className="size-4" aria-hidden="true" />
                  </button>
                }
              />
              <DropdownMenuContent align="end" className={DROPDOWN_CONTENT_CLASS}>
                <DropdownMenuItem
                  className={cn(MENU_ITEM_CLASS, "gap-2")}
                  onClick={() => void navigate({ to: "/leads" })}
                >
                  <Users className="size-4" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">Contacts</span>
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

        <div className="mt-2.5 flex items-center gap-1.5">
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
              placeholder="Search"
              aria-label="Search conversations"
              className="h-11 min-h-11 w-full rounded-xl border-0 bg-muted pr-11 pl-9 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring md:h-9 md:min-h-9 md:text-sm"
            />
            {search.length > 0 && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onSearchChange("")}
                className="absolute top-1/2 right-0 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:size-9"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
            <PopoverTrigger
              render={
                <button
                  type="button"
                  aria-label="Filters and saved views"
                  title="Filters and saved views"
                  className={cn(
                    "flex size-11 shrink-0 items-center justify-center rounded-xl transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:size-9",
                    hasActiveFilters
                      ? "bg-accent text-foreground"
                      : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  <Filter className="size-4" aria-hidden="true" />
                </button>
              }
            />
            <PopoverContent
              align="start"
              data-inbox-overlay="true"
              className="chat-scrollbar max-h-[min(70vh,32rem)] w-72 max-w-[calc(100vw-2rem)] gap-3 overflow-y-auto rounded-xl border-0 bg-muted p-2.5 shadow-none"
            >
              <div className="space-y-1">
                <p className="px-1 text-[11px] font-semibold text-muted-foreground">More filters</p>
                <div className="flex flex-wrap gap-1">
                  {SECONDARY_FILTERS.map((option) => {
                    const active = filter === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          onFilterChange(active ? "open" : option.value);
                          setFiltersOpen(false);
                        }}
                        className={cn(
                          "min-h-11 rounded-full px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                          active
                            ? "bg-primary font-semibold text-primary-foreground hover:bg-primary-hover"
                            : "bg-background text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <p className="px-1 text-[11px] font-semibold text-muted-foreground">Assignee</p>
                <div className="chat-scrollbar max-h-36 space-y-0.5 overflow-y-auto">
                  <button
                    type="button"
                    aria-pressed={!assignee}
                    onClick={() => {
                      onAssigneeChange(null);
                      setFiltersOpen(false);
                    }}
                    className={cn(
                      "flex min-h-11 w-full items-center rounded-lg px-2.5 text-left text-xs font-medium transition-[background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                      !assignee
                        ? "bg-background font-semibold text-foreground"
                        : "text-muted-foreground hover:bg-background hover:text-foreground",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">All assignees</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={assignee === "unassigned"}
                    onClick={() => {
                      onAssigneeChange("unassigned");
                      setFiltersOpen(false);
                    }}
                    className={cn(
                      "flex min-h-11 w-full items-center rounded-lg px-2.5 text-left text-xs font-medium transition-[background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                      assignee === "unassigned"
                        ? "bg-background font-semibold text-foreground"
                        : "text-muted-foreground hover:bg-background hover:text-foreground",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">Unassigned</span>
                  </button>
                  {members.map((member) => {
                    const active = assignee === member.id;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          onAssigneeChange(member.id);
                          setFiltersOpen(false);
                        }}
                        className={cn(
                          "flex min-h-11 w-full items-center rounded-lg px-2.5 text-left text-xs font-medium transition-[background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                          active
                            ? "bg-background font-semibold text-foreground"
                            : "text-muted-foreground hover:bg-background hover:text-foreground",
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{member.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <p className="px-1 text-[11px] font-semibold text-muted-foreground">Channel</p>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    aria-pressed={!channel}
                    onClick={() => {
                      onChannelChange(null);
                      setFiltersOpen(false);
                    }}
                    className={cn(
                      "min-h-11 rounded-full px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                      !channel
                        ? "bg-primary font-semibold text-primary-foreground hover:bg-primary-hover"
                        : "bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    All
                  </button>
                  {CHANNEL_OPTIONS.map((option) => {
                    const active = channel === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          onChannelChange(option.value);
                          setFiltersOpen(false);
                        }}
                        className={cn(
                          "min-h-11 rounded-full px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                          active
                            ? "bg-primary font-semibold text-primary-foreground hover:bg-primary-hover"
                            : "bg-background text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <p className="px-1 text-[11px] font-semibold text-muted-foreground">Labels</p>
                <div className="chat-scrollbar max-h-44 space-y-0.5 overflow-y-auto">
                  <button
                    type="button"
                    aria-pressed={!label}
                    onClick={() => {
                      onLabelChange(null);
                      setFiltersOpen(false);
                    }}
                    className={cn(
                      "flex min-h-11 w-full items-center rounded-lg px-2.5 text-left text-xs font-medium transition-[background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                      !label
                        ? "bg-background font-semibold text-foreground"
                        : "text-muted-foreground hover:bg-background hover:text-foreground",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">All labels</span>
                  </button>
                  {labelOptions.map((option) => {
                    const active = label === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          onLabelChange(option);
                          setFiltersOpen(false);
                        }}
                        className={cn(
                          "flex min-h-11 w-full items-center rounded-lg px-2.5 text-left text-xs font-medium transition-[background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                          active
                            ? "bg-background font-semibold text-foreground"
                            : "text-muted-foreground hover:bg-background hover:text-foreground",
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{option}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <p className="px-1 text-[11px] font-semibold text-muted-foreground">Saved views</p>
                {views.length > 0 && (
                  <div className="chat-scrollbar max-h-44 space-y-0.5 overflow-y-auto">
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
                        <div
                          key={view.id}
                          className={cn(
                            "flex items-center gap-0.5 rounded-lg transition-[background-color] duration-150 ease-out",
                            active ? "bg-primary text-primary-foreground" : "hover:bg-background",
                          )}
                        >
                          <button
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              onApplyView(view);
                              setFiltersOpen(false);
                            }}
                            className={cn(
                              "min-h-11 min-w-0 flex-1 truncate rounded-lg px-2.5 text-left text-xs font-medium transition-[color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none md:min-h-8",
                              active
                                ? "text-primary-foreground focus-visible:ring-background"
                                : "text-muted-foreground hover:text-foreground focus-visible:ring-ring",
                            )}
                          >
                            {view.name}
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete view ${view.name}`}
                            disabled={deleting}
                            onClick={() => onDeleteView(view.id)}
                            className={cn(
                              "flex size-11 shrink-0 items-center justify-center rounded-lg transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40 md:size-8",
                              active
                                ? "text-primary-foreground/80 hover:bg-primary-hover hover:text-primary-foreground focus-visible:ring-background"
                                : "text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring",
                            )}
                          >
                            {deleting ? (
                              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <X className="size-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
                <form onSubmit={handleSaveView} className="flex items-center gap-1.5 pt-0.5">
                  <Input
                    type="text"
                    value={viewName}
                    maxLength={80}
                    onChange={(event) => setViewName(event.target.value)}
                    placeholder="Save current view"
                    aria-label="Saved view name"
                    className="h-11 min-h-11 min-w-0 flex-1 rounded-xl border-0 bg-background px-3 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring md:h-9 md:min-h-9 md:text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!viewName.trim() || savingView}
                    aria-label="Save view"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-40 md:size-9"
                  >
                    {savingView ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="size-3.5" aria-hidden="true" />
                    )}
                  </button>
                </form>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        <fieldset
          aria-label="Conversation filter"
          className="m-0 mt-2.5 grid min-w-0 grid-cols-4 items-center gap-0.5 rounded-xl border-0 bg-muted p-0.5"
        >
          {PRIMARY_FILTERS.map((tab) => {
            const active = tab.value === filter;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange(tab.value)}
                className={cn(
                  "min-h-11 min-w-0 rounded-lg px-1.5 text-xs font-medium whitespace-nowrap transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                  active
                    ? "bg-primary font-semibold text-primary-foreground hover:bg-primary-hover"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </fieldset>

        {hasActiveFilters && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 px-0.5">
            {hasSecondaryFilter && (
              <button
                type="button"
                aria-label={`Clear ${formatEnumLabel(filter)} filter`}
                onClick={() => onFilterChange("open")}
                className={CHIP_BUTTON_CLASS}
              >
                <span>{formatEnumLabel(filter)}</span>
                <X className="size-3 shrink-0" aria-hidden="true" />
              </button>
            )}
            {assigneeLabel && (
              <button
                type="button"
                aria-label={`Clear assignee filter ${assigneeLabel}`}
                onClick={() => onAssigneeChange(null)}
                className={CHIP_BUTTON_CLASS}
              >
                <span className="max-w-32 truncate">{assigneeLabel}</span>
                <X className="size-3 shrink-0" aria-hidden="true" />
              </button>
            )}
            {channelLabel && (
              <button
                type="button"
                aria-label={`Clear channel filter ${channelLabel}`}
                onClick={() => onChannelChange(null)}
                className={CHIP_BUTTON_CLASS}
              >
                <span className="max-w-32 truncate">{channelLabel}</span>
                <X className="size-3 shrink-0" aria-hidden="true" />
              </button>
            )}
            {label && (
              <button
                type="button"
                aria-label={`Clear label filter ${label}`}
                onClick={() => onLabelChange(null)}
                className={CHIP_BUTTON_CLASS}
              >
                <span className="max-w-32 truncate">{label}</span>
                <X className="size-3 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {selectionMode && (
        <div className="shrink-0 px-2 pb-1 md:px-3">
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
            onBulkAction={onBulkAction}
          />
        </div>
      )}

      <div className="chat-scrollbar min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {isLoading && conversations.length === 0 ? (
          <div className="space-y-0.5 px-0.5 pt-1" aria-hidden="true">
            {Array.from({ length: 7 }).map((_, index) => (
              <div key={index} className="flex gap-2.5 rounded-xl px-2 py-2.5">
                <div className="size-9 shrink-0 rounded-full bg-accent motion-safe:animate-pulse" />
                <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                  <div className="h-3 w-1/2 rounded-full bg-accent motion-safe:animate-pulse" />
                  <div className="h-3 w-5/6 rounded-full bg-accent/70 motion-safe:animate-pulse" />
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
              className="mt-3 min-h-11 rounded-full bg-muted px-4 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-9"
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
                className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 text-xs font-medium text-muted-foreground transition-[background-color,color,transform,opacity] duration-150 ease-out hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60 md:min-h-9"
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
    <section className="rounded-xl bg-accent p-2" aria-label="Bulk actions" aria-busy={pending}>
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
              className="border-0 bg-background shadow-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            All
          </Label>
          {hasSelection && (
            <button
              type="button"
              onClick={onClearSelection}
              className="inline-flex min-h-11 items-center rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-background hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="chat-scrollbar -mx-0.5 flex items-center gap-1 overflow-x-auto px-0.5 pb-0.5">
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
          <DropdownMenuContent align="start" className="w-52 border-0 bg-muted p-1.5">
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
          <DropdownMenuContent align="start" className="w-44 border-0 bg-muted p-1.5">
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
        <div className="mt-1.5">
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
              className="h-11 min-h-11 min-w-0 flex-1 rounded-xl border-0 bg-background px-3 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring md:h-9 md:min-h-9 md:text-xs"
            />
            <button
              type="submit"
              disabled={!bulkLabel.trim() || pending}
              className="min-h-11 shrink-0 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-40 md:min-h-9"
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
                  className="min-h-11 shrink-0 rounded-full bg-background px-3 text-xs font-medium text-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-45 md:min-h-8"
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
  selectionMode,
  selected,
  onToggleSelect,
}: {
  item: InboxListItem;
  active: boolean;
  onSelect: (id: string) => void;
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
          "flex min-h-[64px] w-full items-start gap-1 rounded-xl px-1 py-2 transition-[background-color] duration-150 ease-out",
          selected ? "bg-accent" : "hover:bg-muted",
        )}
      >
        <span className="flex size-11 shrink-0 items-start justify-center pt-1.5">
          <Checkbox
            checked={selected}
            onCheckedChange={() => onToggleSelect(item.id)}
            aria-label={`Select ${item.contactName}`}
            className="border-0 bg-muted shadow-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </span>
        <button
          type="button"
          onClick={() => onToggleSelect(item.id)}
          aria-pressed={selected}
          className="flex min-w-0 flex-1 items-start gap-2.5 rounded-lg text-left transition-[transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex min-h-[64px] w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-[background-color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.97]",
        active ? "bg-accent" : "hover:bg-muted",
      )}
    >
      {content}
    </button>
  );
}
