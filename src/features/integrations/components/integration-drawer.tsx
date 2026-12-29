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
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { IntegrationPackRow } from "@/features/integrations/actions/server-fn";
import {
  disconnectIntegration,
  saveToolPolicy,
  startIntegrationConnect,
  testIntegrationConnection,
} from "@/features/integrations/actions/server-fn";
import type { ToolPolicyItem } from "@/features/integrations/components/tool-policies-section";
import {
  integrationDescription,
  integrationIcon,
  integrationProvider,
} from "@/features/integrations/components/integration-grid";
import { cn } from "@/lib/utils";

function formatLastChecked(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `Checked ${formatDistanceToNow(date, { addSuffix: true })}`;
}

type PolicyInput = {
  provider: string;
  toolName: string;
  enabled: boolean;
  executionMode: "AUTO" | "APPROVAL";
};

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

  const policyMutation = useMutation({
    mutationFn: (input: PolicyInput) => saveToolPolicy({ data: input }),
    onSuccess: async () => {
      toast.success("Policy saved.");
      await queryClient.invalidateQueries({ queryKey: ["integrations", "toolPolicies"] });
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not save policy."),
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

  function togglePolicy(
    tool: ToolPolicyItem,
    patch: Partial<Pick<PolicyInput, "enabled" | "executionMode">>,
  ) {
    policyMutation.mutate({
      provider: tool.provider,
      toolName: tool.toolName,
      enabled: patch.enabled ?? tool.enabled,
      executionMode: patch.executionMode ?? tool.executionMode,
    });
  }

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
              <SheetTitle className="truncate text-lg font-semibold tracking-[-0.02em]">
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
                  className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none motion-reduce:active:scale-100 sm:size-10"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              }
            />
            <TooltipContent side="bottom">Close</TooltipContent>
          </Tooltip>
        </SheetHeader>

        <div className="space-y-7 px-6 pb-8">
          {failed && (
            <div
              role="alert"
              className="rounded-xl bg-destructive/10 px-3.5 py-3 text-sm text-[#b23a33]"
            >
              <p>{pack.lastError ?? "Connection needs attention."}</p>
              {pack.connectedAccountId && (
                <button
                  type="button"
                  disabled={!isOwner || busy}
                  onClick={() => testMutation.mutate(pack.slug)}
                  className="mt-2 inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-[#b23a33] transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-destructive/10 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9"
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
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-success">
                      <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                      Connected
                    </p>
                    {checkedLabel && (
                      <p className="mt-1 text-[11px] text-muted-foreground">{checkedLabel}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!isOwner || busy}
                    onClick={() => setConfirmDisconnect(true)}
                    className="min-h-11 shrink-0 rounded-lg px-2 text-xs font-semibold text-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted hover:text-destructive active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9"
                  >
                    {disconnectMutation.isPending ? "Disconnecting…" : "Disconnect"}
                  </button>
                </div>
                <button
                  type="button"
                  disabled={!isOwner || busy}
                  onClick={() => testMutation.mutate(pack.slug)}
                  className="mt-2 inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9"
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
                          : "Connect this app for the agent and automations."}
                </p>
                <Button
                  type="button"
                  disabled={!configured || !isOwner || busy || connecting}
                  onClick={() => connectMutation.mutate(pack.slug)}
                  className="mt-3 min-h-11 w-full gap-2 rounded-xl text-sm font-semibold"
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
                {connected
                  ? "No configurable actions for this app."
                  : "Connect to enable agent actions."}
              </p>
            ) : (
              <div className="mt-2 space-y-0.5">
                {!connected && (
                  <p className="px-3 pb-1 text-xs text-muted-foreground">
                    Connect to let the agent use these actions.
                  </p>
                )}
                {packTools.map((tool) => {
                  const pending =
                    policyMutation.isPending &&
                    policyMutation.variables?.provider === tool.provider &&
                    policyMutation.variables?.toolName === tool.toolName;
                  const disabled = !isOwner || policyMutation.isPending;
                  return (
                    <div
                      key={tool.toolName}
                      className="flex flex-col gap-2.5 rounded-xl px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                          <span className="truncate">{tool.label}</span>
                          {pending && (
                            <Loader2
                              className="size-3 shrink-0 animate-spin text-muted-foreground motion-reduce:animate-none"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {tool.description ||
                            (tool.requiresConnection
                              ? "Requires connection"
                              : "No connection needed")}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2 self-end sm:self-auto">
                        <fieldset className="m-0 min-w-0 border-0 p-0">
                          <legend className="sr-only">{tool.label} execution mode</legend>
                          <div className="flex items-center gap-0.5 rounded-xl bg-muted p-0.5">
                            {(["AUTO", "APPROVAL"] as const).map((mode) => {
                              const active = tool.executionMode === mode;
                              return (
                                <button
                                  key={mode}
                                  type="button"
                                  aria-pressed={active}
                                  disabled={disabled}
                                  onClick={() => {
                                    if (active) return;
                                    togglePolicy(tool, { executionMode: mode });
                                  }}
                                  className={cn(
                                    "inline-flex min-h-11 items-center rounded-lg px-2.5 text-[11px] font-semibold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9",
                                    active
                                      ? "bg-background text-foreground"
                                      : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                                  )}
                                >
                                  {mode === "AUTO" ? "Auto" : "Approval"}
                                </button>
                              );
                            })}
                          </div>
                        </fieldset>
                        <Switch
                          aria-label={`Enable ${tool.label}`}
                          className="after:-inset-y-[13px]"
                          checked={tool.enabled}
                          disabled={disabled}
                          onCheckedChange={(checked) => togglePolicy(tool, { enabled: checked })}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </SheetContent>
      <ConfirmDialog
        open={confirmDisconnect}
        onOpenChange={setConfirmDisconnect}
        title={`Disconnect ${pack.name}?`}
        description="The agent and automations will stop using this account."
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
