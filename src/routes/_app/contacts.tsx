import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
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
import { exportLeads, listLeads, type LeadRow } from "@/features/leads/server-fn";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/contacts")({
  loader: async () => listLeads({ data: {} }),
  component: ContactsPage,
});

const urgencyFilterOptions = [
  { value: "ALL", label: "All urgency" },
  ...LEAD_URGENCIES.map((urgency) => ({
    value: urgency,
    label: formatLeadUrgency(urgency),
  })),
];

const FILTER_TAB_CLASS =
  "min-h-11 shrink-0 rounded-full px-2.5 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 sm:min-h-7 sm:text-xs";

const ACTIVE_FILTER_TAB_CLASS =
  "bg-primary font-semibold text-primary-foreground hover:bg-primary-hover hover:text-primary-foreground";

const INACTIVE_FILTER_TAB_CLASS =
  "text-muted-foreground hover:bg-primary/[0.04] hover:text-foreground";

const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, LeadRow>();
const EMPTY_LEADS: LeadRow[] = [];

const COLUMN_HEAD_CLASS: Record<string, string> = {
  contact: "px-3 py-2 font-medium",
  phone: "w-[136px] px-3 py-2 font-medium",
  serviceType: "w-[196px] px-3 py-2 font-medium",
  leadStatus: "w-[112px] px-3 py-2 font-medium",
  source: "w-[100px] px-3 py-2 font-medium",
  updatedAt: "w-[108px] px-3 py-2 text-right font-medium",
};

const COLUMN_CELL_CLASS: Record<string, string> = {
  contact: "max-w-[280px] px-3 py-2",
  phone: "px-3 py-2",
  serviceType: "max-w-[196px] px-3 py-2",
  leadStatus: "px-3 py-2",
  source: "px-3 py-2",
  updatedAt: "px-3 py-2 text-right",
};

const TABLE_CELL_CLASS =
  "transition-[background-color] duration-150 ease-out group-hover:bg-primary/[0.04] group-focus-within:bg-primary/[0.04] first:rounded-l-lg last:rounded-r-lg";

function ContactsPage() {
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

  const leads = data?.rows ?? EMPTY_LEADS;
  const counts = data?.counts ?? {};
  const statuses = data?.statuses ?? [...LEAD_STATUSES];
  const total = data?.total ?? 0;
  const hasActiveSearch =
    searchInput.trim().length > 0 || statusFilter !== "ALL" || urgencyFilter !== "ALL";

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.display({
          id: "contact",
          header: "Contact",
          cell: ({ row }) => {
            const lead = row.original;
            function handleOpen(event: MouseEvent<HTMLButtonElement>) {
              event.stopPropagation();
              setSelectedLeadId(lead.id);
            }
            return (
              <button
                type="button"
                onClick={handleOpen}
                className="flex min-h-10 max-w-full min-w-0 items-center gap-2.5 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <ClientAvatar
                  seed={lead.email || lead.id}
                  imageUrl={lead.avatarUrl}
                  alt={lead.name}
                  size={30}
                  variant="profiles"
                  shape="circle"
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {lead.name}
                  </span>
                  {lead.email && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {lead.email}
                    </span>
                  )}
                </span>
              </button>
            );
          },
        }),
        columnHelper.accessor("phone", {
          header: "Phone",
          cell: ({ row }) => (
            <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              {row.original.phone || "—"}
            </span>
          ),
        }),
        columnHelper.accessor("serviceType", {
          header: "Service",
          cell: ({ row }) => (
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="min-w-0 truncate text-foreground">
                {row.original.serviceType || "—"}
              </span>
              <LeadUrgencyPill urgency={row.original.urgency} className="shrink-0" />
            </div>
          ),
        }),
        columnHelper.accessor("leadStatus", {
          header: "Status",
          cell: ({ row }) => <LeadStatusPill status={row.original.leadStatus} />,
        }),
        columnHelper.accessor("source", {
          header: "Source",
          cell: ({ row }) => (
            <span className="text-xs text-muted-foreground">
              {formatLeadSource(row.original.source)}
            </span>
          ),
        }),
        columnHelper.accessor("updatedAt", {
          header: "Activity",
          cell: ({ row }) => (
            <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              {formatRelativeTime(row.original.updatedAt)}
            </span>
          ),
        }),
      ]),
    [setSelectedLeadId],
  );

  const table = useTable({ features, columns, data: leads });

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
      link.download = `contacts-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Contacts exported.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not export contacts.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Contacts
          </h1>
          {isFetching && (
            <>
              <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-hidden="true" />
              <span className="sr-only">Refreshing contacts</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setImportOpen(true)}
            className="min-h-11 gap-1.5 px-3 text-sm focus-visible:ring-ring sm:min-h-9 sm:px-3.5 sm:text-xs"
          >
            <Upload className="size-4" aria-hidden="true" />
            Import contacts
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={exporting}
            aria-busy={exporting}
            onClick={() => void handleExport()}
            className="min-h-11 gap-1.5 px-3 text-sm focus-visible:ring-ring sm:min-h-9 sm:px-3.5 sm:text-xs"
          >
            {exporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Export contacts
          </Button>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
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
          <SelectContent className="rounded-xl">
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
        className="m-0 mt-2 flex min-w-0 items-center gap-0.5 overflow-x-auto border-0 p-0 sm:inline-flex"
      >
        <Button
          type="button"
          variant="ghost"
          onClick={() => setStatusFilter("ALL")}
          aria-pressed={statusFilter === "ALL"}
          className={cn(
            FILTER_TAB_CLASS,
            statusFilter === "ALL" ? ACTIVE_FILTER_TAB_CLASS : INACTIVE_FILTER_TAB_CLASS,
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
              statusFilter === status ? ACTIVE_FILTER_TAB_CLASS : INACTIVE_FILTER_TAB_CLASS,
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
          className="mt-3"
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
          className="mt-3"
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
              Import contacts
            </Button>
          )}
        </EmptyState>
      ) : (
        <div className="mt-3 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[740px] text-left text-sm">
            <caption className="sr-only">Contacts</caption>
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="text-xs font-medium text-muted-foreground">
                  {headerGroup.headers.map((header) => (
                    <th key={header.id} scope="col" className={COLUMN_HEAD_CLASS[header.column.id]}>
                      {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => setSelectedLeadId(row.original.id)}
                  className="group cursor-pointer"
                >
                  {row.getAllCells().map((cell) => (
                    // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- cell content is rendered by the table adapter
                    <td
                      key={cell.id}
                      className={cn(COLUMN_CELL_CLASS[cell.column.id], TABLE_CELL_CLASS)}
                    >
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <LeadDetailSheet contactId={selectedLeadId} onClose={() => setSelectedLeadId(null)} />
      <ImportLeadsDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  );
}
