import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Loader2 } from "@/components/icons";
import { cn } from "@/lib/utils";

import { inboxKeys } from "../query";
import { isInboxShortcutBlocked } from "../keyboard";
import {
  createInboxView,
  deleteInboxView,
  getInboxConversation,
  getInboxData,
  listInboxViews,
  listWorkspaceLabels,
  markConversationRead,
} from "../server-fn";
import type { InboxFilter } from "../types";
import { ConversationThread } from "./conversation-thread";
import { InboxList } from "./inbox-list";
import { Inspector } from "./inspector";

export function InboxPage({
  selectedId,
  filter,
  label,
  onSelectConversation,
  onFilterChange,
  onLabelChange,
  onApplyView,
}: {
  selectedId: string | null;
  filter: InboxFilter;
  label: string | null;
  onSelectConversation: (id: string | null) => void;
  onFilterChange: (filter: InboxFilter) => void;
  onLabelChange: (label: string | null) => void;
  onApplyView: (filter: InboxFilter, label: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const markedReadRef = useRef<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const listQuery = useInfiniteQuery({
    queryKey: inboxKeys.list(filter, debouncedSearch, label ?? ""),
    queryFn: ({ pageParam }) =>
      getInboxData({
        data: {
          filter,
          label: label ?? undefined,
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
        data: { name, filter, label: label ?? undefined },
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

  const detailQuery = useQuery({
    queryKey: inboxKeys.detail(selectedId ?? ""),
    queryFn: async () => {
      if (!selectedId) return null;
      return getInboxConversation({ data: { conversationId: selectedId } });
    },
    enabled: Boolean(selectedId),
    refetchInterval: selectedId ? 5_000 : false,
    staleTime: 2_000,
  });

  const detail = detailQuery.data ?? null;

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

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isInboxShortcutBlocked(event)) return;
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
      if (nextConversation) onSelectConversation(nextConversation.id);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [conversations, selectedId, onSelectConversation]);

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
    <div className="flex h-full min-h-0 w-full">
      <InboxList
        conversations={conversations}
        counts={firstPage?.counts}
        filter={filter}
        onFilterChange={onFilterChange}
        label={label}
        labels={labelsQuery.data ?? []}
        onLabelChange={onLabelChange}
        views={viewsQuery.data ?? []}
        onApplyView={onApplyView}
        onCreateView={handleCreateView}
        onDeleteView={(id) => deleteViewMutation.mutate(id)}
        savingView={createViewMutation.isPending}
        deletingViewId={
          deleteViewMutation.isPending ? (deleteViewMutation.variables ?? null) : null
        }
        search={searchInput}
        onSearchChange={setSearchInput}
        selectedId={selectedId}
        onSelect={(id) => onSelectConversation(id)}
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
            <ConversationThread detail={detail} onBack={() => onSelectConversation(null)} />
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
              onAction={() => onSelectConversation(null)}
            />
          )
        ) : (
          <EmptyThread />
        )}
      </section>

      <aside
        aria-label="Conversation details"
        className="hidden w-[280px] shrink-0 bg-surface-subtle xl:flex"
      >
        {selectedId && detail ? (
          <Inspector key={detail.id} detail={detail} />
        ) : (
          <div className="h-full w-full bg-surface-subtle" aria-hidden="true" />
        )}
      </aside>
    </div>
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
