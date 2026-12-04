"use client";

import { IntegrationIcon } from "@/features/integrations/components/integration-icon";
import type { IntegrationManifest } from "@/features/integrations/types";
import { cn } from "@/lib/utils";

type IntegrationCardProps = {
  integration: IntegrationManifest;
  isConnected: boolean;
  hasRecord: boolean;
  status: string | null;
  canManage: boolean;
  onClick: () => void;
};

/** A connection is a row, not a card with a second button nested inside it. */
export function IntegrationCard({
  integration,
  isConnected,
  hasRecord,
  status,
  canManage,
  onClick,
}: IntegrationCardProps) {
  const canOpen = hasRecord || canManage;
  const unavailable = Boolean(integration.isComingSoon) || !canOpen;
  const action = integration.isComingSoon
    ? "Soon"
    : !canOpen
      ? "Owner only"
      : !canManage
        ? "View"
        : isConnected
          ? "Manage"
          : hasRecord
            ? "Review"
            : "Connect";

  return (
    <button
      type="button"
      disabled={unavailable}
      onClick={onClick}
      aria-label={`${action} ${integration.name}`}
      className={cn(
        "grid w-full grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1.5 py-3.5 text-left transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[220px_minmax(0,1fr)_96px]",
        unavailable ? "opacity-60" : "cursor-pointer hover:bg-muted/40",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <IntegrationIcon src={integration.icon} alt="" iconDark={integration.iconDark} size="sm" />
        <div className="min-w-0">
          <h4 className="truncate text-sm font-medium text-foreground">{integration.name}</h4>
          {status === "CONNECTED" ? (
            <p className="mt-0.5 text-xs text-success">Connected</p>
          ) : status === "CONNECTING" ? (
            <p className="mt-0.5 text-xs text-muted-foreground">Connecting</p>
          ) : status === "DISCONNECTING" ? (
            <p className="mt-0.5 text-xs text-muted-foreground">Disconnecting</p>
          ) : status === "ERROR" ? (
            <p className="mt-0.5 text-xs text-destructive">Needs attention</p>
          ) : null}
        </div>
      </div>
      <p className="order-3 col-span-2 text-sm text-muted-foreground sm:order-none sm:col-span-1">
        {integration.description}
      </p>
      <span className="text-right text-sm font-medium text-foreground">{action}</span>
    </button>
  );
}
