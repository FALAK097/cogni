import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { AlertTriangle, Loader2 } from "@/components/icons";

import { formatEnumLabel } from "../format";
import { inboxKeys } from "../query";
import { decideApproval } from "../server-fn";
import type { InboxApproval } from "../types";

export function PendingApprovals({
  approvals,
  canApprove,
  conversationId,
}: {
  approvals: InboxApproval[];
  canApprove: boolean;
  conversationId: string;
}) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (variables: { approvalId: string; decision: "approve" | "reject" }) =>
      decideApproval({ data: variables }),
    onSuccess: async (_result, variables) => {
      toast.success(variables.decision === "approve" ? "Action approved." : "Action rejected.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inboxKeys.detail(conversationId) }),
        queryClient.invalidateQueries({ queryKey: inboxKeys.lists() }),
      ]);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not process approval.");
      void queryClient.invalidateQueries({ queryKey: inboxKeys.detail(conversationId) });
    },
  });

  if (approvals.length === 0) return null;

  return (
    <div className="mx-auto w-full max-w-3xl shrink-0 space-y-2 px-4 pb-2 md:px-6">
      {approvals.map((approval) => {
        const pendingForApproval =
          mutation.isPending && mutation.variables?.approvalId === approval.id;
        const approving = pendingForApproval && mutation.variables?.decision === "approve";
        return (
          <div
            key={approval.id}
            aria-busy={pendingForApproval}
            className="rounded-2xl bg-warning-muted px-4 py-3 text-warning-foreground"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-1 size-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold">
                  <span>Approval needed</span>
                  <span className="font-medium opacity-80">
                    {formatEnumLabel(approval.actionType)}
                  </span>
                  <span className="font-medium opacity-80">
                    {formatEnumLabel(approval.riskLevel)} risk
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed break-words [overflow-wrap:anywhere]">
                  {approval.summary}
                </p>
                {canApprove ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={mutation.isPending}
                      onClick={() =>
                        mutation.mutate({ approvalId: approval.id, decision: "approve" })
                      }
                      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:active:scale-100 md:min-h-9 md:text-xs"
                    >
                      {approving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={mutation.isPending}
                      onClick={() =>
                        mutation.mutate({ approvalId: approval.id, decision: "reject" })
                      }
                      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-foreground/10 px-4 text-sm font-medium text-foreground transition-[background-color,transform,opacity] duration-150 ease-out hover:bg-foreground/15 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:active:scale-100 md:min-h-9 md:text-xs"
                    >
                      {pendingForApproval && !approving && (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      )}
                      Reject
                    </button>
                  </div>
                ) : (
                  <p className="mt-2 text-xs font-medium opacity-80">Owner approval required</p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
