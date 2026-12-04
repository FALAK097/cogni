"use client";

import { useMemo, useState } from "react";

import { IntegrationCategorySection } from "@/features/integrations/components/integration-category-section";
import { ComposioCatalogPanel } from "@/features/integrations/components/composio-catalog-panel";
import { IntegrationsPageSkeleton } from "@/features/integrations/components/integrations-page-skeleton";
import { PendingActionsCard } from "@/features/integrations/components/pending-actions-card";
import { INTEGRATION_CATEGORIES } from "@/features/integrations/categories";
import { getIntegrationsByCategory } from "@/features/integrations/registry";
import { useAuthMe, useConnectIntegration, useIntegrations } from "@/hooks/query";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";

export function WidgetIntegrationsPage({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const authMeQuery = useAuthMe();
  const activeWorkspaceId = authMeQuery.data?.session?.activeWorkspaceId;
  const integrationsQuery = useIntegrations();
  const connectMutation = useConnectIntegration();
  const statusBySlug = useMemo(
    () =>
      new Map(
        (integrationsQuery.data?.workspaceIntegrations ?? []).map((entry) => [
          entry.slug ?? entry.integrationSlug,
          entry.status,
        ]),
      ),
    [integrationsQuery.data?.workspaceIntegrations],
  );

  const connectedSlugs = useMemo(() => {
    const entries = integrationsQuery.data?.workspaceIntegrations ?? [];
    return new Set(
      entries
        .filter((entry) => entry.status === "CONNECTED")
        .map((entry) => entry.slug ?? entry.integrationSlug)
        .filter(Boolean) as string[],
    );
  }, [integrationsQuery.data?.workspaceIntegrations]);

  const existingSlugs = useMemo(
    () =>
      new Set(
        (integrationsQuery.data?.workspaceIntegrations ?? [])
          .filter((entry) => entry.status !== "DISCONNECTED")
          .map((entry) => entry.slug ?? entry.integrationSlug)
          .filter(Boolean) as string[],
      ),
    [integrationsQuery.data?.workspaceIntegrations],
  );

  async function handleSelect(slug: string) {
    if (existingSlugs.has(slug)) {
      window.location.assign(`/settings/connections/${encodeURIComponent(slug)}`);
      return;
    }
    if (!canManage) return;
    try {
      const result = await connectMutation.mutateAsync({ slug });
      if (result.alreadyConnected) {
        window.location.assign(`/settings/connections/${encodeURIComponent(slug)}`);
      }
    } catch (error) {
      toast({
        title: "Integration error",
        description: error instanceof Error ? error.message : "Action failed.",
        variant: "destructive",
      });
    }
  }

  if (authMeQuery.isLoading || integrationsQuery.isLoading) {
    return <IntegrationsPageSkeleton />;
  }

  if (authMeQuery.isError && !authMeQuery.data) {
    return (
      <EmptyState mode="error" title="Workspace details unavailable" titleAs="p">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void authMeQuery.refetch()}
          disabled={authMeQuery.isFetching}
        >
          {authMeQuery.isFetching ? "Retrying…" : "Retry"}
        </Button>
      </EmptyState>
    );
  }

  if (!activeWorkspaceId) {
    return (
      <EmptyState mode="pane" title="No active workspace selected" titleAs="p" role="alert">
        <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </EmptyState>
    );
  }

  if (integrationsQuery.isError && !integrationsQuery.data) {
    return (
      <EmptyState mode="error" title="Integrations unavailable" titleAs="p">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void integrationsQuery.refetch()}
          disabled={integrationsQuery.isFetching}
        >
          {integrationsQuery.isFetching ? "Retrying…" : "Retry"}
        </Button>
      </EmptyState>
    );
  }

  const needle = search.trim().toLowerCase();
  const filteredCategories = INTEGRATION_CATEGORIES.map((category) => {
    const allInCategory = getIntegrationsByCategory(category.id);
    const items = needle
      ? allInCategory.filter((item) =>
          [item.name, item.description, item.slug].join(" ").toLowerCase().includes(needle),
        )
      : allInCategory;
    return { category, items };
  }).filter(({ items }) => items.length > 0);
  const workspaceApps = (integrationsQuery.data?.workspaceIntegrations ?? []).filter((entry) => {
    if (!entry.slug?.startsWith("composio:") || entry.status === "DISCONNECTED") return false;
    return !needle || `${entry.name} ${entry.slug}`.toLowerCase().includes(needle);
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-base font-semibold tracking-tight text-foreground">Integrations</h2>
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search integrations"
          aria-label="Search integrations"
          className="h-10 sm:w-72"
        />
      </div>

      {integrationsQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-destructive py-1 pl-3 text-sm text-destructive"
        >
          <p>Couldn&apos;t refresh integrations.</p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void integrationsQuery.refetch()}
            disabled={integrationsQuery.isFetching}
          >
            {integrationsQuery.isFetching ? "Retrying…" : "Retry"}
          </Button>
        </div>
      ) : null}

      <PendingActionsCard canManage={canManage} />

      {!canManage ? (
        <p className="text-sm text-muted-foreground">
          Only workspace owners can connect or manage integrations.
        </p>
      ) : null}

      {filteredCategories.length > 0 ? (
        <section className="space-y-6" aria-labelledby="featured-integrations-heading">
          <h3 id="featured-integrations-heading" className="text-sm font-semibold text-foreground">
            Cogni actions
          </h3>
          {filteredCategories.map(({ category, items }) => (
            <IntegrationCategorySection
              key={category.id}
              category={category}
              integrations={items}
              canManage={canManage}
              isConnected={(slug) => connectedSlugs.has(slug)}
              hasRecord={(slug) => existingSlugs.has(slug)}
              getStatus={(slug) => statusBySlug.get(slug) ?? null}
              onSelect={handleSelect}
              initialVisible={needle ? items.length : 6}
            />
          ))}
        </section>
      ) : null}

      {workspaceApps.length > 0 ? (
        <section className="space-y-3" aria-labelledby="workspace-apps-heading">
          <h3 id="workspace-apps-heading" className="text-sm font-semibold text-foreground">
            Other connections
          </h3>
          <div className="divide-y divide-border">
            {workspaceApps.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() =>
                  window.location.assign(
                    `/settings/connections/${encodeURIComponent(entry.slug ?? entry.integrationSlug)}`,
                  )
                }
                className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 truncate text-sm font-medium text-foreground">
                  {entry.name}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {entry.status === "CONNECTED"
                    ? "Connected"
                    : entry.status === "CONNECTING"
                      ? "Connecting"
                      : entry.status === "DISCONNECTING"
                        ? "Disconnecting"
                        : "Needs attention"}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <ComposioCatalogPanel
        canManage={canManage}
        connectedSlugs={connectedSlugs}
        existingSlugs={existingSlugs}
        statusBySlug={statusBySlug}
        search={search}
      />
    </div>
  );
}
