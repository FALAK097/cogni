"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  Briefcase,
  Building2,
  Calendar,
  Home,
  Loader2,
  Mail,
  MessageSquare,
  Plug,
  Sliders,
  Smartphone,
  Table,
  type Hugeicon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import {
  disconnectIntegration,
  startIntegrationConnect,
} from "@/features/integrations/actions/server-fn";
import { cn } from "@/lib/utils";

export type PackRow = {
  slug: string;
  name: string;
  category: "universal" | "field-service";
  providerKey: string;
  toolkit: string;
  status: string;
  displayName: string | null;
  connectedAccountId: string | null;
  connectedAt: string | null;
  lastError: string | null;
};

const PACK_ICONS: Record<string, Hugeicon> = {
  googlecalendar: Calendar,
  gmail: Mail,
  slack: MessageSquare,
  googlesheets: Table,
  hubspot: Building2,
  whatsapp: Smartphone,
  jobber: Briefcase,
  housecall_pro: Home,
  servicetitan: Sliders,
};

const STATUS_META: Record<string, { label: string; className: string }> = {
  CONNECTED: { label: "Connected", className: "bg-primary/12 text-primary" },
  CONNECTING: { label: "Connecting", className: "bg-accent text-foreground" },
  DISCONNECTING: { label: "Disconnecting", className: "bg-muted text-muted-foreground" },
  ERROR: { label: "Error", className: "bg-destructive/10 text-destructive" },
  DISCONNECTED: { label: "Not connected", className: "bg-muted text-muted-foreground" },
};

function PackIcon({ slug }: { slug: string }) {
  const Icon = PACK_ICONS[slug] ?? Plug;
  return <Icon className="size-4 shrink-0 text-muted-foreground" />;
}

export function PackSection({
  title,
  packs,
  configured,
  isOwner,
}: {
  title: string;
  packs: PackRow[];
  configured: boolean;
  isOwner: boolean;
}) {
  const queryClient = useQueryClient();
  const [confirmDisconnect, setConfirmDisconnect] = useState<PackRow | null>(null);

  const connectMutation = useMutation({
    mutationFn: (toolkit: string) => startIntegrationConnect({ data: { toolkit } }),
    onSuccess: async (result) => {
      if (result.redirectUrl) {
        window.location.assign(result.redirectUrl);
        return;
      }
      if (result.alreadyConnected) {
        toast.success("Already connected.");
      }
      await queryClient.invalidateQueries({ queryKey: ["integrations", "overview"] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not start connection.");
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: (toolkit: string) => disconnectIntegration({ data: { toolkit } }),
    onSuccess: async () => {
      toast.success("Disconnected.");
      await queryClient.invalidateQueries({ queryKey: ["integrations", "overview"] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not disconnect.");
    },
  });

  const busySlug = connectMutation.isPending
    ? connectMutation.variables
    : disconnectMutation.isPending
      ? disconnectMutation.variables
      : null;
  const busy = connectMutation.isPending || disconnectMutation.isPending;

  return (
    <section className="mt-8" aria-labelledby={`packs-${title.replace(/\s+/g, "-").toLowerCase()}`}>
      <h2
        id={`packs-${title.replace(/\s+/g, "-").toLowerCase()}`}
        className="font-display text-base font-semibold tracking-tight text-foreground"
      >
        {title}
      </h2>
      {packs.length === 0 ? (
        <EmptyState
          mode="inline"
          icon={Plug}
          title="No integrations available."
          className="mt-2 rounded-2xl bg-surface-subtle"
        />
      ) : (
        <div className="mt-2 space-y-0.5">
          {packs.map((pack) => {
            const meta = STATUS_META[pack.status] ?? {
              label: pack.status,
              className: "bg-muted text-muted-foreground",
            };
            const hasConnection = pack.status !== "DISCONNECTED";
            const isBusy = busy && busySlug === pack.slug;
            const disconnectDisabled = !isOwner || busy || pack.status === "DISCONNECTING";
            const connectDisabled = !configured || !isOwner || busy;

            return (
              <div
                key={pack.slug}
                className="flex flex-col gap-3 rounded-2xl px-3 py-3 transition-[background-color] duration-150 ease-out hover:bg-surface-subtle sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3 sm:items-center">
                  <span className="mt-0.5 flex shrink-0 sm:mt-0">
                    <PackIcon slug={pack.slug} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground">
                        {pack.name}
                      </span>
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 text-[11px] font-medium",
                          meta.className,
                        )}
                      >
                        {meta.label}
                      </span>
                    </div>
                    {hasConnection && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
                        <span>{pack.toolkit}</span>
                        {pack.displayName && pack.displayName !== pack.name && (
                          <span className="truncate">{pack.displayName}</span>
                        )}
                        {pack.status === "ERROR" && pack.lastError && (
                          <span className="truncate text-destructive">{pack.lastError}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                  {hasConnection ? (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={disconnectDisabled}
                      onClick={() => setConfirmDisconnect(pack)}
                      className="min-h-11 gap-1.5 bg-muted px-3.5 text-xs font-medium text-foreground hover:bg-accent sm:min-h-9"
                    >
                      {isBusy && disconnectMutation.isPending && (
                        <Loader2 className="size-3.5 animate-spin" />
                      )}
                      Disconnect
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      disabled={connectDisabled}
                      onClick={() => connectMutation.mutate(pack.slug)}
                      className="min-h-11 gap-1.5 px-3.5 text-xs font-medium sm:min-h-9"
                    >
                      {isBusy && connectMutation.isPending && (
                        <Loader2 className="size-3.5 animate-spin" />
                      )}
                      Connect
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <ConfirmDialog
        open={confirmDisconnect !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDisconnect(null);
        }}
        title={
          confirmDisconnect ? `Disconnect ${confirmDisconnect.name}?` : "Disconnect integration?"
        }
        description="Cogni will stop using this app until you connect it again."
        confirmLabel="Disconnect"
        destructive
        pending={disconnectMutation.isPending}
        onConfirm={() => {
          if (!confirmDisconnect) return;
          disconnectMutation.mutate(confirmDisconnect.slug, {
            onSettled: () => setConfirmDisconnect(null),
          });
        }}
      />
    </section>
  );
}
