"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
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

const INITIAL_VISIBLE_COUNT = 48;
const VISIBLE_PAGE_SIZE = 48;
const CATALOG_PREFIX = "composio:";

function getCuratedIntegration(toolkit: ComposioCatalogToolkit) {
  return getAllIntegrations().find(
    (integration) => integration.composioToolkitSlug === toolkit.slug,
  );
}

function getCatalogDisplaySlug(toolkit: ComposioCatalogToolkit) {
  return getCuratedIntegration(toolkit)?.slug ?? `${CATALOG_PREFIX}${toolkit.slug}`;
}

function ToolkitLogo({ toolkit }: { toolkit: ComposioCatalogToolkit }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-background text-sm font-semibold text-muted-foreground">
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
  onSelectCurated,
  enabled,
}: {
  canManage: boolean;
  connectedSlugs: Set<string>;
  existingSlugs: Set<string>;
  onSelectCurated: (slug: string) => void;
  enabled: boolean;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const [selectedToolkitSlug, setSelectedToolkitSlug] = useState<string | null>(null);
  const catalogQuery = useComposioCatalog(enabled);
  const catalogItems = useMemo(() => catalogQuery.data?.items ?? [], [catalogQuery.data?.items]);
  const categories = useMemo(
    () =>
      [
        ...new Set(
          catalogItems.flatMap((item) =>
            item.categories.map((toolkitCategory) => toolkitCategory.name),
          ),
        ),
      ].sort((left, right) => left.localeCompare(right)),
    [catalogItems],
  );
  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return catalogItems.filter((item) => {
      const matchesCategory =
        category === "all" ||
        item.categories.some((toolkitCategory) => toolkitCategory.name === category);
      const matchesSearch =
        !needle ||
        [item.name, item.slug, item.description, ...item.categories.map((entry) => entry.name)]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      return matchesCategory && matchesSearch;
    });
  }, [catalogItems, category, search]);
  const visibleItems = filteredItems.slice(0, visibleCount);

  function handleCatalogAction(toolkit: ComposioCatalogToolkit) {
    const curated = getCuratedIntegration(toolkit);
    const slug = getCatalogDisplaySlug(toolkit);
    if (connectedSlugs.has(slug) || (!canManage && existingSlugs.has(slug))) {
      window.location.assign(`/settings/connections/${encodeURIComponent(slug)}`);
      return;
    }
    if (!canManage) return;
    if (curated) {
      onSelectCurated(curated.slug);
      return;
    }
    setSelectedToolkitSlug(toolkit.slug);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl space-y-1.5">
          <h3 className="text-base font-semibold tracking-tight">All integrations</h3>
          <p className="text-sm leading-6 text-muted-foreground">
            Browse {catalogQuery.data?.total.toLocaleString() ?? "2,000+"} services. Agent actions
            are available where supported.
          </p>
        </div>
        {!canManage ? (
          <p className="text-sm text-muted-foreground">
            Only workspace owners can connect toolkits.
          </p>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <div className="space-y-1.5">
          <Label htmlFor="composio-catalog-search">Search toolkits</Label>
          <Input
            id="composio-catalog-search"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setVisibleCount(INITIAL_VISIBLE_COUNT);
            }}
            placeholder="Search by app or capability"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="composio-catalog-category">Category</Label>
          <Select
            value={category}
            onValueChange={(value) => {
              setCategory(value ?? "all");
              setVisibleCount(INITIAL_VISIBLE_COUNT);
            }}
          >
            <SelectTrigger id="composio-catalog-category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {catalogQuery.isLoading ? (
        <div
          className="divide-y divide-border border-y border-border"
          aria-label="Loading Composio catalog"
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
      ) : catalogQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/40 p-4">
          <p role="alert" className="text-sm text-muted-foreground">
            {catalogQuery.error instanceof Error
              ? catalogQuery.error.message
              : "The Composio catalog is unavailable."}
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
      ) : filteredItems.length === 0 ? (
        <p className="rounded-lg bg-muted/40 p-5 text-sm text-muted-foreground">
          No toolkits match those filters.
        </p>
      ) : (
        <>
          <div className="divide-y divide-border border-y border-border">
            {visibleItems.map((toolkit) => {
              const curated = getCuratedIntegration(toolkit);
              const slug = getCatalogDisplaySlug(toolkit);
              const isConnected = connectedSlugs.has(slug);
              const hasRecord = existingSlugs.has(slug);
              const actionLabel = isConnected
                ? "Manage"
                : hasRecord
                  ? "Reconnect"
                  : !canManage
                    ? "Owner only"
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
                      {curated ? (
                        <Badge variant="secondary">Cogni actions</Badge>
                      ) : (
                        <Badge variant="outline">Connection only</Badge>
                      )}
                      {isConnected ? <Badge variant="outline">Connected</Badge> : null}
                    </div>
                    <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {toolkit.description || `${toolkit.name} toolkit from Composio.`}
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
          {visibleCount < filteredItems.length ? (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 sm:min-h-9"
                onClick={() => setVisibleCount((count) => count + VISIBLE_PAGE_SIZE)}
              >
                Show more ({filteredItems.length - visibleCount} remaining)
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
    </div>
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
          <DialogTitle>
            {details ? `Connect ${details.name}` : "Connect Composio toolkit"}
          </DialogTitle>
          <DialogDescription>
            Cogni stores provider credentials in Composio. A connection does not enable its tools
            for the agent; Cogni actions remain explicitly reviewed and allowlisted.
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
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {authOptions.map((option) => (
                      <SelectItem
                        key={`${option.mode}:${option.scheme}`}
                        value={`${option.mode}:${option.scheme}`}
                      >
                        {option.mode === "managed"
                          ? `${option.scheme} · managed by Composio`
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
                    Keep the existing Composio auth configuration for this workspace.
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
                Cogni sends these setup credentials directly to Composio and does not store their
                values in its database.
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
            {connectMutation.isPending ? "Opening Composio…" : "Continue to Composio"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
