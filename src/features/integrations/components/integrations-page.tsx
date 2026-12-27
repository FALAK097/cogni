"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { AlertCircle } from "@/components/icons";
import {
  listIntegrations,
  listToolPolicies,
  listWebhooks,
} from "@/features/integrations/actions/server-fn";
import { PackSection } from "@/features/integrations/components/pack-section";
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
    if (result === "connected") {
      void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    }

    params.delete("result");
    params.delete("slug");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [queryClient]);

  const universalPacks = overview.packs.filter((pack) => pack.category === "universal");
  const fieldServicePacks = overview.packs.filter((pack) => pack.category === "field-service");
  const connectedCount = overview.packs.filter((pack) => pack.status === "CONNECTED").length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Integrations
          </h1>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {connectedCount} connected
          </span>
        </div>
      </div>

      {!overview.configured && (
        <output className="mt-5 flex items-center gap-2.5 rounded-2xl bg-surface-subtle px-4 py-3 text-sm font-medium text-foreground">
          <AlertCircle className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          Composio not configured
        </output>
      )}

      <PackSection
        title="Universal stack"
        packs={universalPacks}
        configured={overview.configured}
        isOwner={overview.isOwner}
      />

      <PackSection
        title="Field service"
        packs={fieldServicePacks}
        configured={overview.configured}
        isOwner={overview.isOwner}
      />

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
  );
}
