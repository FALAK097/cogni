"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Loader2, Search, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  listIntegrations,
  listToolPolicies,
  type IntegrationPackRow,
} from "@/features/integrations/actions/server-fn";
import {
  IntegrationGrid,
  integrationDescription,
  integrationGroup,
  integrationProvider,
} from "@/features/integrations/components/integration-grid";
import { IntegrationDrawer } from "@/features/integrations/components/integration-drawer";
import { cn } from "@/lib/utils";

const CALLBACK_RESULTS: Record<string, { kind: "success" | "error"; message: string }> = {
  connected: { kind: "success", message: "Integration connected." },
  failed: { kind: "error", message: "Connection verification failed." },
  expired: { kind: "error", message: "Connection link expired. Try again." },
  missing: { kind: "error", message: "Connection was not found." },
  unsupported: { kind: "error", message: "Unsupported integration." },
  "owner-required": { kind: "error", message: "Only workspace owners can manage integrations." },
};

const GROUP_ORDER = [
  "Communication",
  "Scheduling",
  "CRM & sales",
  "Forms & data",
  "Issues & projects",
  "Other",
];

export function IntegrationsPage({
  initialOverview,
  embedded = false,
  showHeading = true,
  handleCallbackResults = true,
}: {
  initialOverview?: Awaited<ReturnType<typeof listIntegrations>>;
  embedded?: boolean;
  showHeading?: boolean;
  handleCallbackResults?: boolean;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const overviewQuery = useQuery({
    queryKey: ["integrations", "overview"],
    queryFn: () => listIntegrations(),
    initialData: initialOverview,
    staleTime: 30_000,
  });

  const policiesQuery = useQuery({
    queryKey: ["integrations", "toolPolicies"],
    queryFn: () => listToolPolicies(),
    staleTime: 30_000,
    retry: false,
  });

  const overview = overviewQuery.data;
  const tools = useMemo(() => policiesQuery.data?.tools ?? [], [policiesQuery.data]);

  useEffect(() => {
    if (!handleCallbackResults) return;
    const params = new URLSearchParams(window.location.search);
    const result = params.get("result");
    if (!result) return;
    const feedback = CALLBACK_RESULTS[result];
    if (feedback) {
      if (feedback.kind === "success") toast.success(feedback.message);
      else toast.error(feedback.message);
    }
    if (result === "connected") void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    params.delete("result");
    params.delete("slug");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [handleCallbackResults, queryClient]);

  const normalizedSearch = search.trim().toLowerCase();
  const packs = useMemo(() => overview?.packs ?? [], [overview]);
  const filteredPacks = useMemo(
    () =>
      packs.filter((pack) => {
        if (!normalizedSearch) return true;
        const provider = integrationProvider(pack.slug);
        const actionLabels =
          provider && tools.length > 0
            ? tools
                .filter((tool) => tool.provider === provider)
                .map((tool) => `${tool.label} ${tool.description}`)
                .join(" ")
            : "";
        return `${pack.name} ${pack.slug} ${integrationGroup(pack.slug)} ${integrationDescription(
          pack.slug,
          pack.name,
        )} ${actionLabels}`
          .toLowerCase()
          .includes(normalizedSearch);
      }),
    [normalizedSearch, packs, tools],
  );
  const grouped = GROUP_ORDER.map((group) => ({
    group,
    packs: filteredPacks.filter((pack) => integrationGroup(pack.slug) === group),
  })).filter((entry) => entry.packs.length > 0);
  const selectedPack = selectedSlug
    ? (packs.find((pack) => pack.slug === selectedSlug) ?? null)
    : null;

  function openPack(pack: IntegrationPackRow) {
    setSelectedSlug(pack.slug);
    setDrawerOpen(true);
  }

  return (
    <div className={cn(embedded ? "w-full min-w-0" : "w-full px-4 py-6 sm:px-6 lg:px-8")}>
      {showHeading ? (
        <h1 className="font-display text-page-title text-foreground">Integrations</h1>
      ) : null}

      <div
        className={cn(
          "flex min-h-11 max-w-md items-center rounded-xl bg-muted transition-[box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-ring sm:min-h-10",
          showHeading ? "mt-6" : "mt-3",
        )}
      >
        <label
          htmlFor="integrations-search-input"
          className="flex min-h-11 min-w-0 flex-1 cursor-text items-center gap-2 pr-2 pl-3 sm:min-h-10"
        >
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Input
            id="integrations-search-input"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search integrations"
            aria-label="Search integrations"
            className="h-auto min-h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0 [&::-webkit-search-cancel-button]:hidden sm:min-h-10 sm:text-sm"
          />
        </label>
        {search ? (
          <div className="pr-1">
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch("")}
                    className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-hover-subtle hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none motion-reduce:active:scale-100 sm:size-8"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                }
              />
              <TooltipContent side="bottom">Clear search</TooltipContent>
            </Tooltip>
          </div>
        ) : null}
      </div>

      {!overview ? (
        overviewQuery.isError ? (
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span>Could not load integrations.</span>
            <Button
              type="button"
              variant="secondary"
              onClick={() => void overviewQuery.refetch()}
              className="min-h-11 bg-muted px-4 text-sm text-foreground hover:bg-accent sm:min-h-10"
            >
              Try again
            </Button>
          </div>
        ) : (
          <output className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2
              className="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            Loading integrations…
          </output>
        )
      ) : (
        <div className="mt-6 space-y-8">
          {grouped.length === 0 ? (
            <output className="block py-12 text-sm text-muted-foreground">
              {overview.packs.length === 0
                ? "No integrations available."
                : "No integrations found."}
            </output>
          ) : (
            grouped.map((entry) => {
              const headingId = `integrations-${entry.group.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
              return (
                <section key={entry.group} aria-labelledby={headingId}>
                  <h2 id={headingId} className="mb-3 text-xs font-semibold text-muted-foreground">
                    {entry.group}
                  </h2>
                  <IntegrationGrid
                    packs={entry.packs}
                    configured={overview.configured}
                    isOwner={overview.isOwner}
                    tools={tools}
                    onSelect={openPack}
                  />
                </section>
              );
            })
          )}
        </div>
      )}

      <IntegrationDrawer
        pack={selectedPack}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        configured={overview?.configured ?? false}
        isOwner={overview?.isOwner ?? false}
        tools={tools}
      />
    </div>
  );
}
