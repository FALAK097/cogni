"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Loader2, Sliders } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Switch } from "@/components/ui/switch";
import { saveToolPolicy } from "@/features/integrations/actions/server-fn";
import { cn } from "@/lib/utils";

export type ToolPolicyItem = {
  provider: string;
  toolName: string;
  label: string;
  description: string;
  riskLevel: string;
  requiresConnection: boolean;
  enabled: boolean;
  executionMode: "AUTO" | "APPROVAL";
};

type ToolPoliciesData = {
  isOwner: boolean;
  tools: ToolPolicyItem[];
};

type PolicyInput = {
  provider: string;
  toolName: string;
  enabled: boolean;
  executionMode: "AUTO" | "APPROVAL";
};

const MODES = ["AUTO", "APPROVAL"] as const;

const RISK_CLASS: Record<string, string> = {
  LOW: "bg-muted text-muted-foreground",
  MEDIUM: "bg-tag-bg text-tag-fg",
  HIGH: "bg-destructive/10 text-[#b23a33]",
};

const PROVIDER_LABEL: Record<string, string> = {
  INTERNAL: "Internal",
  RESEND: "Resend",
  GMAIL: "Gmail",
  GOOGLE_CALENDAR: "Google Calendar",
  GOOGLE_SHEETS: "Google Sheets",
  SLACK: "Slack",
  WHATSAPP: "WhatsApp",
  DISCORD: "Discord",
  HUBSPOT: "HubSpot",
  NOTION: "Notion",
  AIRTABLE: "Airtable",
  LINEAR: "Linear",
  TYPEFORM: "Typeform",
  CAL: "Cal.com",
};

function providerLabel(provider: string): string {
  return (
    PROVIDER_LABEL[provider] ??
    provider
      .toLowerCase()
      .split(/[_-]+/)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  );
}

export function ToolPoliciesSection({
  tools,
  isOwner,
  embedded = false,
  className,
}: {
  tools: ToolPolicyItem[];
  isOwner: boolean;
  embedded?: boolean;
  className?: string;
}) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (input: PolicyInput) => saveToolPolicy({ data: input }),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["integrations", "toolPolicies"] });
      const previous = queryClient.getQueryData<ToolPoliciesData>(["integrations", "toolPolicies"]);
      queryClient.setQueryData<ToolPoliciesData>(["integrations", "toolPolicies"], (current) => {
        if (!current) return current;
        return {
          ...current,
          tools: current.tools.map((tool) =>
            tool.provider === input.provider && tool.toolName === input.toolName
              ? { ...tool, enabled: input.enabled, executionMode: input.executionMode }
              : tool,
          ),
        };
      });
      return { previous };
    },
    onSuccess: () => {
      toast.success("Policy saved.");
    },
    onError: (error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["integrations", "toolPolicies"], context.previous);
      }
      toast.error(error instanceof Error ? error.message : "Could not save policy.");
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ["integrations", "toolPolicies"] });
    },
  });

  const pendingKey = mutation.isPending
    ? `${mutation.variables?.provider}:${mutation.variables?.toolName}`
    : null;

  function saveTool(
    tool: ToolPolicyItem,
    patch: Partial<Pick<PolicyInput, "enabled" | "executionMode">>,
  ) {
    mutation.mutate({
      provider: tool.provider,
      toolName: tool.toolName,
      enabled: patch.enabled ?? tool.enabled,
      executionMode: patch.executionMode ?? tool.executionMode,
    });
  }

  return (
    <section
      className={cn(embedded ? undefined : "mt-8", className)}
      aria-labelledby="tool-policies-heading"
    >
      <h2
        id="tool-policies-heading"
        className="font-display text-lg font-semibold tracking-tight text-foreground"
      >
        Tool policies
      </h2>
      {tools.length === 0 ? (
        <EmptyState
          mode="inline"
          icon={Sliders}
          title="No tool policies."
          className="mt-2 rounded-2xl bg-surface-subtle"
        />
      ) : (
        <div className="mt-2 space-y-0.5">
          {tools.map((tool) => {
            const key = `${tool.provider}:${tool.toolName}`;
            const isPending = pendingKey === key;
            const disabled = !isOwner || mutation.isPending;

            return (
              <div
                key={key}
                className="flex flex-col gap-3 rounded-2xl px-3 py-3 transition-[background-color] duration-150 ease-out hover:bg-primary/[0.05] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{tool.label}</span>
                    <span
                      className={cn(
                        "rounded-md px-2 py-0.5 text-[11px] font-medium",
                        RISK_CLASS[tool.riskLevel] ?? "bg-muted text-muted-foreground",
                      )}
                    >
                      {tool.riskLevel}
                    </span>
                    {!tool.requiresConnection && (
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        No connection needed
                      </span>
                    )}
                  </div>
                  {tool.description && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{tool.description}</p>
                  )}
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{providerLabel(tool.provider)}</span>
                    {isPending && (
                      <Loader2
                        className="size-3 animate-spin motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 self-end sm:self-auto">
                  <fieldset className="m-0 min-w-0 border-0 p-0">
                    <legend className="sr-only">{tool.label} execution mode</legend>
                    <div className="flex items-center gap-0.5 rounded-xl bg-muted p-0.5">
                      {MODES.map((mode) => {
                        const active = tool.executionMode === mode;
                        return (
                          <Button
                            key={mode}
                            type="button"
                            variant="ghost"
                            aria-pressed={active}
                            disabled={disabled}
                            onClick={() => {
                              if (active) return;
                              saveTool(tool, { executionMode: mode });
                            }}
                            className={cn(
                              "min-h-11 rounded-lg px-3 text-xs font-medium disabled:pointer-events-none disabled:opacity-50 sm:min-h-9",
                              active
                                ? "bg-background text-foreground hover:bg-background"
                                : "text-muted-foreground hover:bg-primary/[0.05] hover:text-foreground",
                            )}
                          >
                            {mode === "AUTO" ? "Auto" : "Approval"}
                          </Button>
                        );
                      })}
                    </div>
                  </fieldset>
                  <Switch
                    aria-label={`Enable ${tool.label}`}
                    className="after:-inset-y-[13px]"
                    checked={tool.enabled}
                    disabled={disabled}
                    onCheckedChange={(checked) => saveTool(tool, { enabled: checked })}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
