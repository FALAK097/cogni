"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

import { Loader2, Plug, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { IntegrationPackRow } from "@/features/integrations/actions/server-fn";
import {
  disconnectIntegration,
  startIntegrationConnect,
  testIntegrationConnection,
} from "@/features/integrations/actions/server-fn";
import type { ToolPolicyItem } from "@/features/integrations/components/tool-policy-types";
import {
  integrationDescription,
  integrationIcon,
  integrationProvider,
} from "@/features/integrations/components/integration-grid";

function formatLastChecked(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `Checked ${formatDistanceToNow(date, { addSuffix: true })}`;
}

export function IntegrationDrawer({
  pack,
  open,
  onOpenChange,
  configured,
  isOwner,
  tools,
}: {
  pack: IntegrationPackRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  configured: boolean;
  isOwner: boolean;
  tools: ToolPolicyItem[];
}) {
  const queryClient = useQueryClient();
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const connectMutation = useMutation({
    mutationFn: (toolkit: string) => startIntegrationConnect({ data: { toolkit } }),
    onSuccess: async (result) => {
      if (result.redirectUrl) {
        window.location.assign(result.redirectUrl);
        return;
      }
      if (result.alreadyConnected) toast.success("Already connected.");
      await queryClient.invalidateQueries({ queryKey: ["integrations", "overview"] });
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not start connection."),
  });

  const disconnectMutation = useMutation({
    mutationFn: (toolkit: string) => disconnectIntegration({ data: { toolkit } }),
    onSuccess: async () => {
      toast.success("Disconnected.");
      await queryClient.invalidateQueries({ queryKey: ["integrations", "overview"] });
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not disconnect."),
  });

  const testMutation = useMutation({
    mutationFn: (toolkit: string) => testIntegrationConnection({ data: { toolkit } }),
    onSuccess: async (result) => {
      if (result.ok) {
        toast.success("Connection healthy.");
      } else if (result.status === "CONNECTING") {
        toast("Connection is still in progress.");
      } else {
        toast.error(result.lastError ?? "Connection check failed.");
      }
      await queryClient.invalidateQueries({ queryKey: ["integrations", "overview"] });
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not test connection."),
  });

  if (!pack) return null;

  const provider = integrationProvider(pack.slug);
  const packTools = provider ? tools.filter((tool) => tool.provider === provider) : [];
  const connected = pack.status === "CONNECTED";
  const connecting = pack.status === "CONNECTING";
  const failed = pack.status === "ERROR";
  const testing = testMutation.isPending;
  const busy = connectMutation.isPending || disconnectMutation.isPending || testing;
  const checkedLabel = formatLastChecked(pack.lastHealthCheckAt);
  const icon = integrationIcon(pack.slug);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full overflow-y-auto p-0 sm:max-w-[420px]"
      >
        <SheetHeader className="flex-row items-start justify-between gap-4 px-6 pt-6 pb-4 text-left">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center">
              {icon.kind === "image" ? (
                <img
                  src={icon.src}
                  alt=""
                  width={24}
                  height={24}
                  className="size-6 object-contain"
                />
              ) : (
                <Plug className="size-5 text-muted-foreground" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <SheetTitle className="truncate text-base font-semibold tracking-tight">
                {pack.name}
              </SheetTitle>
              <SheetDescription className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {integrationDescription(pack.slug, pack.name)}
              </SheetDescription>
            </div>
          </div>
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  aria-label={`Close ${pack.name}`}
                  onClick={() => onOpenChange(false)}
                  className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none motion-reduce:active:scale-100 sm:size-9"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              }
            />
            <TooltipContent side="bottom">Close</TooltipContent>
          </Tooltip>
        </SheetHeader>

        <div className="space-y-6 px-6 pb-8">
          {failed && (
            <div
              role="alert"
              className="rounded-xl bg-destructive-muted px-4 py-3 text-sm text-destructive-foreground"
            >
              <p>{pack.lastError ?? "Connection needs attention."}</p>
              {pack.connectedAccountId && (
                <button
                  type="button"
                  disabled={!isOwner || busy}
                  onClick={() => testMutation.mutate(pack.slug)}
                  className="mt-2 inline-flex min-h-11 items-center rounded-full px-2 text-xs font-semibold text-destructive-foreground transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-destructive/15 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9"
                >
                  {testing ? "Testing…" : "Test connection"}
                </button>
              )}
            </div>
          )}
          <section aria-labelledby="connected-accounts-heading">
            <h3
              id="connected-accounts-heading"
              className="text-xs font-semibold text-muted-foreground"
            >
              Connected accounts
            </h3>
            {connected ? (
              <div className="mt-3 rounded-xl bg-surface-subtle p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {pack.displayName ?? pack.name}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-2 text-xs font-medium text-success-foreground">
                      <span className="size-2 rounded-full bg-success" aria-hidden="true" />
                      Connected
                    </p>
                    {checkedLabel && (
                      <p className="mt-1 text-xs text-muted-foreground">{checkedLabel}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!isOwner || busy}
                    onClick={() => setConfirmDisconnect(true)}
                    className="min-h-11 shrink-0 rounded-full px-2 text-xs font-semibold text-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted hover:text-destructive-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9"
                  >
                    {disconnectMutation.isPending ? "Disconnecting…" : "Disconnect"}
                  </button>
                </div>
                <button
                  type="button"
                  disabled={!isOwner || busy}
                  onClick={() => testMutation.mutate(pack.slug)}
                  className="mt-2 inline-flex min-h-11 items-center rounded-full px-2 text-xs font-semibold text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9"
                >
                  {testing ? "Testing…" : "Test connection"}
                </button>
              </div>
            ) : (
              <>
                <p className="mt-3 text-sm text-muted-foreground">
                  {!configured
                    ? "Composio is not configured."
                    : !isOwner
                      ? "Only workspace owners can connect apps."
                      : connecting
                        ? "Connection is in progress."
                        : failed
                          ? "Check the error above, then try connecting again."
                          : "Connect this app for Spark and automations."}
                </p>
                <Button
                  type="button"
                  disabled={!configured || !isOwner || busy || connecting}
                  onClick={() => connectMutation.mutate(pack.slug)}
                  className="mt-3 min-h-11 w-full gap-2 text-sm font-semibold"
                >
                  {(connectMutation.isPending || connecting) && (
                    <Loader2
                      className="size-4 animate-spin motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  )}
                  {connecting || connectMutation.isPending
                    ? "Connecting…"
                    : failed
                      ? "Reconnect"
                      : "Connect"}
                </Button>
              </>
            )}
          </section>

          <section aria-labelledby="integration-actions-heading">
            <h3
              id="integration-actions-heading"
              className="text-xs font-semibold text-muted-foreground"
            >
              Actions
            </h3>
            {packTools.length === 0 ? (
              <p className="mt-3 rounded-xl bg-surface-subtle p-4 text-sm text-muted-foreground">
                {connected ? "No Spark actions for this app." : "Connect to enable Spark actions."}
              </p>
            ) : (
              <div className="mt-2 space-y-1">
                {!connected && (
                  <p className="px-3 pb-1 text-xs text-muted-foreground">
                    Connect to let Spark use these actions.
                  </p>
                )}
                {packTools.map((tool) => (
                  <div key={tool.toolName} className="rounded-xl px-3 py-3">
                    <div className="text-sm font-medium text-foreground">{tool.label}</div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {tool.description ||
                        (tool.requiresConnection ? "Requires connection" : "No connection needed")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </SheetContent>
      <ConfirmDialog
        open={confirmDisconnect}
        onOpenChange={setConfirmDisconnect}
        title={`Disconnect ${pack.name}?`}
        description="Spark and automations will stop using this account."
        confirmLabel="Disconnect"
        destructive
        pending={disconnectMutation.isPending}
        onConfirm={() => {
          disconnectMutation.mutate(pack.slug, {
            onSettled: () => setConfirmDisconnect(false),
          });
        }}
      />
    </Sheet>
  );
}
