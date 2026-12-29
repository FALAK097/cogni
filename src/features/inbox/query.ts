export const inboxKeys = {
  all: ["inbox"] as const,
  lists: () => [...inboxKeys.all, "list"] as const,
  list: (filter: string, search: string, label = "", assignee = "", channel = "") =>
    [...inboxKeys.lists(), filter, search, label, assignee, channel] as const,
  details: () => [...inboxKeys.all, "detail"] as const,
  detail: (id: string) => [...inboxKeys.details(), id] as const,
  labels: () => [...inboxKeys.all, "labels"] as const,
  views: () => [...inboxKeys.all, "views"] as const,
  macros: () => [...inboxKeys.all, "macros"] as const,
};
