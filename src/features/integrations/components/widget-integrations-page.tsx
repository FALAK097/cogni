"use client";

import { useMemo, useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IntegrationCategorySection } from "@/features/integrations/components/integration-category-section";
import { ComposioCatalogPanel } from "@/features/integrations/components/composio-catalog-panel";
import { IntegrationsPageSkeleton } from "@/features/integrations/components/integrations-page-skeleton";
import { PendingActionsCard } from "@/features/integrations/components/pending-actions-card";
import { INTEGRATION_CATEGORIES } from "@/features/integrations/categories";
import { getAllIntegrations, getIntegrationsByCategory } from "@/features/integrations/registry";
import { useAuthMe, useConnectIntegration, useIntegrations } from "@/hooks/query";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";

export function WidgetIntegrationsPage({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [activeView, setActiveView] = useState<"featured" | "catalog">("featured");
  const authMeQuery = useAuthMe();
  const activeWorkspaceId = authMeQuery.data?.session?.activeWorkspaceId;
  const integrationsQuery = useIntegrations();
  const connectMutation = useConnectIntegration();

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
    const connected = connectedSlugs.has(slug) || (!canManage && existingSlugs.has(slug));
    if (connected) {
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

  return (
    <div className="space-y-8">
      <Tabs
        value={activeView}
        onValueChange={(value) => {
          if (value === "featured" || value === "catalog") setActiveView(value);
        }}
        className="space-y-6"
      >
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <h2 className="text-base font-semibold tracking-tight text-foreground">Integrations</h2>
            <TabsList aria-label="Integration catalog views">
              <TabsTrigger value="featured">Featured</TabsTrigger>
              <TabsTrigger value="catalog">Composio catalog</TabsTrigger>
            </TabsList>
          </div>
          {activeView === "featured" ? (
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search integrations"
              aria-label="Search featured integrations"
              className="h-9 sm:w-64"
            />
          ) : null}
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

        <TabsContent value="featured" className="space-y-8">
          {filteredCategories.map(({ category, items }) => (
            <IntegrationCategorySection
              key={category.id}
              category={category}
              integrations={items}
              canManage={canManage}
              isConnected={(slug) => connectedSlugs.has(slug)}
              hasRecord={(slug) => existingSlugs.has(slug)}
              onSelect={handleSelect}
              initialVisible={needle ? items.length : 6}
            />
          ))}

          {getAllIntegrations().length === 0 ? (
            <EmptyState mode="pane" title="No integrations available" titleAs="p" />
          ) : filteredCategories.length === 0 ? (
            <EmptyState mode="inline" title="No integrations match your search" />
          ) : null}
        </TabsContent>

        <TabsContent value="catalog">
          <ComposioCatalogPanel
            canManage={canManage}
            connectedSlugs={connectedSlugs}
            existingSlugs={existingSlugs}
            onSelectCurated={(slug) => void handleSelect(slug)}
            enabled={activeView === "catalog"}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
