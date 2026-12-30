"use client";

import { useQuery } from "@tanstack/react-query";

import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { listIntegrations, listToolPolicies } from "@/features/integrations/actions/server-fn";
import { RecentActionsSection } from "@/features/integrations/components/recent-actions-section";
import { ToolPoliciesSection } from "@/features/integrations/components/tool-policies-section";

export function IntegrationsSettingsSection() {
  const policiesQuery = useQuery({
    queryKey: ["integrations", "toolPolicies"],
    queryFn: () => listToolPolicies(),
    staleTime: 30_000,
  });
  const overviewQuery = useQuery({
    queryKey: ["integrations", "overview"],
    queryFn: () => listIntegrations(),
    staleTime: 30_000,
  });

  const isError = policiesQuery.isError || overviewQuery.isError;

  if ((policiesQuery.isPending || overviewQuery.isPending) && !isError) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        Loading integrations…
      </div>
    );
  }

  if (isError || !policiesQuery.data || !overviewQuery.data) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span>Could not load integrations.</span>
        <Button
          type="button"
          variant="secondary"
          onClick={() => void Promise.all([policiesQuery.refetch(), overviewQuery.refetch()])}
          className="min-h-11 bg-muted px-4 text-sm text-foreground hover:bg-primary/[0.05] sm:min-h-10"
        >
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <ToolPoliciesSection
        tools={policiesQuery.data.tools}
        isOwner={overviewQuery.data.isOwner && policiesQuery.data.isOwner}
        embedded
      />
      <RecentActionsSection
        actions={overviewQuery.data.recentActions}
        pendingApprovals={overviewQuery.data.pendingApprovals}
        embedded
      />
    </div>
  );
}
