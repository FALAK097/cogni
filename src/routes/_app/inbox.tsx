import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { InboxPage } from "@/features/inbox/components/inbox-page";
import { isInboxFilter, type InboxFilter } from "@/features/inbox/types";

type InboxSearch = {
  c?: string;
  f?: InboxFilter;
  label?: string;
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
    return {
      ...(conversationId ? { c: conversationId } : {}),
      ...(filter ? { f: filter } : {}),
      ...(label ? { label } : {}),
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

  function handleApplyView(nextFilter: InboxFilter, nextLabel: string | null) {
    void navigate({
      search: (previous) => ({
        ...previous,
        f: nextFilter,
        label: nextLabel ?? undefined,
      }),
      replace: true,
    });
  }

  return (
    <InboxPage
      selectedId={selectedId}
      filter={filter}
      label={label}
      onSelectConversation={handleSelectConversation}
      onFilterChange={handleFilterChange}
      onLabelChange={handleLabelChange}
      onApplyView={handleApplyView}
    />
  );
}
