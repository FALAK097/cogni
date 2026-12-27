"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Loader2 } from "@/components/icons";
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
  MEDIUM: "bg-accent text-foreground",
  HIGH: "bg-destructive/10 text-destructive",
};

export function ToolPoliciesSection({
  tools,
  isOwner,
}: {
  tools: ToolPolicyItem[];
  isOwner: boolean;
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
    <section className="mt-8">
      <h2 className="text-sm font-semibold text-foreground">Tool policies</h2>
      <div className="mt-2 space-y-0.5">
        {tools.map((tool) => {
          const key = `${tool.provider}:${tool.toolName}`;
          const isPending = pendingKey === key;
          const disabled = !isOwner || mutation.isPending;

          return (
            <div
              key={key}
              className="flex flex-col gap-3 rounded-2xl px-3 py-3 transition-colors duration-150 ease-out hover:bg-surface-subtle sm:flex-row sm:items-center sm:justify-between"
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
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{tool.provider}</span>
                  {isPending && <Loader2 className="size-3 animate-spin" />}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <fieldset className="m-0 min-w-0 border-0 p-0">
                  <legend className="sr-only">{tool.label} execution mode</legend>
                  <div className="flex items-center gap-0.5">
                    {MODES.map((mode) => {
                      const active = tool.executionMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={active}
                          disabled={disabled}
                          onClick={() => {
                            if (active) return;
                            saveTool(tool, { executionMode: mode });
                          }}
                          className={cn(
                            "min-h-11 rounded-lg px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 sm:min-h-9",
                            active
                              ? "bg-accent text-foreground"
                              : "text-muted-foreground hover:bg-background hover:text-foreground",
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
                  checked={tool.enabled}
                  disabled={disabled}
                  onCheckedChange={(checked) => saveTool(tool, { enabled: checked })}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
