"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { z } from "zod";

import { ArrowLeft } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/use-toast";
import { useDisconnectIntegration } from "@/hooks/query";
import { getIntegrationBySlug } from "@/features/integrations/registry";
import { integrationDetailResponseSchema } from "@/features/integrations/schemas";
import { queryKeys } from "@/lib/query-keys";
import { APP_ROUTES } from "@/features/navigation/app-routes";

async function loadIntegration(slug: string) {
  const response = await fetch(`/api/dashboard/integrations/${slug}`);
  const body = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(body);
    throw new Error(error.success ? error.data.error : "Could not load integration.");
  }
  return integrationDetailResponseSchema.parse(body);
}

const INTEGRATIONS_SETTINGS_HREF = `${APP_ROUTES.settings}?section=integrations`;

export function IntegrationDetail({ slug, canManage }: { slug: string; canManage: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const disconnect = useDisconnectIntegration();
  const [search, setSearch] = useState("");
  const manifest = getIntegrationBySlug(slug);
  const query = useQuery({
    queryKey: queryKeys.integrations.detail(slug),
    queryFn: () => loadIntegration(slug),
    refetchInterval: 30_000,
  });
  const actions = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return query.data?.actions ?? [];
    return (query.data?.actions ?? []).filter((action) =>
      [action.actionType, action.status, action.errorMessage ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [query.data?.actions, search]);

  if (query.isLoading) return <IntegrationDetailSkeleton />;
  if (!query.data) {
    return (
      <EmptyState mode="error" title="Integration details unavailable" titleAs="h1">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          {query.isFetching ? "Retrying…" : "Retry"}
        </Button>
      </EmptyState>
    );
  }
  const detail = query.data.integration;

  return (
    <div className="space-y-8">
      {query.isError ? (
        <output className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-destructive py-1 pl-3 text-sm text-destructive">
          <p>Couldn&apos;t refresh connection details.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            {query.isFetching ? "Retrying…" : "Retry"}
          </Button>
        </output>
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div>
          <Button
            nativeButton={false}
            render={<Link href={INTEGRATIONS_SETTINGS_HREF} />}
            variant="link"
            className="h-auto justify-start gap-2 p-0 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Integrations
          </Button>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
            {manifest?.name ?? detail.name}
          </h1>
        </div>
        <span
          className={
            detail.status === "CONNECTED"
              ? "text-xs font-medium text-success"
              : "text-xs font-medium text-destructive"
          }
        >
          {detail.status.toLowerCase()}
        </span>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="connection-health-heading" className="space-y-4">
          <h2 id="connection-health-heading" className="text-sm font-semibold text-foreground">
            Connection health
          </h2>
          <dl className="divide-y divide-border border-t border-border text-sm">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">Status</dt>
              <dd className="text-foreground">
                {detail.providerStatus?.toLowerCase() ?? "unavailable"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">Connected</dt>
              <dd className="text-foreground tabular-nums">
                {new Date(detail.connectedAt).toLocaleString()}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">Last checked</dt>
              <dd className="text-foreground tabular-nums">
                {detail.lastHealthCheckAt
                  ? new Date(detail.lastHealthCheckAt).toLocaleString()
                  : "Just now"}
              </dd>
            </div>
          </dl>
          {detail.lastError ? (
            <p
              role="alert"
              className="border-l-2 border-destructive py-1 pl-3 text-sm text-destructive"
            >
              {detail.lastError}
            </p>
          ) : null}
          {detail.inboundWebhookUrl ? (
            <div className="space-y-1.5 pt-2">
              <p className="text-xs font-medium text-foreground">Inbound webhook URL</p>
              <p className="break-all rounded-lg bg-muted p-3 font-mono text-xs text-foreground">
                {detail.inboundWebhookUrl}
              </p>
            </div>
          ) : null}
        </section>

        <section aria-labelledby="available-actions-heading" className="space-y-4">
          <h2 id="available-actions-heading" className="text-sm font-semibold text-foreground">
            Available actions
          </h2>
          {detail.capabilities.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {manifest
                ? "No actions enabled."
                : "This toolkit is connected. No Cogni agent actions are enabled for it yet."}
            </p>
          ) : (
            <div className="divide-y divide-border border-t border-border">
              {detail.capabilities.map((capability) => (
                <div
                  key={capability.actionType}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <span className="text-foreground">{capability.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {capability.requiresApproval ? "Approval required" : "Read only"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section
        aria-labelledby="action-log-heading"
        className="space-y-4 border-t border-border pt-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="action-log-heading" className="text-sm font-semibold text-foreground">
            Action log
          </h2>
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter actions"
            className="h-9 sm:max-w-xs"
          />
        </div>
        {actions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {(query.data.actions?.length ?? 0) > 0
              ? "No matching actions."
              : "No actions recorded."}
          </p>
        ) : (
          <div className="divide-y divide-border border-t border-border">
            {actions.map((action) => (
              <div key={action.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{action.actionType}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {new Date(action.createdAt).toLocaleString()}
                  </p>
                  {action.errorMessage ? (
                    <p
                      className={
                        action.status === "UNKNOWN" || action.status === "NOT_SENT"
                          ? "mt-1 text-xs text-muted-foreground"
                          : "mt-1 text-xs text-destructive"
                      }
                    >
                      {action.errorMessage}
                    </p>
                  ) : null}
                </div>
                <span
                  className={
                    action.status === "FAILED"
                      ? "shrink-0 text-xs font-medium text-destructive"
                      : action.status === "UNKNOWN"
                        ? "shrink-0 text-xs font-medium text-amber-700 dark:text-amber-300"
                        : "shrink-0 text-xs text-muted-foreground"
                  }
                >
                  {action.status === "NOT_SENT" ? "Not sent" : action.status.toLowerCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section
        aria-labelledby="disconnect-heading"
        className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6"
      >
        <div>
          <h2 id="disconnect-heading" className="text-sm font-semibold text-foreground">
            Disconnect integration
          </h2>
          {!canManage ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Only workspace owners can disconnect.
            </p>
          ) : null}
        </div>
        <AlertDialog>
          <AlertDialogTrigger
            render={<Button variant="destructive" size="sm" disabled={!canManage} />}
          >
            Disconnect
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Disconnect {manifest?.name ?? detail.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                The agent will no longer be able to use this integration. Existing conversations and
                action history remain available.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() =>
                  disconnect.mutate(slug, {
                    onSuccess: (result) => {
                      toast(
                        result.cleanupPending
                          ? {
                              title: "Integration disconnected",
                              description:
                                "Composio still needs to remove a saved authentication configuration.",
                            }
                          : { title: "Integration disconnected" },
                      );
                      router.push(INTEGRATIONS_SETTINGS_HREF);
                    },
                    onError: (error) =>
                      toast({
                        title: "Disconnect failed",
                        description: error.message,
                        variant: "destructive",
                      }),
                  })
                }
              >
                Disconnect
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    </div>
  );
}

export function IntegrationDetailSkeleton() {
  return (
    <output aria-busy="true" aria-label="Loading connection details" className="block space-y-8">
      <div
        aria-hidden="true"
        className="flex items-start justify-between gap-4 border-b border-border pb-6"
      >
        <div className="space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-7 w-48 max-w-[65vw]" />
        </div>
        <Skeleton className="h-4 w-20" />
      </div>
      <div aria-hidden="true" className="grid gap-8 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="space-y-3">
            <Skeleton className="h-4 w-32" />
            <div className="divide-y divide-border border-t border-border">
              <Skeleton className="my-2.5 h-4 w-3/4" />
              <Skeleton className="my-2.5 h-4 w-2/3" />
              <Skeleton className="my-2.5 h-4 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </output>
  );
}
