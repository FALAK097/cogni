import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  CheckCircle,
  ChevronDown,
  Clock,
  HelpCircle,
  Loader2,
  MinusCircle,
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
import { SNOOZE_PRESET_OPTIONS } from "@/features/conversations/snooze-schedule";
import { cn } from "@/lib/utils";

import { formatEnumLabel, formatRelativeTime, getUrgencyBadge } from "../format";
import { MACRO_PRIORITIES } from "../macro-types";
import type {
  InboxBulkAction,
  InboxCounts,
  InboxFilter,
  InboxListItem,
  InboxMember,
  InboxSavedView,
} from "../types";
import { Pill } from "./ui";

const PRIMARY_FILTERS: Array<{ value: InboxFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "unread", label: "Unread" },
  { value: "mine", label: "Mine" },
  { value: "snoozed", label: "Snoozed" },
];

const ICON_BUTTON_CLASS =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-45 md:size-8";

const BULK_BUTTON_CLASS =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-background px-3 text-xs font-medium text-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45 md:min-h-8";

const DROPDOWN_CONTENT_CLASS = "w-56 border-0 bg-muted p-1.5 ";

export type InboxListProps = {
  conversations: InboxListItem[];
  counts: InboxCounts | undefined;
  members: InboxMember[];
  filter: InboxFilter;
  onFilterChange: (filter: InboxFilter) => void;
  label: string | null;
  labels: string[];
  onLabelChange: (label: string | null) => void;
  views: InboxSavedView[];
  onApplyView: (filter: InboxFilter, label: string | null) => void;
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
  const [saveOpen, setSaveOpen] = useState(false);
  const [viewName, setViewName] = useState("");
  const saveFormRef = useRef<HTMLFormElement>(null);
  const viewInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!saveOpen) return;
    viewInputRef.current?.focus();
    function handlePointerDown(event: MouseEvent) {
      if (!saveFormRef.current?.contains(event.target as Node)) {
        setSaveOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [saveOpen]);

  const tabs = PRIMARY_FILTERS.some((tab) => tab.value === filter)
    ? PRIMARY_FILTERS
    : [...PRIMARY_FILTERS, { value: filter, label: formatEnumLabel(filter) }];
  const trimmedSearch = search.trim();
  const labelOptions = label && !labels.includes(label) ? [label, ...labels] : labels;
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
      setSaveOpen(false);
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
            <Link to="/leads" aria-label="Contacts" title="Contacts" className={ICON_BUTTON_CLASS}>
              <Users className="size-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              aria-label="Keyboard shortcuts"
              onClick={onOpenShortcuts}
              className={ICON_BUTTON_CLASS}
            >
              <HelpCircle className="size-4" aria-hidden="true" />
            </button>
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
          </div>
        </div>

        <div className="relative mt-2.5">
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

        <fieldset
          aria-label="Conversation filter"
          className="m-0 mt-2.5 flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-xl border-0 bg-muted p-0.5"
        >
          {tabs.map((tab) => {
            const active = tab.value === filter;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange(tab.value)}
                className={cn(
                  "min-h-11 flex-1 shrink-0 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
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

        <div className="mt-2 flex flex-wrap items-center gap-1.5 px-0.5">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label="Filter by label"
                  className={cn(
                    "inline-flex min-h-11 max-w-48 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                    label
                      ? "bg-accent font-semibold text-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  <span className="truncate">{label ?? "All labels"}</span>
                  <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
                </button>
              }
            />
            <DropdownMenuContent align="start" className={DROPDOWN_CONTENT_CLASS}>
              <DropdownMenuItem className="min-h-11 md:min-h-9" onClick={() => onLabelChange(null)}>
                <span className={cn("min-w-0 flex-1 truncate", !label && "font-semibold")}>
                  All labels
                </span>
              </DropdownMenuItem>
              {labelOptions.length > 0 && <DropdownMenuSeparator className="bg-muted" />}
              {labelOptions.map((option) => (
                <DropdownMenuItem
                  key={option}
                  className="min-h-11 md:min-h-9"
                  onClick={() => onLabelChange(option)}
                >
                  <span
                    className={cn("min-w-0 flex-1 truncate", label === option && "font-semibold")}
                  >
                    {option}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {label && (
            <button
              type="button"
              aria-label="Clear label filter"
              onClick={() => onLabelChange(null)}
              className={cn(ICON_BUTTON_CLASS, "md:size-8")}
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}

          <span className="flex-1" />

          {saveOpen ? (
            <form
              ref={saveFormRef}
              onSubmit={handleSaveView}
              className="inline-flex shrink-0 items-center gap-1"
            >
              <Input
                ref={viewInputRef}
                type="text"
                value={viewName}
                maxLength={80}
                onChange={(event) => setViewName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setSaveOpen(false);
                    setViewName("");
                  }
                }}
                placeholder="View name"
                aria-label="Saved view name"
                className="min-h-11 w-28 min-w-0 rounded-xl bg-muted px-2.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8 md:w-36 md:text-xs"
              />
              <button
                type="submit"
                disabled={!viewName.trim() || savingView}
                aria-label="Save view"
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-[background-color,transform,opacity] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-40 md:size-8"
              >
                {savingView ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                aria-label="Cancel saving view"
                onClick={() => {
                  setSaveOpen(false);
                  setViewName("");
                }}
                className={cn(ICON_BUTTON_CLASS, "md:size-8")}
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setSaveOpen(true)}
              aria-expanded={false}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8"
            >
              <Save className="size-3.5" aria-hidden="true" />
              Save view
            </button>
          )}
        </div>

        {views.length > 0 && (
          <div className="mt-1 flex items-center gap-1 overflow-x-auto px-0.5 pb-1">
            {views.map((view) => {
              const active =
                view.filter === filter && (view.labelFilter ?? null) === (label ?? null);
              return (
                <div
                  key={view.id}
                  className={cn(
                    "inline-flex shrink-0 items-center rounded-full transition-[background-color] duration-150 ease-out",
                    active ? "bg-primary text-primary-foreground" : "bg-muted",
                  )}
                >
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onApplyView(view.filter, view.labelFilter ?? null)}
                    className={cn(
                      "min-h-11 rounded-full py-0 pr-1 pl-3 text-xs font-medium transition-[color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none md:min-h-8",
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
                    disabled={deletingViewId === view.id}
                    onClick={() => onDeleteView(view.id)}
                    className={cn(
                      "flex size-11 shrink-0 items-center justify-center rounded-full transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40 md:size-8",
                      active
                        ? "text-primary-foreground/80 hover:bg-primary-hover hover:text-primary-foreground focus-visible:ring-background"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring",
                    )}
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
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
              className="min-h-11 md:min-h-9"
              onClick={() => runAction({ action: "assign", memberId: null })}
            >
              <span className="min-w-0 flex-1 truncate">Unassigned</span>
            </DropdownMenuItem>
            {members.length > 0 && <DropdownMenuSeparator className="bg-muted" />}
            {members.map((member) => (
              <DropdownMenuItem
                key={member.id}
                disabled={pending}
                className="min-h-11 md:min-h-9"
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
                className="min-h-11 md:min-h-9"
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
          <DropdownMenuContent align="start" className="w-52 border-0 bg-muted p-1.5 ">
            {SNOOZE_PRESET_OPTIONS.map((option) => (
              <DropdownMenuItem
                key={option.value}
                disabled={pending}
                className="min-h-11 md:min-h-9"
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
          <DropdownMenuContent align="start" className="w-44 border-0 bg-muted p-1.5 ">
            {MACRO_PRIORITIES.map((priority) => (
              <DropdownMenuItem
                key={priority}
                disabled={pending}
                className="min-h-11 md:min-h-9"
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
          <span
            className={cn(
              "shrink-0 text-[11px] tabular-nums",
              unread ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {formatRelativeTime(item.lastMessageAt)}
          </span>
        </div>
        <p
          className={cn(
            "mt-0.5 truncate text-xs",
            unread ? "text-foreground/80" : "text-muted-foreground",
          )}
        >
          {item.preview || item.subject}
        </p>
        {(badge || unread) && (
          <div className="mt-1.5 flex min-h-4 items-center gap-1.5">
            {badge && <Pill tone="tag">{badge}</Pill>}
            {unread && (
              <span
                className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums"
                aria-label={`${item.unreadCount} unread`}
              >
                {item.unreadCount}
              </span>
            )}
          </div>
        )}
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
        <span className="flex size-11 shrink-0 items-start justify-center pt-1.5 md:pt-1.5">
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
