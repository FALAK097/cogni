import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { InboxPage } from "@/features/inbox/components/inbox-page";
import {
  isInboxChannel,
  isInboxFilter,
  type InboxChannel,
  type InboxFilter,
  type InboxSavedView,
} from "@/features/inbox/types";

type InboxSearch = {
  c?: string;
  f?: InboxFilter;
  label?: string;
  assignee?: string;
  channel?: InboxChannel;
};

export const Route = createFileRoute("/_app/inbox")({
  validateSearch: (search: Record<string, unknown>): InboxSearch => {
    const conversationId =
      typeof search.c === "string" && search.c.trim().length > 0 && search.c.length <= 128
        ? search.c
        : undefined;
    const filter = isInboxFilter(search.f) ? search.f : undefined;
    const rawLabel = typeof search.label === "string" ? search.label.trim().toLowerCase() : "";
    const label = rawLabel.length > 0 && rawLabel.length <= 40 ? rawLabel : undefined;
    const rawAssignee = typeof search.assignee === "string" ? search.assignee.trim() : "";
    const assignee = rawAssignee.length > 0 && rawAssignee.length <= 128 ? rawAssignee : undefined;
    const channel = isInboxChannel(search.channel) ? search.channel : undefined;
    return {
      ...(conversationId ? { c: conversationId } : {}),
      ...(filter ? { f: filter } : {}),
      ...(label ? { label } : {}),
      ...(assignee ? { assignee } : {}),
      ...(channel ? { channel } : {}),
    };
  },
  component: InboxRoute,
});

function InboxRoute() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const selectedId = search.c ?? null;
  const filter: InboxFilter = search.f ?? "open";
  const label = search.label ?? null;
  const assignee = search.assignee ?? null;
  const channel = search.channel ?? null;

  function handleSelectConversation(id: string | null) {
    void navigate({
      search: (previous) => ({ ...previous, c: id ?? undefined }),
      replace: true,
    });
  }

  function handleFilterChange(nextFilter: InboxFilter) {
    void navigate({
      search: (previous) => ({ ...previous, f: nextFilter }),
      replace: true,
    });
  }

  function handleLabelChange(nextLabel: string | null) {
    void navigate({
      search: (previous) => ({ ...previous, label: nextLabel ?? undefined }),
      replace: true,
    });
  }

  function handleAssigneeChange(nextAssignee: string | null) {
    void navigate({
      search: (previous) => ({ ...previous, assignee: nextAssignee ?? undefined }),
      replace: true,
    });
  }

  function handleChannelChange(nextChannel: InboxChannel | null) {
    void navigate({
      search: (previous) => ({ ...previous, channel: nextChannel ?? undefined }),
      replace: true,
    });
  }

  function handleClearFilters() {
    void navigate({
      search: (previous) => ({
        ...previous,
        f: undefined,
        label: undefined,
        assignee: undefined,
        channel: undefined,
      }),
      replace: true,
    });
  }

  function handleApplyView(view: InboxSavedView) {
    const viewAssignee = view.assigneeFilter === "all" ? null : view.assigneeFilter;
    const viewChannel = isInboxChannel(view.channel) ? view.channel : null;
    void navigate({
      search: (previous) => ({
        ...previous,
        f: view.filter,
        label: view.labelFilter ?? undefined,
        assignee: viewAssignee ?? undefined,
        channel: viewChannel ?? undefined,
      }),
      replace: true,
    });
  }

  return (
    <InboxPage
      selectedId={selectedId}
      filter={filter}
      label={label}
      assignee={assignee}
      channel={channel}
      onSelectConversation={handleSelectConversation}
      onFilterChange={handleFilterChange}
      onLabelChange={handleLabelChange}
      onAssigneeChange={handleAssigneeChange}
      onChannelChange={handleChannelChange}
      onClearFilters={handleClearFilters}
      onApplyView={handleApplyView}
    />
  );
}
