"use client";

import { useState } from "react";

import { IntegrationCard } from "@/features/integrations/components/integration-card";
import type { CategoryDefinition, IntegrationManifest } from "@/features/integrations/types";

type IntegrationCategorySectionProps = {
  category: CategoryDefinition;
  integrations: IntegrationManifest[];
  isConnected: (slug: string) => boolean;
  hasRecord: (slug: string) => boolean;
  getStatus: (slug: string) => string | null;
  canManage: boolean;
  onSelect: (slug: string) => void;
  initialVisible?: number;
};

export function IntegrationCategorySection({
  category,
  integrations,
  isConnected,
  hasRecord,
  getStatus,
  canManage,
  onSelect,
  initialVisible = 4,
}: IntegrationCategorySectionProps) {
  const [showAll, setShowAll] = useState(false);
  const hasMore = integrations.length > initialVisible;
  const visible = showAll ? integrations : integrations.slice(0, initialVisible);

  if (integrations.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-sm font-semibold tracking-tight text-foreground">{category.label}</h3>

        {hasMore ? (
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="shrink-0 cursor-pointer text-xs font-medium text-primary hover:underline underline-offset-4 tabular-nums"
          >
            {showAll ? "Show less" : `View all (${integrations.length})`}
          </button>
        ) : null}
      </div>

      <div className="divide-y divide-border">
        {visible.map((integration) => (
          <IntegrationCard
            key={integration.slug}
            integration={integration}
            isConnected={isConnected(integration.slug)}
            hasRecord={hasRecord(integration.slug)}
            status={getStatus(integration.slug)}
            canManage={canManage}
            onClick={() => onSelect(integration.slug)}
          />
        ))}
      </div>
    </section>
  );
}
