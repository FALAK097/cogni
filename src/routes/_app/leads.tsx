import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { Download, Loader2, Search, Upload, Users } from "@/components/icons";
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
import { ImportLeadsDialog } from "@/features/leads/components/import-leads-dialog";
import { LeadStatusPill, LeadUrgencyPill } from "@/features/leads/components/lead-badges";
import { LeadDetailSheet } from "@/features/leads/components/lead-detail-sheet";
import {
  LEAD_STATUSES,
  LEAD_URGENCIES,
  formatLeadSource,
  formatLeadStatus,
  formatLeadUrgency,
  formatRelativeTime,
} from "@/features/leads/constants";
import { exportLeads, listLeads } from "@/features/leads/server-fn";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/leads")({
  loader: async () => listLeads({ data: {} }),
  component: LeadsPage,
});

const urgencyFilterOptions = [
  { value: "ALL", label: "All urgency" },
  ...LEAD_URGENCIES.map((urgency) => ({
    value: urgency,
    label: formatLeadUrgency(urgency),
  })),
];

const FILTER_TAB_CLASS =
  "min-h-11 shrink-0 rounded-lg px-3 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 sm:min-h-8 sm:text-xs";

function LeadsPage() {
  const initialData = Route.useLoaderData();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [urgencyFilter, setUrgencyFilter] = useState("ALL");
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const filters = {
    search: debouncedSearch || undefined,
    status: statusFilter === "ALL" ? undefined : statusFilter,
    urgency:
      urgencyFilter === "ALL"
        ? undefined
        : (LEAD_URGENCIES as readonly string[]).includes(urgencyFilter)
          ? (urgencyFilter as (typeof LEAD_URGENCIES)[number])
          : undefined,
  };

  const isDefaultQuery = !filters.search && !filters.status && !filters.urgency;

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["leads", "list", filters.search ?? "", filters.status ?? "", filters.urgency ?? ""],
    queryFn: () => listLeads({ data: filters }),
    initialData: isDefaultQuery ? initialData : undefined,
    placeholderData: (previous) => previous,
  });

  const leads = data?.rows ?? [];
  const counts = data?.counts ?? {};
  const statuses = data?.statuses ?? [...LEAD_STATUSES];
  const total = data?.total ?? 0;
  const hasActiveSearch =
    searchInput.trim().length > 0 || statusFilter !== "ALL" || urgencyFilter !== "ALL";

  function clearFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("ALL");
    setUrgencyFilter("ALL");
  }

  async function handleExport() {
    setExporting(true);
    try {
      const csv = await exportLeads({ data: filters });
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Leads exported.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not export leads.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Contacts
          </h1>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {total} {total === 1 ? "contact" : "contacts"}
          </span>
          {isFetching && (
            <>
              <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-hidden="true" />
              <span className="sr-only">Refreshing contacts</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            to="/inbox"
            className="inline-flex min-h-11 items-center rounded-full px-3 text-xs font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
          >
            Inbox
          </Link>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setImportOpen(true)}
            className="min-h-11 gap-1.5 px-3.5 text-sm focus-visible:ring-ring sm:min-h-9 sm:text-xs"
          >
            <Upload className="size-4" aria-hidden="true" />
            Import
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={exporting}
            aria-busy={exporting}
            onClick={() => void handleExport()}
            className="min-h-11 gap-1.5 px-3.5 text-sm focus-visible:ring-ring sm:min-h-9 sm:text-xs"
          >
            {exporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Export
          </Button>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search contacts"
            aria-label="Search contacts"
            enterKeyHint="search"
            className="h-11 min-h-11 w-full rounded-xl bg-muted pr-3 pl-9 text-base shadow-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:min-h-10 sm:text-sm"
          />
        </div>
        <Select
          value={urgencyFilter}
          items={urgencyFilterOptions}
          onValueChange={(next) => {
            if (typeof next === "string") setUrgencyFilter(next);
          }}
        >
          <SelectTrigger
            aria-label="Filter by urgency"
            className="h-11 w-full min-w-0 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:h-10 sm:w-40 sm:text-sm"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl bg-muted ">
            {urgencyFilterOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <fieldset
        aria-label="Filter by status"
        className="m-0 -mx-1 mt-3 flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-xl border-0 bg-muted p-0.5 sm:inline-flex"
      >
        <Button
          type="button"
          variant="ghost"
          onClick={() => setStatusFilter("ALL")}
          aria-pressed={statusFilter === "ALL"}
          className={cn(
            FILTER_TAB_CLASS,
            statusFilter === "ALL"
              ? "bg-primary font-semibold text-primary-foreground hover:bg-primary-hover"
              : "text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          All ({total})
        </Button>
        {statuses.map((status) => (
          <Button
            key={status}
            type="button"
            variant="ghost"
            onClick={() => setStatusFilter(status)}
            aria-pressed={statusFilter === status}
            className={cn(
              FILTER_TAB_CLASS,
              statusFilter === status
                ? "bg-primary font-semibold text-primary-foreground hover:bg-primary-hover"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {formatLeadStatus(status)} ({counts[status] ?? 0})
          </Button>
        ))}
      </fieldset>

      {isError && leads.length === 0 ? (
        <EmptyState
          mode="pane"
          isError
          icon={Users}
          title="Could not load contacts."
          titleAs="h2"
          className="mt-4 rounded-xl bg-muted"
        >
          <Button
            type="button"
            variant="secondary"
            onClick={() => void refetch()}
            className="min-h-11 px-4 text-sm focus-visible:ring-ring sm:min-h-9"
          >
            Retry
          </Button>
        </EmptyState>
      ) : leads.length === 0 ? (
        <EmptyState
          mode="pane"
          icon={Users}
          title={hasActiveSearch ? "No matching contacts." : "No contacts yet."}
          titleAs="h2"
          className="mt-4 rounded-xl bg-muted"
        >
          {hasActiveSearch ? (
            <Button
              type="button"
              variant="secondary"
              onClick={clearFilters}
              className="min-h-11 px-4 text-sm focus-visible:ring-ring sm:min-h-9"
            >
              Clear filters
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => setImportOpen(true)}
              className="min-h-11 gap-2 px-4 text-sm focus-visible:ring-ring sm:min-h-9"
            >
              <Upload className="size-4" />
              Import leads
            </Button>
          )}
        </EmptyState>
      ) : (
        <>
          <div className="mt-4 hidden md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Contacts</caption>
              <thead>
                <tr className="text-xs font-medium text-muted-foreground">
                  <th scope="col" className="px-3 py-2 font-medium">
                    Contact
                  </th>
                  <th scope="col" className="w-32 px-3 py-2 font-medium">
                    Phone
                  </th>
                  <th scope="col" className="w-40 px-3 py-2 font-medium">
                    Service
                  </th>
                  <th scope="col" className="w-28 px-3 py-2 font-medium">
                    Status
                  </th>
                  <th scope="col" className="w-20 px-3 py-2 font-medium">
                    Source
                  </th>
                  <th scope="col" className="w-28 px-3 py-2 text-right font-medium">
                    Activity
                  </th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => setSelectedLeadId(lead.id)}
                    className="cursor-pointer transition-[background-color] duration-150 ease-out hover:bg-muted focus-within:bg-muted [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"
                  >
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedLeadId(lead.id);
                        }}
                        className="flex min-h-10 min-w-0 items-center gap-3 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        <ClientAvatar
                          seed={lead.email || lead.id}
                          imageUrl={lead.avatarUrl}
                          alt={lead.name}
                          size={32}
                          variant="profiles"
                          shape="circle"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-foreground">
                            {lead.name}
                          </span>
                          {lead.email && (
                            <span className="block truncate text-xs text-muted-foreground">
                              {lead.email}
                            </span>
                          )}
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {lead.phone || "—"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="max-w-full truncate text-foreground">
                          {lead.serviceType || "—"}
                        </span>
                        <LeadUrgencyPill urgency={lead.urgency} />
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <LeadStatusPill status={lead.leadStatus} />
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="text-xs text-muted-foreground">
                        {formatLeadSource(lead.source)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatRelativeTime(lead.updatedAt)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 space-y-0.5 md:hidden">
            {leads.map((lead) => (
              <button
                key={lead.id}
                type="button"
                onClick={() => setSelectedLeadId(lead.id)}
                className="flex min-h-11 w-full flex-col gap-1.5 rounded-xl px-2.5 py-2.5 text-left transition-[background-color,transform] duration-150 ease-out hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.99]"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-3">
                    <ClientAvatar
                      seed={lead.email || lead.id}
                      imageUrl={lead.avatarUrl}
                      alt={lead.name}
                      size={34}
                      variant="profiles"
                      shape="circle"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {lead.name}
                      </span>
                      {lead.email && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {lead.email}
                        </span>
                      )}
                    </span>
                  </span>
                  <LeadStatusPill status={lead.leadStatus} className="shrink-0" />
                </span>
                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                  {lead.phone && <span className="tabular-nums">{lead.phone}</span>}
                  {lead.serviceType && <span className="text-foreground">{lead.serviceType}</span>}
                  <LeadUrgencyPill urgency={lead.urgency} />
                  <span className="ml-auto tabular-nums">{formatRelativeTime(lead.updatedAt)}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      <LeadDetailSheet contactId={selectedLeadId} onClose={() => setSelectedLeadId(null)} />
      <ImportLeadsDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  );
}
