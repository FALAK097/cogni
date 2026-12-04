"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useComposioCatalog,
  useConnectIntegration,
  type IntegrationConnectAuth,
} from "@/features/integrations/hooks/use-integrations";
import { getAllIntegrations } from "@/features/integrations/registry";
import {
  composioToolkitDetailsSchema,
  type ComposioCatalogToolkit,
} from "@/features/integrations/schemas";
import { api, requireData } from "@/lib/api/client";
import { queryKeys } from "@/lib/query-keys";

const CATALOG_PREFIX = "composio:";
const curatedToolkitSlugs = new Set(
  getAllIntegrations().map((integration) => integration.composioToolkitSlug),
);

function getCatalogDisplaySlug(toolkit: ComposioCatalogToolkit) {
  return `${CATALOG_PREFIX}${toolkit.slug}`;
}

function ToolkitLogo({ toolkit }: { toolkit: ComposioCatalogToolkit }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg text-sm font-semibold text-muted-foreground">
      {toolkit.logoUrl ? (
        <Image
          src={toolkit.logoUrl}
          alt=""
          width={36}
          height={36}
          unoptimized
          loading="lazy"
          className="size-8 object-contain"
        />
      ) : (
        toolkit.name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}

export function ComposioCatalogPanel({
  canManage,
  connectedSlugs,
  existingSlugs,
  statusBySlug,
  search,
}: {
  canManage: boolean;
  connectedSlugs: Set<string>;
  existingSlugs: Set<string>;
  statusBySlug: Map<string, string>;
  search: string;
}) {
  const [category, setCategory] = useState("all");
  const [selectedToolkitSlug, setSelectedToolkitSlug] = useState<string | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState(search.trim());
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const catalogQuery = useComposioCatalog({ enabled: true, search: debouncedSearch, category });
  const catalogItems = useMemo(
    () =>
      (catalogQuery.data?.pages.flatMap((page) => page.items) ?? []).filter(
        (item) =>
          !curatedToolkitSlugs.has(item.slug) &&
          !existingSlugs.has(`${CATALOG_PREFIX}${item.slug}`),
      ),
    [catalogQuery.data?.pages, existingSlugs],
  );
  const categories = catalogQuery.data?.pages[0]?.categories ?? [];

  function handleCatalogAction(toolkit: ComposioCatalogToolkit) {
    const slug = getCatalogDisplaySlug(toolkit);
    if (existingSlugs.has(slug)) {
      window.location.assign(`/settings/connections/${encodeURIComponent(slug)}`);
      return;
    }
    if (!canManage) return;
    setSelectedToolkitSlug(toolkit.slug);
  }

  return (
    <section className="space-y-5" aria-labelledby="app-catalog-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 id="app-catalog-heading" className="text-sm font-semibold text-foreground">
          App catalog
        </h3>
        <div className="sm:w-56">
          <Label htmlFor="composio-catalog-category" className="sr-only">
            App category
          </Label>
          <Select
            value={category}
            onValueChange={(value) => {
              setCategory(value ?? "all");
            }}
          >
            <SelectTrigger id="composio-catalog-category" className="h-10 w-full">
              <SelectValue>
                {category === "all"
                  ? "All categories"
                  : (categories.find((item) => item.slug === category)?.name ?? category)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((item) => (
                <SelectItem key={item.slug} value={item.slug}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {catalogQuery.isError && catalogQuery.data && !catalogQuery.isFetchNextPageError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p>Couldn&apos;t refresh the app catalog. Showing the last loaded results.</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void catalogQuery.refetch()}
            disabled={catalogQuery.isFetching}
          >
            {catalogQuery.isFetching ? "Retrying…" : "Retry"}
          </Button>
        </div>
      ) : null}

      {catalogQuery.isPending ? (
        <div
          className="divide-y divide-border border-y border-border"
          aria-label="Loading app catalog"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex items-center gap-3 py-4">
              <Skeleton className="size-10 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-40 max-w-full" />
                <Skeleton className="h-3 w-72 max-w-full" />
              </div>
              <Skeleton className="h-9 w-20 shrink-0" />
            </div>
          ))}
        </div>
      ) : catalogQuery.isError && !catalogQuery.data ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/40 p-4">
          <p role="alert" className="text-sm text-muted-foreground">
            {catalogQuery.error instanceof Error
              ? catalogQuery.error.message
              : "The app catalog is unavailable."}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void catalogQuery.refetch()}
            disabled={catalogQuery.isFetching}
          >
            {catalogQuery.isFetching ? "Retrying…" : "Retry"}
          </Button>
        </div>
      ) : catalogItems.length === 0 && !catalogQuery.hasNextPage ? (
        <p className="rounded-lg bg-muted/40 p-5 text-sm text-muted-foreground">
          No additional apps match those filters.
        </p>
      ) : (
        <>
          <div className="divide-y divide-border border-y border-border">
            {catalogItems.map((toolkit) => {
              const slug = getCatalogDisplaySlug(toolkit);
              const isConnected = connectedSlugs.has(slug);
              const hasRecord = existingSlugs.has(slug);
              const status = statusBySlug.get(slug);
              const actionLabel = !canManage
                ? hasRecord
                  ? "View"
                  : "Owner only"
                : isConnected
                  ? "Manage"
                  : hasRecord
                    ? "Review"
                    : !toolkit.isConnectable
                      ? "No auth"
                      : "Connect";

              return (
                <div
                  key={toolkit.slug}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3.5"
                >
                  <ToolkitLogo toolkit={toolkit} />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium">{toolkit.name}</p>
                      <Badge variant="outline">Connection only</Badge>
                      {status === "CONNECTED" ? (
                        <Badge variant="outline">Connected</Badge>
                      ) : status === "CONNECTING" ? (
                        <Badge variant="outline">Connecting</Badge>
                      ) : status === "ERROR" ? (
                        <Badge variant="outline">Needs attention</Badge>
                      ) : null}
                    </div>
                    <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {toolkit.description || `Connect ${toolkit.name} to this workspace.`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="min-h-11 sm:min-h-8"
                    variant={isConnected ? "outline" : "secondary"}
                    onClick={() => handleCatalogAction(toolkit)}
                    disabled={(!canManage && !hasRecord) || (!toolkit.isConnectable && !hasRecord)}
                  >
                    {actionLabel}
                  </Button>
                </div>
              );
            })}
          </div>
          {catalogQuery.hasNextPage && !catalogQuery.isFetchNextPageError ? (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 sm:min-h-9"
                onClick={() => void catalogQuery.fetchNextPage()}
                disabled={catalogQuery.isFetchingNextPage}
              >
                {catalogQuery.isFetchingNextPage ? "Loading…" : "Show more apps"}
              </Button>
            </div>
          ) : null}
          {catalogQuery.isFetchNextPageError ? (
            <div role="alert" className="flex items-center justify-between gap-3 text-sm">
              <p>Couldn&apos;t load more apps.</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void catalogQuery.fetchNextPage()}
              >
                Retry
              </Button>
            </div>
          ) : null}
        </>
      )}

      <ToolkitConnectionDialog
        slug={selectedToolkitSlug}
        canManage={canManage}
        open={selectedToolkitSlug !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedToolkitSlug(null);
        }}
      />
    </section>
  );
}

function ToolkitConnectionDialog({
  slug,
  canManage,
  open,
  onOpenChange,
}: {
  slug: string | null;
  canManage: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const detailsQuery = useQuery({
    queryKey: slug ? [...queryKeys.integrations.all, "composio-toolkit", slug] : [],
    queryFn: async () => {
      if (!slug) throw new Error("No toolkit was selected.");
      const { data, error } = await api.GET<unknown>(
        `/api/dashboard/integrations/catalog/${encodeURIComponent(slug)}`,
      );
      return composioToolkitDetailsSchema.parse(
        requireData(data, error, "Could not load toolkit authentication details"),
      );
    },
    enabled: open && slug !== null,
    staleTime: 30 * 60 * 1_000,
  });
  const connectMutation = useConnectIntegration();
  const [selectedAuthKey, setSelectedAuthKey] = useState("");
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [reuseSavedChoice, setReuseSavedChoice] = useState<boolean | null>(null);
  const details = detailsQuery.data;
  const authOptions = details?.authOptions.filter((option) => option.canConnect) ?? [];
  const defaultAuth = authOptions.find((option) => option.mode === "managed") ?? authOptions[0];
  const selectedAuth =
    authOptions.find((option) => `${option.mode}:${option.scheme}` === selectedAuthKey) ??
    defaultAuth;
  const hasSavedForSelected =
    selectedAuth?.mode === "custom" &&
    details?.hasSavedCustomAuthConfig === true &&
    details.savedAuthScheme === selectedAuth.scheme;
  const reuseSaved = reuseSavedChoice ?? hasSavedForSelected;
  const visibleFields =
    selectedAuth?.mode === "custom" && !reuseSaved ? selectedAuth.requiredFields : [];

  function handleAuthChange(value: string | null) {
    if (!value) return;
    setSelectedAuthKey(value);
    setCredentials({});
    setReuseSavedChoice(null);
  }

  function handleCredentialChange(name: string, value: string) {
    setCredentials((current) => ({ ...current, [name]: value }));
  }

  async function handleConnect() {
    if (!slug || !selectedAuth || !canManage || detailsQuery.isError) return;
    const auth: IntegrationConnectAuth =
      selectedAuth.mode === "managed"
        ? { mode: "managed", scheme: selectedAuth.scheme }
        : {
            mode: "custom",
            scheme: selectedAuth.scheme,
            ...(reuseSaved ? { reuseSaved: true } : { credentials }),
          };
    try {
      const result = await connectMutation.mutateAsync({
        slug: `${CATALOG_PREFIX}${slug}`,
        auth,
      });
      if (result.alreadyConnected) {
        window.location.assign(
          `/settings/connections/${encodeURIComponent(`${CATALOG_PREFIX}${slug}`)}`,
        );
      }
    } catch {
      // The mutation error is rendered inside the dialog.
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && connectMutation.isPending) return;
        if (!nextOpen) {
          setSelectedAuthKey("");
          setCredentials({});
          setReuseSavedChoice(null);
          connectMutation.reset();
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[min(90svh,48rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{details ? `Connect ${details.name}` : "Connect app"}</DialogTitle>
          <DialogDescription>
            Connections are workspace-wide. The agent can use only supported Cogni actions.
          </DialogDescription>
        </DialogHeader>

        {detailsQuery.isLoading ? (
          <div className="space-y-3" aria-label="Loading authentication options">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : detailsQuery.isError || !details ? (
          <div role="alert" className="space-y-3 text-sm text-destructive">
            <p>
              {detailsQuery.error instanceof Error
                ? detailsQuery.error.message
                : "Toolkit details are unavailable."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void detailsQuery.refetch()}
              disabled={detailsQuery.isFetching}
            >
              {detailsQuery.isFetching ? "Retrying…" : "Retry"}
            </Button>
          </div>
        ) : details.noAuth ? (
          <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
            This toolkit needs no account connection.
          </p>
        ) : authOptions.length === 0 ? (
          <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
            This toolkit has no supported account connection method in Cogni.
          </p>
        ) : (
          <div className="space-y-4">
            {authOptions.length > 1 ? (
              <div className="space-y-1.5">
                <Label htmlFor="composio-auth-scheme">Connection method</Label>
                <Select
                  value={selectedAuth ? `${selectedAuth.mode}:${selectedAuth.scheme}` : ""}
                  onValueChange={handleAuthChange}
                >
                  <SelectTrigger id="composio-auth-scheme" className="w-full">
                    <SelectValue>
                      {selectedAuth?.mode === "managed"
                        ? `${selectedAuth.scheme} · managed sign-in`
                        : selectedAuth?.name}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {authOptions.map((option) => (
                      <SelectItem
                        key={`${option.mode}:${option.scheme}`}
                        value={`${option.mode}:${option.scheme}`}
                      >
                        {option.mode === "managed"
                          ? `${option.scheme} · managed sign-in`
                          : option.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            {selectedAuth?.authHintUrl ? (
              <p className="text-sm text-muted-foreground">
                Provider setup instructions:{" "}
                <a
                  href={selectedAuth.authHintUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  open provider guide
                </a>
              </p>
            ) : null}

            {hasSavedForSelected && selectedAuth?.mode === "custom" ? (
              <div className="flex items-start gap-3 rounded-lg bg-muted/40 p-3">
                <Checkbox
                  id="composio-reuse-auth"
                  checked={reuseSaved}
                  onCheckedChange={(checked) => setReuseSavedChoice(checked === true)}
                />
                <div className="space-y-1">
                  <Label htmlFor="composio-reuse-auth">Reuse saved workspace credentials</Label>
                  <p className="text-xs leading-5 text-muted-foreground">
                    Keep the existing workspace authentication settings.
                  </p>
                </div>
              </div>
            ) : null}

            {visibleFields.map((field) => (
              <div key={field.name} className="space-y-1.5">
                <Label htmlFor={`composio-credential-${field.name}`}>{field.displayName}</Label>
                <Input
                  id={`composio-credential-${field.name}`}
                  type={field.isSecret ? "password" : field.type === "url" ? "url" : "text"}
                  autoComplete="off"
                  value={credentials[field.name] ?? ""}
                  onChange={(event) => handleCredentialChange(field.name, event.target.value)}
                  aria-describedby={`composio-credential-help-${field.name}`}
                />
                {field.description ? (
                  <p
                    id={`composio-credential-help-${field.name}`}
                    className="text-xs leading-5 text-muted-foreground"
                  >
                    {field.description}
                  </p>
                ) : null}
              </div>
            ))}

            {selectedAuth?.mode === "custom" ? (
              <p className="text-xs leading-5 text-muted-foreground">
                Setup credentials go to the connection service. Cogni does not store their values.
              </p>
            ) : null}

            {connectMutation.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {connectMutation.error instanceof Error
                  ? connectMutation.error.message
                  : "Could not start this connection."}
              </p>
            ) : null}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            onClick={() => void handleConnect()}
            disabled={
              !canManage ||
              !details ||
              authOptions.length === 0 ||
              !selectedAuth ||
              connectMutation.isPending ||
              detailsQuery.isError ||
              detailsQuery.isFetching
            }
          >
            {connectMutation.isPending ? "Opening sign-in…" : "Continue"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
