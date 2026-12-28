"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Search } from "@/components/icons";
import { Input } from "@/components/ui/input";
import {
  listIntegrations,
  listToolPolicies,
  listWebhooks,
  type IntegrationPackRow,
} from "@/features/integrations/actions/server-fn";
import {
  IntegrationGrid,
  integrationGroup,
} from "@/features/integrations/components/integration-grid";
import { IntegrationDrawer } from "@/features/integrations/components/integration-drawer";
import { RecentActionsSection } from "@/features/integrations/components/recent-actions-section";
import { ToolPoliciesSection } from "@/features/integrations/components/tool-policies-section";
import { WebhooksSection } from "@/features/integrations/components/webhooks-section";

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
  "Forms & data",
  "CRM & sales",
  "Field service",
  "Other",
];

export function IntegrationsPage({
  initialOverview,
  initialWebhooks,
  initialToolPolicies,
}: {
  initialOverview: Awaited<ReturnType<typeof listIntegrations>>;
  initialWebhooks: Awaited<ReturnType<typeof listWebhooks>>;
  initialToolPolicies: Awaited<ReturnType<typeof listToolPolicies>>;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedPack, setSelectedPack] = useState<IntegrationPackRow | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: overview } = useQuery({
    queryKey: ["integrations", "overview"],
    queryFn: () => listIntegrations(),
    initialData: initialOverview,
    staleTime: 30_000,
  });

  const { data: webhooksData } = useQuery({
    queryKey: ["integrations", "webhooks"],
    queryFn: () => listWebhooks(),
    initialData: initialWebhooks,
    staleTime: 30_000,
  });

  const { data: policiesData } = useQuery({
    queryKey: ["integrations", "toolPolicies"],
    queryFn: () => listToolPolicies(),
    initialData: initialToolPolicies,
    staleTime: 30_000,
  });

  useEffect(() => {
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
  }, [queryClient]);

  const connectedCount = overview.packs.filter((pack) => pack.status === "CONNECTED").length;
  const normalizedSearch = search.trim().toLowerCase();
  const filteredPacks = useMemo(
    () =>
      overview.packs.filter((pack) => {
        if (!normalizedSearch) return true;
        return `${pack.name} ${pack.slug} ${integrationGroup(pack.slug)}`
          .toLowerCase()
          .includes(normalizedSearch);
      }),
    [normalizedSearch, overview.packs],
  );
  const grouped = GROUP_ORDER.map((group) => ({
    group,
    packs: filteredPacks.filter((pack) => integrationGroup(pack.slug) === group),
  })).filter((entry) => entry.packs.length > 0);

  function openPack(pack: IntegrationPackRow) {
    setSelectedPack(pack);
    setDrawerOpen(true);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-foreground">
            Integrations
          </h1>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {connectedCount} connected
          </span>
        </div>
      </div>

      <div className="relative mt-5 max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search integrations"
          aria-label="Search integrations"
          className="h-11 min-h-11 rounded-xl bg-surface-subtle pr-3 pl-10 text-base sm:text-sm"
        />
      </div>

      {!overview.configured && (
        <p className="mt-4 text-sm font-medium text-muted-foreground">Composio not configured.</p>
      )}

      <div className="mt-6 space-y-8">
        {grouped.length === 0 ? (
          <p className="py-10 text-sm text-muted-foreground">No integrations found.</p>
        ) : (
          grouped.map((entry) => (
            <section key={entry.group} aria-labelledby={`integrations-${entry.group}`}>
              <h2
                id={`integrations-${entry.group}`}
                className="mb-3 text-xs font-semibold text-muted-foreground"
              >
                {entry.group}
              </h2>
              <IntegrationGrid
                packs={entry.packs}
                configured={overview.configured}
                isOwner={overview.isOwner}
                onSelect={openPack}
              />
            </section>
          ))
        )}
      </div>

      <div className="mt-12 space-y-10">
        <WebhooksSection
          webhooks={webhooksData.webhooks}
          isOwner={overview.isOwner && webhooksData.isOwner}
        />
        <ToolPoliciesSection
          tools={policiesData.tools}
          isOwner={overview.isOwner && policiesData.isOwner}
        />
        <RecentActionsSection
          actions={overview.recentActions}
          pendingApprovals={overview.pendingApprovals}
        />
      </div>

      <IntegrationDrawer
        pack={selectedPack}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        configured={overview.configured}
        isOwner={overview.isOwner}
        tools={policiesData.tools}
      />
    </div>
  );
}
