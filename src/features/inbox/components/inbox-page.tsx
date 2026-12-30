import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Loader2 } from "@/components/icons";
import { cn } from "@/lib/utils";

import { inboxKeys } from "../query";
import { isInboxShortcutBlocked } from "../keyboard";
import { INBOX_FOCUS_SEARCH_EVENT, consumeInboxSearchFocus } from "../search-focus";
import {
  bulkUpdateConversations,
  createInboxView,
  deleteInboxView,
  getInboxConversation,
  getInboxData,
  listInboxViews,
  listWorkspaceLabels,
  markConversationRead,
} from "../server-fn";
import type { InboxBulkAction, InboxChannel, InboxFilter, InboxSavedView } from "../types";
import { ConversationThread } from "./conversation-thread";
import { InboxList } from "./inbox-list";
import { Inspector } from "./inspector";
import { ShortcutHelpDialog } from "./shortcut-help-dialog";

const DETAILS_OPEN_STORAGE_KEY = "cogni.inbox.detailsOpen";
const DETAILS_OPEN_EVENT = "cogni:inbox-details-open";

function subscribeDetailsOpen(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(DETAILS_OPEN_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(DETAILS_OPEN_EVENT, callback);
  };
}

function getDetailsOpenSnapshot() {
  try {
    return window.localStorage.getItem(DETAILS_OPEN_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

function getDetailsOpenServerSnapshot() {
  return true;
}

export function InboxPage({
  selectedId,
  filter,
  label,
  assignee,
  channel,
  onSelectConversation,
  onFilterChange,
  onLabelChange,
  onAssigneeChange,
  onChannelChange,
  onClearFilters,
  onApplyView,
}: {
  selectedId: string | null;
  filter: InboxFilter;
  label: string | null;
  assignee: string | null;
  channel: InboxChannel | null;
  onSelectConversation: (id: string | null) => void;
  onFilterChange: (filter: InboxFilter) => void;
  onLabelChange: (label: string | null) => void;
  onAssigneeChange: (assignee: string | null) => void;
  onChannelChange: (channel: InboxChannel | null) => void;
  onClearFilters: () => void;
  onApplyView: (view: InboxSavedView) => void;
}) {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const detailsOpen = useSyncExternalStore(
    subscribeDetailsOpen,
    getDetailsOpenSnapshot,
    getDetailsOpenServerSnapshot,
  );
  const [detailsSheetOpen, setDetailsSheetOpen] = useState(false);
  const autoSelectedRef = useRef(false);
  const markedReadRef = useRef<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  function updateDetailsOpen(next: boolean) {
    try {
      window.localStorage.setItem(DETAILS_OPEN_STORAGE_KEY, String(next));
      window.dispatchEvent(new Event(DETAILS_OPEN_EVENT));
    } catch {
      // Ignore storage access failures; the state still applies for this session.
    }
  }

  function handleDetailsClick() {
    const isDesktop =
      typeof window !== "undefined" && window.matchMedia("(min-width: 1280px)").matches;
    if (isDesktop) {
      updateDetailsOpen(!detailsOpen);
      return;
    }
    setDetailsSheetOpen(true);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const listQuery = useInfiniteQuery({
    queryKey: inboxKeys.list(filter, debouncedSearch, label ?? "", assignee ?? "", channel ?? ""),
    queryFn: ({ pageParam }) =>
      getInboxData({
        data: {
          filter,
          label: label ?? undefined,
          assignee: assignee ?? undefined,
          channel: channel ?? undefined,
          search: debouncedSearch || undefined,
          cursor: pageParam ?? undefined,
        },
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.pagination.nextCursor ?? undefined,
    refetchInterval: 5_000,
    staleTime: 2_000,
  });

  const labelsQuery = useQuery({
    queryKey: inboxKeys.labels(),
    queryFn: () => listWorkspaceLabels(),
    staleTime: 30_000,
  });

  const viewsQuery = useQuery({
    queryKey: inboxKeys.views(),
    queryFn: () => listInboxViews(),
    staleTime: 10_000,
  });

  const createViewMutation = useMutation({
    mutationFn: (name: string) =>
      createInboxView({
        data: {
          name,
          filter,
          label: label ?? undefined,
          assigneeFilter: assignee ?? "all",
          channel: channel ?? undefined,
        },
      }),
    onSuccess: async () => {
      toast.success("View saved.");
      await queryClient.invalidateQueries({ queryKey: inboxKeys.views() });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not save view.");
    },
  });

  const deleteViewMutation = useMutation({
    mutationFn: (id: string) => deleteInboxView({ data: { id } }),
    onSuccess: async () => {
      toast.success("View deleted.");
      await queryClient.invalidateQueries({ queryKey: inboxKeys.views() });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not delete view.");
    },
  });

  const bulkMutation = useMutation({
    mutationFn: (payload: { ids: string[]; action: InboxBulkAction }) => {
      const { ids, action } = payload;
      return bulkUpdateConversations({
        data: {
          conversationIds: ids,
          action: action.action,
          ...("memberId" in action ? { memberId: action.memberId } : {}),
          ...("label" in action ? { label: action.label } : {}),
          ...("snoozePreset" in action ? { snoozePreset: action.snoozePreset } : {}),
          ...("priority" in action ? { priority: action.priority } : {}),
        },
      });
    },
    onSuccess: async (result, payload) => {
      const count = result.updated;
      const suffix = count === 1 ? "" : "s";
      const labelAction =
        payload.action.action === "add_label" || payload.action.action === "remove_label";
      const message = (() => {
        switch (payload.action.action) {
          case "assign":
            return payload.action.memberId
              ? `Assigned ${count} conversation${suffix}.`
              : `Unassigned ${count} conversation${suffix}.`;
          case "add_label":
            return `Label added to ${count} conversation${suffix}.`;
          case "remove_label":
            return `Label removed from ${count} conversation${suffix}.`;
          case "snooze":
            return `Snoozed ${count} conversation${suffix}.`;
          case "close":
            return `Closed ${count} conversation${suffix}.`;
          case "reopen":
            return `Reopened ${count} conversation${suffix}.`;
          case "set_priority":
            return `Priority updated for ${count} conversation${suffix}.`;
        }
      })();
      toast.success(message);
      setSelectedIds(new Set());
      setSelectionMode(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inboxKeys.lists() }),
        ...(labelAction ? [queryClient.invalidateQueries({ queryKey: inboxKeys.labels() })] : []),
        ...payload.ids.map((id) =>
          queryClient.invalidateQueries({ queryKey: inboxKeys.detail(id) }),
        ),
      ]);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update conversations.");
    },
  });

  const detailQuery = useQuery({
    queryKey: inboxKeys.detail(selectedId ?? ""),
    queryFn: async () => {
      if (!selectedId) return null;
      return getInboxConversation({ data: { conversationId: selectedId } });
    },
    enabled: Boolean(selectedId),
    refetchInterval: selectedId ? 5_000 : false,
    staleTime: 5_000,
  });

  const detail = detailQuery.data ?? null;

  function prefetchConversation(id: string) {
    if (!id) return;
    void queryClient.prefetchQuery({
      queryKey: inboxKeys.detail(id),
      queryFn: () => getInboxConversation({ data: { conversationId: id } }),
      staleTime: 5_000,
    });
  }

  useEffect(() => {
    if (!detail) return;
    const lastUnread = detail.messages.findLast(
      (message) => message.authorType === "VISITOR" && !message.readAt,
    );
    if (!lastUnread) return;
    const key = `${detail.id}:${lastUnread.id}`;
    if (markedReadRef.current === key) return;
    markedReadRef.current = key;
    void markConversationRead({
      data: { conversationId: detail.id, throughMessageId: lastUnread.id },
    })
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: inboxKeys.lists() });
      })
      .catch(() => {
        if (markedReadRef.current === key) markedReadRef.current = null;
      });
  }, [detail, queryClient]);

  const pages = listQuery.data?.pages ?? [];
  const conversations = pages.flatMap((page) => page.conversations);
  const firstPage = pages[0];
  const listError = listQuery.isError && conversations.length === 0;
  const listLoading = listQuery.isPending;
  const visibleIds = new Set(conversations.map((conversation) => conversation.id));
  const visibleSelectedIds = new Set([...selectedIds].filter((id) => visibleIds.has(id)));

  useEffect(() => {
    if (selectedId || autoSelectedRef.current || listLoading || conversations.length === 0) return;
    if (typeof window === "undefined" || !window.matchMedia("(min-width: 768px)").matches) return;
    autoSelectedRef.current = true;
    onSelectConversation(conversations[0]!.id);
  }, [conversations, listLoading, onSelectConversation, selectedId]);

  useEffect(() => {
    if (selectedId) return;
    function attemptFocus() {
      const input = searchInputRef.current;
      if (!input) return;
      if (!consumeInboxSearchFocus()) return;
      input.focus();
      input.select();
    }
    window.addEventListener(INBOX_FOCUS_SEARCH_EVENT, attemptFocus);
    attemptFocus();
    return () => window.removeEventListener(INBOX_FOCUS_SEARCH_EVENT, attemptFocus);
  }, [selectedId]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isInboxShortcutBlocked(event)) return;
      if (event.repeat) return;

      if (event.key === "?" || (event.key === "/" && event.shiftKey)) {
        event.preventDefault();
        setShortcutsOpen(true);
        return;
      }

      if (event.key === "/") {
        event.preventDefault();
        const input = searchInputRef.current;
        if (input) {
          input.focus();
          input.select();
        }
        return;
      }

      if (event.key === "Escape") {
        const hasVisibleSelection = conversations.some((conversation) =>
          selectedIds.has(conversation.id),
        );
        if (hasVisibleSelection) {
          setSelectedIds(new Set());
        } else if (selectionMode) {
          setSelectionMode(false);
        }
        return;
      }

      const key = event.key.toLowerCase();
      if (key !== "j" && key !== "k") return;
      if (conversations.length === 0) return;
      event.preventDefault();
      const currentIndex = conversations.findIndex(
        (conversation) => conversation.id === selectedId,
      );
      let nextIndex: number;
      if (currentIndex === -1) {
        nextIndex = key === "j" ? 0 : conversations.length - 1;
      } else {
        nextIndex =
          key === "j"
            ? Math.min(conversations.length - 1, currentIndex + 1)
            : Math.max(0, currentIndex - 1);
      }
      const nextConversation = conversations[nextIndex];
      if (nextConversation) {
        setDetailsSheetOpen(false);
        onSelectConversation(nextConversation.id);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [conversations, selectedId, onSelectConversation, selectedIds, selectionMode]);

  function handleToggleSelectionMode() {
    if (selectionMode) {
      setSelectionMode(false);
      setSelectedIds(new Set());
    } else {
      setSelectionMode(true);
    }
  }

  function handleToggleSelect(id: string) {
    setSelectedIds((previous) => {
      const next = new Set([...previous].filter((entry) => visibleIds.has(entry)));
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleSelectAllVisible() {
    const allVisible = conversations.map((conversation) => conversation.id);
    const allSelected =
      allVisible.length > 0 && allVisible.every((id) => visibleSelectedIds.has(id));
    setSelectedIds(allSelected ? new Set() : new Set(allVisible));
  }

  function handleClearSelection() {
    setSelectedIds(new Set());
  }

  function handleBulkAction(action: InboxBulkAction) {
    if (visibleSelectedIds.size === 0 || bulkMutation.isPending) return;
    bulkMutation.mutate({ ids: [...visibleSelectedIds], action });
  }

  function handleFilterChange(nextFilter: InboxFilter) {
    setSelectedIds(new Set());
    setSelectionMode(false);
    onFilterChange(nextFilter);
  }

  function handleLabelChange(nextLabel: string | null) {
    setSelectedIds(new Set());
    setSelectionMode(false);
    onLabelChange(nextLabel);
  }

  function handleAssigneeChange(nextAssignee: string | null) {
    setSelectedIds(new Set());
    setSelectionMode(false);
    onAssigneeChange(nextAssignee);
  }

  function handleChannelChange(nextChannel: InboxChannel | null) {
    setSelectedIds(new Set());
    setSelectionMode(false);
    onChannelChange(nextChannel);
  }

  function handleClearFilters() {
    setSelectedIds(new Set());
    setSelectionMode(false);
    onClearFilters();
  }

  function handleApplyView(view: InboxSavedView) {
    setSelectedIds(new Set());
    setSelectionMode(false);
    onApplyView(view);
  }

  function handleSearchChange(value: string) {
    setSelectedIds(new Set());
    setSelectionMode(false);
    setSearchInput(value);
  }

  async function handleCreateView(name: string): Promise<boolean> {
    if (createViewMutation.isPending) return false;
    try {
      await createViewMutation.mutateAsync(name);
      return true;
    } catch {
      return false;
    }
  }

  return (
    <>
      <div className="flex h-full min-h-0 w-full">
        <InboxList
          conversations={conversations}
          counts={firstPage?.counts}
          members={firstPage?.members ?? []}
          filter={filter}
          onFilterChange={handleFilterChange}
          label={label}
          labels={labelsQuery.data ?? []}
          onLabelChange={handleLabelChange}
          assignee={assignee}
          onAssigneeChange={handleAssigneeChange}
          channel={channel}
          onChannelChange={handleChannelChange}
          onClearFilters={handleClearFilters}
          views={viewsQuery.data ?? []}
          onApplyView={handleApplyView}
          onCreateView={handleCreateView}
          onDeleteView={(id) => deleteViewMutation.mutate(id)}
          savingView={createViewMutation.isPending}
          deletingViewId={
            deleteViewMutation.isPending ? (deleteViewMutation.variables ?? null) : null
          }
          search={searchInput}
          onSearchChange={handleSearchChange}
          searchInputRef={searchInputRef}
          selectedId={selectedId}
          onSelect={(id) => {
            setDetailsSheetOpen(false);
            onSelectConversation(id);
          }}
          onPrefetch={prefetchConversation}
          selectionMode={selectionMode}
          onToggleSelectionMode={handleToggleSelectionMode}
          selectedIds={visibleSelectedIds}
          onToggleSelect={handleToggleSelect}
          onSelectAllVisible={handleSelectAllVisible}
          onClearSelection={handleClearSelection}
          onBulkAction={handleBulkAction}
          bulkPending={bulkMutation.isPending}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          isLoading={listLoading}
          isError={listError}
          onRetry={() => {
            void listQuery.refetch();
          }}
          hasMore={Boolean(listQuery.hasNextPage)}
          isLoadingMore={listQuery.isFetchingNextPage}
          onLoadMore={() => {
            if (listQuery.hasNextPage && !listQuery.isFetchingNextPage) {
              void listQuery.fetchNextPage();
            }
          }}
          className={selectedId ? "hidden md:flex" : "flex"}
        />

        <section
          aria-label="Conversation"
          className={cn(
            "h-full min-h-0 min-w-0 flex-1 flex-col bg-background",
            selectedId ? "flex" : "hidden md:flex",
          )}
        >
          {selectedId ? (
            detail ? (
              <ConversationThread
                key={detail.id}
                detail={detail}
                onBack={() => {
                  setDetailsSheetOpen(false);
                  onSelectConversation(null);
                }}
                detailsOpen={detailsOpen}
                detailsSheetOpen={detailsSheetOpen}
                onDetailsSheetOpenChange={setDetailsSheetOpen}
                onDetailsClick={handleDetailsClick}
              />
            ) : detailQuery.isError ? (
              <ThreadMessage
                text="Could not load conversation."
                actionLabel="Try again"
                onAction={() => {
                  void detailQuery.refetch();
                }}
              />
            ) : detailQuery.isPending ? (
              <ThreadLoading />
            ) : (
              <ThreadMessage
                text="Conversation not found."
                actionLabel="Back to inbox"
                onAction={() => {
                  setDetailsSheetOpen(false);
                  onSelectConversation(null);
                }}
              />
            )
          ) : (
            <EmptyThread />
          )}
        </section>

        {detailsOpen ? (
          <aside
            aria-label="Conversation details"
            className="hidden w-[320px] shrink-0 bg-surface-subtle xl:flex"
          >
            {selectedId && detail ? (
              <Inspector key={detail.id} detail={detail} onClose={() => updateDetailsOpen(false)} />
            ) : (
              <div className="h-full w-full bg-surface-subtle" aria-hidden="true" />
            )}
          </aside>
        ) : null}
      </div>
      <ShortcutHelpDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </>
  );
}

function EmptyThread() {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-background px-6 text-center">
      <CogniMascot size={56} mood="idle" trackCursor={false} />
      <p className="mt-3 text-sm font-medium text-muted-foreground">Select a conversation</p>
    </div>
  );
}

function ThreadLoading() {
  return (
    <div className="flex h-full items-center justify-center bg-background">
      <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden="true" />
      <span className="sr-only">Loading conversation</span>
    </div>
  );
}

function ThreadMessage({
  text,
  actionLabel,
  onAction,
}: {
  text: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-background px-6 text-center">
      <p className="text-sm font-medium text-foreground">{text}</p>
      <button
        type="button"
        onClick={onAction}
        className="mt-3 min-h-11 rounded-full bg-muted px-4 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-9 md:text-xs"
      >
        {actionLabel}
      </button>
    </div>
  );
}
