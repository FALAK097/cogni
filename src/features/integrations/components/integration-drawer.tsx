"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Check, Loader2, Plug, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import type { IntegrationPackRow } from "@/features/integrations/actions/server-fn";
import {
  disconnectIntegration,
  saveToolPolicy,
  startIntegrationConnect,
} from "@/features/integrations/actions/server-fn";
import type { ToolPolicyItem } from "@/features/integrations/components/tool-policies-section";
import {
  integrationDescription,
  integrationIcon,
} from "@/features/integrations/components/integration-grid";
import { cn } from "@/lib/utils";

const TOOL_PROVIDER_BY_SLUG: Record<string, string> = {
  googlecalendar: "GOOGLE_CALENDAR",
  gmail: "GMAIL",
  slack: "SLACK",
  discordbot: "DISCORD",
  whatsapp: "WHATSAPP",
  resend: "RESEND",
};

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
      await queryClient.invalidateQueries({ queryKey: ["integrations", "toolPolicies"] });
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not save policy."),
  });

  if (!pack) return null;

  const provider = TOOL_PROVIDER_BY_SLUG[pack.slug];
  const packTools = provider ? tools.filter((tool) => tool.provider === provider) : [];
  const connected = pack.status === "CONNECTED";
  const connecting = pack.status === "CONNECTING";
  const busy = connectMutation.isPending || disconnectMutation.isPending;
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
        className="w-full overflow-y-auto bg-background p-0 shadow-none sm:max-w-[420px]"
      >
        <SheetHeader className="flex-row items-start justify-between gap-4 px-6 pt-6 pb-4 text-left">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-subtle">
              {icon.kind === "image" ? (
                <img
                  src={icon.src}
                  alt=""
                  width={24}
                  height={24}
                  className="size-6 object-contain"
                />
              ) : (
                <Plug className="size-5 text-muted-foreground" />
              )}
            </span>
            <div className="min-w-0">
              <SheetTitle className="truncate text-lg font-semibold tracking-[-0.02em]">
                {pack.name}
              </SheetTitle>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {integrationDescription(pack.slug, pack.name)}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={`Close ${pack.name}`}
            onClick={() => onOpenChange(false)}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </SheetHeader>

        <div className="space-y-7 px-6 pb-8">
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
                    <p className="truncate text-sm font-semibold text-foreground">{pack.name}</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-success">
                      <span className="size-1.5 rounded-full bg-success" />
                      Connected
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!isOwner || busy}
                    onClick={() => disconnectMutation.mutate(pack.slug)}
                    className="min-h-9 shrink-0 text-xs font-semibold text-foreground transition-opacity duration-150 ease-out hover:opacity-70 disabled:opacity-40"
                  >
                    {disconnectMutation.isPending ? "Disconnecting…" : "Disconnect"}
                  </button>
                </div>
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
                        : "Connect this app for the agent and automations."}
                </p>
                <Button
                  type="button"
                  disabled={!configured || !isOwner || busy}
                  onClick={() => connectMutation.mutate(pack.slug)}
                  className="mt-3 min-h-11 w-full gap-2 rounded-xl text-sm font-semibold"
                >
                  {connectMutation.isPending && <Loader2 className="size-4 animate-spin" />}
                  {connected ? "Manage connection" : "Connect"}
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
                {connected ? "Connected." : "Connect to enable agent actions."}
              </p>
            ) : (
              <div className="mt-2 space-y-0.5">
                {packTools.map((tool) => {
                  const pending =
                    policyMutation.isPending &&
                    policyMutation.variables?.toolName === tool.toolName;
                  const disabled = !isOwner || policyMutation.isPending;
                  return (
                    <div
                      key={tool.toolName}
                      className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-foreground">
                          {tool.label}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          {tool.executionMode === "APPROVAL" ? "Approval" : "Automatic"}
                          {pending && <Loader2 className="size-3 animate-spin" />}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            togglePolicy(tool, {
                              executionMode: tool.executionMode === "AUTO" ? "APPROVAL" : "AUTO",
                            })
                          }
                          className={cn(
                            "inline-flex min-h-8 items-center rounded-lg px-2 text-[11px] font-semibold",
                            tool.executionMode === "AUTO"
                              ? "bg-accent text-foreground"
                              : "bg-surface-subtle text-muted-foreground",
                          )}
                        >
                          {tool.executionMode === "AUTO" ? "Auto" : "Approval"}
                        </button>
                        <Switch
                          aria-label={`Enable ${tool.label}`}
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

          {pack.status === "ERROR" && pack.lastError && (
            <p
              role="alert"
              className="rounded-xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
            >
              {pack.lastError}
            </p>
          )}
          {connected && (
            <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Check className="size-3.5 text-success" />
              {pack.displayName ?? pack.name}
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
