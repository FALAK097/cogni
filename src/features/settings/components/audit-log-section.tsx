"use client";

import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";

import { ChevronRight, History, Loader2, Search, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ACTION_OUTCOME_UNKNOWN_MESSAGE,
  getActionStatusForDisplay,
} from "@/features/integrations/action-recovery";
import { listAuditEvents, type AuditEventRow } from "@/features/settings/server-fn";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 25;

const KEY_LABELS: Record<string, string> = {
  attendeeEmail: "Attendee",
  endAt: "End",
  entityId: "Entity",
  errorMessage: "Error",
  fields: "Fields",
  hostname: "Hostname",
  interval: "Interval",
  name: "Name",
  plan: "Plan",
  ruleId: "Rule ID",
  ruleName: "Rule",
  startAt: "Start",
  status: "Status",
  tokenPrefix: "Token prefix",
  tool: "Tool",
  userId: "User",
  via: "Via",
  version: "Version",
};

const TYPE_ACRONYMS: Record<string, string> = {
  api: "API",
  id: "ID",
  mcp: "MCP",
  qa: "QA",
};

const STATUS_LABEL: Record<string, string> = {
  COMPLETED: "Completed",
  FAILED: "Failed",
  PENDING: "Pending",
  RUNNING: "Running",
  NOT_SENT: "Not sent",
  UNKNOWN: "Unknown",
};

const STATUS_CLASS: Record<string, string> = {
  COMPLETED: "bg-success-muted text-success-foreground",
  FAILED: "bg-destructive-muted text-destructive-foreground",
  PENDING: "bg-warning-muted text-warning-foreground",
  RUNNING: "bg-warning-muted text-warning-foreground",
  NOT_SENT: "bg-muted text-muted-foreground",
  UNKNOWN: "bg-muted text-muted-foreground",
};

function humanizeEventType(value: string): string {
  const words = value
    .trim()
    .split(/[._-]+/)
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase();
      return TYPE_ACRONYMS[lower] ?? lower;
    });
  if (words.length === 0) return "Event";
  return words
    .map((word, index) => (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(" ");
}

function auditTypeLabel(value: string): string {
  return value === "integration_action" ? "Integration actions" : humanizeEventType(value);
}

function humanizeKey(key: string): string {
  const mapped = KEY_LABELS[key];
  if (mapped) return mapped;
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();
  if (!words) return key;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function formatPayloadValue(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    return trimmed.length > 64 ? `${trimmed.slice(0, 61)}…` : trimmed;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value === null) return "none";
  if (Array.isArray(value)) {
    const entries = value
      .filter((entry): entry is string => typeof entry === "string")
      .map((entry) => entry.trim())
      .filter(Boolean);
    if (entries.length === 0) return null;
    const preview = entries.slice(0, 4).join(", ");
    return entries.length > 4 ? `${preview} +${entries.length - 4}` : preview;
  }
  return null;
}

function parseAuditPayload(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function payloadSummary(payload: Record<string, unknown> | null): string | null {
  if (!payload) return null;
  const parts: string[] = [];
  for (const [key, value] of Object.entries(payload)) {
    if (parts.length >= 3) break;
    const formatted = formatPayloadValue(value);
    if (!formatted) continue;
    parts.push(`${humanizeKey(key)}: ${formatted}`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

function formatRelative(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return formatDistanceToNow(date, { addSuffix: true });
}

function formatExact(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso || "—";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);
}

function formatRawPayload(payload: string): string {
  const raw = payload.trim();
  if (!raw) return "{}";
  try {
    const parsed: unknown = JSON.parse(raw);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return raw;
  }
}

function formatRawJson(raw: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function actionStatus(event: AuditEventRow): string {
  const status = event.status ?? "UNKNOWN";
  return getActionStatusForDisplay(status, event.provider ?? "", event.actionType ?? undefined);
}

export function AuditLogSection() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const query = useInfiniteQuery({
    queryKey: ["settings", "audit", search, typeFilter],
    queryFn: ({ pageParam }) =>
      listAuditEvents({
        data: {
          search: search || undefined,
          type: typeFilter === "all" ? undefined : typeFilter,
          limit: PAGE_SIZE,
          offset: pageParam,
        },
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.hasMore && lastPage.events.length > 0
        ? lastPageParam + lastPage.events.length
        : undefined,
    staleTime: 15_000,
  });

  const events = useMemo(
    () => query.data?.pages.flatMap((page) => page.events) ?? [],
    [query.data],
  );
  const types = useMemo(() => query.data?.pages[0]?.types ?? [], [query.data]);

  const typeOptions = useMemo(() => {
    const options = [
      { value: "all", label: "All events" },
      ...types.map((type) => ({ value: type, label: auditTypeLabel(type) })),
    ];
    if (typeFilter !== "all" && !types.includes(typeFilter)) {
      options.push({ value: typeFilter, label: auditTypeLabel(typeFilter) });
    }
    return options;
  }, [typeFilter, types]);

  function toggleExpanded(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section aria-labelledby="settings-audit-heading">
      <h2
        id="settings-audit-heading"
        className="font-display text-base font-semibold tracking-tight text-foreground"
      >
        Audit log
      </h2>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex min-h-11 min-w-0 flex-1 items-center rounded-xl bg-muted transition-[box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-ring sm:min-h-10 sm:max-w-md">
          <label
            htmlFor="audit-log-search-input"
            className="flex min-h-11 min-w-0 flex-1 cursor-text items-center gap-2 pr-2 pl-3 sm:min-h-10"
          >
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Input
              id="audit-log-search-input"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search audit log"
              aria-label="Search audit log"
              className="h-auto min-h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0 [&::-webkit-search-cancel-button]:hidden sm:min-h-10 sm:text-sm"
            />
          </label>
          {searchInput ? (
            <div className="pr-1">
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput("")}
                className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-hover-subtle hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none motion-reduce:active:scale-100 sm:size-8"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>

        <Select
          value={typeFilter}
          items={typeOptions}
          onValueChange={(next) => {
            if (typeof next === "string") setTypeFilter(next);
          }}
        >
          <SelectTrigger
            aria-label="Filter by event type"
            className="h-11 min-h-11 w-full rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:w-56 sm:text-sm"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-lg bg-muted ring-0">
            {typeOptions.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
                className="focus:bg-primary/[0.08] focus:text-foreground"
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {query.isPending && !query.data ? (
        <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Loading audit log…
        </div>
      ) : query.isError && !query.data ? (
        <EmptyState
          mode="inline"
          isError
          icon={History}
          title="Could not load audit log."
          className="mt-4 rounded-2xl bg-surface-subtle"
        >
          <Button
            type="button"
            variant="secondary"
            onClick={() => void query.refetch()}
            className="min-h-11 bg-muted px-4 text-sm text-foreground hover:bg-primary/[0.05] sm:min-h-10"
          >
            Try again
          </Button>
        </EmptyState>
      ) : events.length === 0 ? (
        <EmptyState
          mode="inline"
          icon={History}
          title={search || typeFilter !== "all" ? "No matching events." : "No audit events yet."}
          className="mt-4 rounded-2xl bg-surface-subtle"
        />
      ) : (
        <div className="mt-4 space-y-1">
          {events.map((event) => {
            const rowKey = `${event.kind}:${event.id}`;
            const isExpanded = expanded.has(rowKey);
            const isAction = event.kind === "integration_action";
            const status = isAction ? actionStatus(event) : null;
            const summary = payloadSummary(parseAuditPayload(event.payload));
            const errorMessage = isAction
              ? (event.errorMessage ??
                (status === "UNKNOWN" ? ACTION_OUTCOME_UNKNOWN_MESSAGE : null))
              : null;
            const resultRaw = isAction ? formatRawJson(event.result) : null;
            const actionTypeLabel = isAction ? humanizeEventType(event.actionType ?? "action") : "";
            const providerLabel = isAction ? humanizeEventType(event.provider ?? "") : "";
            return (
              <article key={rowKey} className="rounded-xl">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleExpanded(rowKey)}
                  className="flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-3 text-left transition-[background-color] duration-150 ease-out hover:bg-hover-subtle focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <ChevronRight
                    className={cn(
                      "mt-1 size-4 shrink-0 text-muted-foreground transition-[transform] duration-150 ease-out motion-reduce:transition-none",
                      isExpanded && "rotate-90",
                    )}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0">
                      <span className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground">
                          {isAction ? actionTypeLabel : humanizeEventType(event.type)}
                        </span>
                        {status ? (
                          <span
                            className={cn(
                              "rounded-full px-2 py-1 text-xs font-medium",
                              STATUS_CLASS[status] ?? "bg-muted text-muted-foreground",
                            )}
                          >
                            {STATUS_LABEL[status] ?? humanizeEventType(status)}
                          </span>
                        ) : null}
                      </span>
                      <time
                        dateTime={event.createdAt}
                        title={formatExact(event.createdAt)}
                        className="text-xs text-muted-foreground"
                      >
                        {formatRelative(event.createdAt)}
                      </time>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {isAction ? (
                        <span>{providerLabel}</span>
                      ) : event.entityId ? (
                        <span className="max-w-64 truncate font-mono">{event.entityId}</span>
                      ) : (
                        <span>No entity</span>
                      )}
                      {summary ? <span className="min-w-0 break-words">{summary}</span> : null}
                    </div>
                    {errorMessage ? (
                      <div className="mt-1 text-xs break-words text-destructive">
                        {errorMessage}
                      </div>
                    ) : null}
                  </div>
                </button>

                {isExpanded ? (
                  <div className="px-3 pb-3 pl-12">
                    <dl className="grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                      {isAction ? (
                        <>
                          <div className="min-w-0">
                            <dt className="text-muted-foreground">Integration</dt>
                            <dd className="break-all text-foreground">{providerLabel}</dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-muted-foreground">Action</dt>
                            <dd className="break-all text-foreground">{actionTypeLabel}</dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-muted-foreground">Status</dt>
                            <dd className="text-foreground">
                              {STATUS_LABEL[status ?? ""] ?? status}
                            </dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-muted-foreground">Timestamp</dt>
                            <dd className="text-foreground">{formatExact(event.createdAt)}</dd>
                          </div>
                          <div className="min-w-0 sm:col-span-2">
                            <dt className="text-muted-foreground">Action ID</dt>
                            <dd className="font-mono break-all text-foreground">{event.id}</dd>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="min-w-0">
                            <dt className="text-muted-foreground">Event</dt>
                            <dd className="font-mono break-all text-foreground">{event.type}</dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-muted-foreground">Entity</dt>
                            <dd className="font-mono break-all text-foreground">
                              {event.entityId ?? "—"}
                            </dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-muted-foreground">Timestamp</dt>
                            <dd className="text-foreground">{formatExact(event.createdAt)}</dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-muted-foreground">Event ID</dt>
                            <dd className="font-mono break-all text-foreground">{event.id}</dd>
                          </div>
                        </>
                      )}
                    </dl>
                    <pre className="mt-3 max-h-72 overflow-auto rounded-xl bg-surface-subtle p-3 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-foreground">
                      {formatRawPayload(event.payload)}
                    </pre>
                    {resultRaw ? (
                      <div className="mt-3">
                        <div className="text-xs font-medium text-muted-foreground">Result</div>
                        <pre className="mt-1 max-h-72 overflow-auto rounded-xl bg-surface-subtle p-3 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-foreground">
                          {resultRaw}
                        </pre>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}

          {query.hasNextPage ? (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="ghost"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
                className="min-h-11 w-full cursor-pointer gap-2 px-4 text-xs font-medium text-muted-foreground hover:bg-primary/[0.05] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-9"
              >
                {query.isFetchingNextPage ? (
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : null}
                {query.isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
