"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/use-toast";
import { queryKeys } from "@/lib/query-keys";

type PendingApproval = {
  id: string;
  actionType: string;
  riskLevel: string;
  summary: string;
  status: string;
  actionStatus: string | null;
  actionErrorMessage: string | null;
  expiresAt: string;
  token: string | null;
};

async function readResponse<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Request failed.");
  return body;
}

export function PendingActionsCard({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const query = useQuery<{ approvals: PendingApproval[] }>({
    queryKey: queryKeys.integrations.approvals(),
    queryFn: async () => readResponse(await fetch("/api/dashboard/actions")),
    refetchInterval: 15_000,
  });
  const decision = useMutation({
    mutationFn: async ({
      approval,
      value,
    }: {
      approval: PendingApproval;
      value: "APPROVED" | "REJECTED";
    }) =>
      readResponse(
        await fetch(`/api/dashboard/actions/${approval.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: approval.token, decision: value }),
        }),
      ),
    onSuccess: async (_result, variables) => {
      toast({
        title: variables.value === "APPROVED" ? "Action completed" : "Action rejected",
        description: variables.approval.summary,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.integrations.approvals() });
    },
    onError: (error) => {
      toast({
        title: "Could not process action",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    },
  });

  if (query.isLoading) {
    return (
      <output
        aria-busy="true"
        aria-label="Checking pending approvals"
        className="block space-y-3 border-b border-border pb-6"
      >
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-12 w-full" />
      </output>
    );
  }

  if (query.isError && !query.data) {
    return (
      <EmptyState mode="error" title="Pending approvals unavailable" titleAs="p">
        <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
          Retry
        </Button>
      </EmptyState>
    );
  }

  if (!query.data || query.data.approvals.length === 0) return null;

  return (
    <section
      aria-labelledby="pending-actions-heading"
      className="space-y-3 border-b border-border pb-6"
    >
      <h3 id="pending-actions-heading" className="text-sm font-semibold text-foreground">
        Pending approvals
      </h3>

      {query.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-destructive py-1 pl-3 text-sm text-destructive"
        >
          <p>Couldn&apos;t refresh pending approvals.</p>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : null}

      <div className="divide-y divide-border">
        {query.data.approvals.map((approval) => {
          const isPending = decision.isPending && decision.variables.approval.id === approval.id;
          const outcomeUnknown = approval.actionStatus === "UNKNOWN";
          const notSent = approval.actionStatus === "NOT_SENT";

          return (
            <div
              key={approval.id}
              className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{approval.summary}</p>
                  <span
                    className={
                      approval.riskLevel === "HIGH"
                        ? "text-xs font-medium text-destructive"
                        : "text-xs text-muted-foreground"
                    }
                  >
                    {approval.riskLevel.toLowerCase()} risk
                  </span>
                  {outcomeUnknown ? (
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
                      Outcome unknown
                    </span>
                  ) : null}
                  {notSent ? <span className="text-xs text-muted-foreground">Not sent</span> : null}
                </div>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {approval.actionType} · expires {new Date(approval.expiresAt).toLocaleString()}
                </p>
                {outcomeUnknown || notSent ? (
                  <p className="max-w-2xl text-xs text-muted-foreground">
                    {outcomeUnknown
                      ? (approval.actionErrorMessage ?? "Check the provider before trying again.")
                      : (approval.actionErrorMessage ?? "Safe to retry.")}
                  </p>
                ) : null}
              </div>

              {!canManage ? (
                <p className="text-xs text-muted-foreground">Owner approval required</p>
              ) : outcomeUnknown ? null : (
                <div className="flex shrink-0 gap-2">
                  {approval.status === "PENDING" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => decision.mutate({ approval, value: "REJECTED" })}
                    >
                      Reject
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending}
                    onClick={() => decision.mutate({ approval, value: "APPROVED" })}
                  >
                    {isPending ? "Running…" : approval.status === "APPROVED" ? "Retry" : "Approve"}
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
