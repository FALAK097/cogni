import { useEffect, useRef, useState, type FormEvent } from "react";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import { ChevronDown, Loader2, Save, Search, X } from "@/components/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { formatEnumLabel, formatRelativeTime, getUrgencyBadge } from "../format";
import type { InboxCounts, InboxFilter, InboxListItem, InboxSavedView } from "../types";
import { Pill } from "./ui";

const PRIMARY_FILTERS: Array<{ value: InboxFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "unread", label: "Unread" },
  { value: "mine", label: "Mine" },
  { value: "snoozed", label: "Snoozed" },
];

export type InboxListProps = {
  conversations: InboxListItem[];
  counts: InboxCounts | undefined;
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
  selectedId: string | null;
  onSelect: (id: string) => void;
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
  selectedId,
  onSelect,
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
        "h-full min-h-0 min-w-0 flex-col bg-surface-subtle md:w-[280px] md:shrink-0 xl:w-[320px]",
        className,
      )}
    >
      <div className="shrink-0 px-3 pt-3 pb-1 md:px-4 md:pt-4">
        <div className="flex items-baseline justify-between gap-2 px-1">
          <h1 className="font-display text-lg font-bold tracking-tight text-foreground">Inbox</h1>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {counts?.total ?? conversations.length}
          </span>
        </div>

        <div className="relative mt-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="text"
            inputMode="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search conversations"
            aria-label="Search conversations"
            className="h-11 min-h-11 w-full rounded-full border-0 bg-muted pr-12 pl-9 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring md:h-10 md:min-h-10 md:text-sm"
          />
          {search.length > 0 && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange("")}
              className="absolute top-1/2 right-0 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-[color,background-color,transform] duration-150 ease-out hover:bg-background hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-2 flex items-center gap-1 overflow-x-auto px-0.5 pb-1">
          {tabs.map((tab) => {
            const active = tab.value === filter;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange(tab.value)}
                className={cn(
                  "min-h-11 shrink-0 rounded-full px-3 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8 md:text-xs",
                  active
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-1 flex items-center gap-1.5 px-0.5">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label="Filter by label"
                  className={cn(
                    "inline-flex min-h-11 max-w-48 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                    label
                      ? "bg-accent text-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="truncate">{label ?? "All labels"}</span>
                  <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
                </button>
              }
            />
            <DropdownMenuContent
              align="start"
              className="w-56 border-0 bg-popover p-1.5 shadow-none ring-0"
            >
              <DropdownMenuItem className="min-h-11 md:min-h-9" onClick={() => onLabelChange(null)}>
                <span className={cn("min-w-0 flex-1 truncate", !label && "font-semibold")}>
                  All labels
                </span>
              </DropdownMenuItem>
              {labelOptions.length > 0 && <DropdownMenuSeparator className="bg-accent" />}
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
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:size-8"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-1.5 flex items-center gap-1.5 overflow-x-auto px-0.5 pb-1">
          {views.map((view) => {
            const active = view.filter === filter && (view.labelFilter ?? null) === (label ?? null);
            return (
              <div
                key={view.id}
                className={cn(
                  "inline-flex shrink-0 items-center rounded-full transition-[background-color] duration-150 ease-out",
                  active ? "bg-accent" : "bg-muted",
                )}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onApplyView(view.filter, view.labelFilter ?? null)}
                  className={cn(
                    "min-h-11 rounded-full py-0 pr-1.5 pl-3 text-xs font-medium transition-[color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8",
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {view.name}
                </button>
                <button
                  type="button"
                  aria-label={`Delete view ${view.name}`}
                  disabled={deletingViewId === view.id}
                  onClick={() => onDeleteView(view.id)}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-40 md:size-8"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </div>
            );
          })}

          {saveOpen ? (
            <form
              ref={saveFormRef}
              onSubmit={handleSaveView}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted p-1"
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
                className="min-h-11 w-32 min-w-0 rounded-full bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8 md:w-36 md:text-xs"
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
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:size-8"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setSaveOpen(true)}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-muted px-3 text-xs font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8"
            >
              <Save className="size-3.5" aria-hidden="true" />
              Save view
            </button>
          )}
        </div>
      </div>

      <div className="chat-scrollbar min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {isLoading && conversations.length === 0 ? (
          <div className="space-y-1.5 px-1 pt-1" aria-hidden="true">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="flex gap-2.5 rounded-xl px-2 py-2.5">
                <div className="size-8 shrink-0 rounded-full bg-muted motion-safe:animate-pulse" />
                <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                  <div className="h-3 w-1/2 rounded-full bg-muted motion-safe:animate-pulse" />
                  <div className="h-3 w-5/6 rounded-full bg-muted/70 motion-safe:animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : isError && conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <p className="text-sm font-medium text-foreground">Could not load conversations.</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 min-h-11 rounded-full bg-muted px-4 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] md:min-h-9 md:text-xs"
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
              />
            ))}
            {hasMore && (
              <button
                type="button"
                disabled={isLoadingMore}
                onClick={onLoadMore}
                className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-muted px-4 text-sm font-medium text-foreground transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60 md:min-h-9 md:text-xs"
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

function ConversationRow({
  item,
  active,
  onSelect,
}: {
  item: InboxListItem;
  active: boolean;
  onSelect: (id: string) => void;
}) {
  const badge = getUrgencyBadge({
    status: item.status,
    priority: item.priority,
    contactUrgency: item.contactUrgency,
  });
  const unread = item.unreadCount > 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex min-h-[64px] w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-[background-color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.99]",
        active ? "bg-accent" : "hover:bg-accent/60",
      )}
    >
      <ClientAvatar
        seed={item.contactId || item.contactName}
        imageUrl={item.contactAvatarUrl}
        alt={item.contactName}
        size={32}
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
          <span className="shrink-0 text-[11px] font-medium text-muted-foreground tabular-nums">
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
          <div className="mt-1 flex min-h-4 items-center gap-1.5">
            {badge && <Pill tone="tag">{badge}</Pill>}
            {unread && (
              <span
                className="size-2 shrink-0 rounded-full bg-primary"
                aria-label={`${item.unreadCount} unread`}
              />
            )}
          </div>
        )}
      </div>
    </button>
  );
}
