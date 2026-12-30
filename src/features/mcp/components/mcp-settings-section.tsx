"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { Copy, KeyRound, Loader2, Plus, Trash2, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { McpScope } from "@/features/mcp/constants";
import {
  createMcpToken,
  listMcpTokens,
  revokeMcpToken,
  type McpTokenRow,
} from "@/features/mcp/server-fn";
import { formatShortDate } from "@/features/settings/constants";

const FIELD_CLASS =
  "h-11 min-h-11 w-full rounded-lg bg-muted px-3 text-base text-foreground placeholder:text-muted-foreground sm:h-10 sm:min-h-10 sm:text-sm";
const SELECT_TRIGGER_CLASS =
  "h-11 w-full min-w-0 rounded-lg border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:h-10 sm:text-sm";
const LABEL_CLASS = "mb-1.5 block text-xs font-medium text-muted-foreground";
const SECONDARY_BUTTON_CLASS =
  "min-h-11 gap-2 bg-muted px-4 text-sm text-foreground hover:bg-accent sm:min-h-10";
const ICON_BUTTON_CLASS =
  "size-11 min-h-11 shrink-0 bg-muted text-foreground hover:bg-accent sm:size-10 sm:min-h-10";

const ACCESS_OPTIONS = [
  { value: "read", label: "Read only" },
  { value: "write", label: "Read & write" },
] as const;

type AccessValue = (typeof ACCESS_OPTIONS)[number]["value"];

function scopesForAccess(access: AccessValue): McpScope[] {
  return access === "write" ? ["read", "write"] : ["read"];
}

function buildClientConfig(endpointUrl: string, token?: string) {
  return JSON.stringify(
    {
      mcpServers: {
        cogni: {
          url: endpointUrl,
          headers: {
            Authorization: `Bearer ${token ?? "<YOUR_API_KEY>"}`,
          },
        },
      },
    },
    null,
    2,
  );
}

function scopeLabel(scopes: readonly McpScope[]) {
  return scopes.includes("write") ? "Read & write" : "Read only";
}

async function copyText(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied.`);
  } catch {
    toast.error(`Could not copy ${label.toLowerCase()}.`);
  }
}

function TokenStatusBadge({ token }: { token: McpTokenRow }) {
  if (token.active) {
    return (
      <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
        Active
      </span>
    );
  }
  return (
    <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
      {token.revokedAt ? "Revoked" : "Expired"}
    </span>
  );
}

export function McpSettingsSection() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [tokenName, setTokenName] = useState("");
  const [access, setAccess] = useState<AccessValue>("read");
  const [createdToken, setCreatedToken] = useState<{
    token: string;
    record: McpTokenRow;
  } | null>(null);
  const [tokenToRevoke, setTokenToRevoke] = useState<McpTokenRow | null>(null);

  const settingsQuery = useQuery({
    queryKey: ["settings", "mcp"],
    queryFn: () => listMcpTokens(),
    staleTime: 15_000,
  });

  const createMutation = useMutation({
    mutationFn: (input: { name: string; scopes: McpScope[] }) => createMcpToken({ data: input }),
    onSuccess: async (result) => {
      setCreatedToken({ token: result.token, record: result.record });
      setTokenName("");
      setAccess("read");
      setFormOpen(false);
      toast.success("API key created.");
      await queryClient.invalidateQueries({ queryKey: ["settings", "mcp"] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not create API key.");
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (tokenId: string) => revokeMcpToken({ data: { tokenId } }),
    onSuccess: async (_result, tokenId) => {
      setTokenToRevoke(null);
      if (createdToken?.record.id === tokenId) setCreatedToken(null);
      toast.success("API key revoked.");
      await queryClient.invalidateQueries({ queryKey: ["settings", "mcp"] });
    },
    onError: (error) => {
      setTokenToRevoke(null);
      toast.error(error instanceof Error ? error.message : "Could not revoke API key.");
    },
  });

  function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = tokenName.trim();
    if (!name || createMutation.isPending) return;
    createMutation.mutate({ name, scopes: scopesForAccess(access) });
  }

  const data = settingsQuery.data;
  const tokens = data?.tokens ?? [];
  const endpointUrl = data?.endpointUrl ?? "";
  const createdConfig = createdToken ? buildClientConfig(endpointUrl, createdToken.token) : null;

  return (
    <section aria-labelledby="settings-mcp-heading" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="settings-mcp-heading"
          className="font-display text-base font-semibold tracking-tight text-foreground"
        >
          API keys
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            to="/mcp"
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-medium text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-primary/[0.05] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
          >
            View docs
          </Link>
          <Link
            to="/guides"
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-medium text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-primary/[0.05] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
          >
            Guides
          </Link>
          {data?.canManage && !formOpen ? (
            <Button
              type="button"
              onClick={() => setFormOpen(true)}
              className="min-h-11 gap-2 px-4 text-sm sm:min-h-9"
            >
              <Plus className="size-4" aria-hidden="true" />
              Create API key
            </Button>
          ) : null}
        </div>
      </div>

      {settingsQuery.isPending && !data ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Loading API keys…
        </div>
      ) : null}

      {settingsQuery.isError && !data ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span>Could not load API keys.</span>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void settingsQuery.refetch()}
            className={SECONDARY_BUTTON_CLASS}
          >
            Try again
          </Button>
        </div>
      ) : null}

      {data && !data.canManage ? (
        <p className="text-sm text-muted-foreground">Only workspace owners can manage API keys.</p>
      ) : null}

      {data?.canManage ? (
        <>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Connection</h3>
            <div className="mt-2 flex items-center gap-2">
              <code className="min-h-11 flex-1 truncate rounded-lg bg-muted px-3 py-2.5 font-mono text-xs text-foreground">
                {endpointUrl}
              </code>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      aria-label="Copy endpoint"
                      onClick={() => void copyText(endpointUrl, "Endpoint")}
                      className={ICON_BUTTON_CLASS}
                    >
                      <Copy className="size-4" aria-hidden="true" />
                    </Button>
                  }
                />
                <TooltipContent side="top">Copy endpoint</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      aria-label="Copy client config"
                      onClick={() => void copyText(buildClientConfig(endpointUrl), "Client config")}
                      className={ICON_BUTTON_CLASS}
                    >
                      <Copy className="size-4" aria-hidden="true" />
                    </Button>
                  }
                />
                <TooltipContent side="top">Copy client config</TooltipContent>
              </Tooltip>
            </div>
          </div>

          {createdToken && createdConfig ? (
            <div className="rounded-xl bg-surface-subtle p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground">
                    API key created · {createdToken.record.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Copy this key now. It won&apos;t be shown again.
                  </p>
                </div>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Dismiss API key"
                        onClick={() => setCreatedToken(null)}
                        className="size-11 shrink-0 sm:size-9"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </Button>
                    }
                  />
                  <TooltipContent side="top">Dismiss</TooltipContent>
                </Tooltip>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-background px-3 py-2">
                <code className="min-w-0 flex-1 break-all font-mono text-xs text-foreground">
                  {createdToken.token}
                </code>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        aria-label="Copy API key"
                        onClick={() => void copyText(createdToken.token, "API key")}
                        className="size-11 shrink-0 bg-muted text-foreground hover:bg-accent sm:size-8 sm:min-h-8"
                      >
                        <Copy className="size-4" aria-hidden="true" />
                      </Button>
                    }
                  />
                  <TooltipContent side="top">Copy API key</TooltipContent>
                </Tooltip>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Client config</span>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          type="button"
                          variant="secondary"
                          size="icon"
                          aria-label="Copy client config"
                          onClick={() => void copyText(createdConfig, "Client config")}
                          className="size-11 bg-muted text-foreground hover:bg-accent sm:size-8 sm:min-h-8"
                        >
                          <Copy className="size-4" aria-hidden="true" />
                        </Button>
                      }
                    />
                    <TooltipContent side="top">Copy client config</TooltipContent>
                  </Tooltip>
                </div>
                <pre className="chat-scrollbar mt-2 max-h-56 overflow-auto rounded-lg bg-background p-3 font-mono text-xs leading-relaxed text-foreground">
                  {createdConfig}
                </pre>
              </div>
            </div>
          ) : null}

          {formOpen ? (
            <form onSubmit={handleCreateSubmit} className="rounded-xl bg-surface-subtle p-4 sm:p-5">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
                <div>
                  <Label htmlFor="mcp-token-name" className={LABEL_CLASS}>
                    Key name
                  </Label>
                  <Input
                    id="mcp-token-name"
                    value={tokenName}
                    onChange={(event) => setTokenName(event.target.value)}
                    placeholder="Claude Desktop"
                    maxLength={80}
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <Label htmlFor="mcp-token-access" className={LABEL_CLASS}>
                    Access
                  </Label>
                  <Select
                    value={access}
                    items={ACCESS_OPTIONS}
                    onValueChange={(next) => {
                      if (next === "read" || next === "write") setAccess(next);
                    }}
                  >
                    <SelectTrigger id="mcp-token-access" className={SELECT_TRIGGER_CLASS}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg bg-muted ring-0">
                      {ACCESS_OPTIONS.map((option) => (
                        <SelectItem
                          key={option.value}
                          value={option.value}
                          className="focus:bg-primary/[0.08] focus:text-foreground"
                        >
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button
                  type="submit"
                  disabled={!tokenName.trim() || createMutation.isPending}
                  className="min-h-11 gap-2 px-4 text-sm sm:min-h-10"
                >
                  {createMutation.isPending ? (
                    <Loader2
                      className="size-4 animate-spin motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  ) : (
                    <KeyRound className="size-4" aria-hidden="true" />
                  )}
                  Create API key
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={createMutation.isPending}
                  onClick={() => {
                    setFormOpen(false);
                    setTokenName("");
                    setAccess("read");
                  }}
                  className={SECONDARY_BUTTON_CLASS}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}

          <div>
            <h3 className="text-sm font-semibold text-foreground">Keys</h3>
            {tokens.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No API keys yet.</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {tokens.map((token) => (
                  <li
                    key={token.id}
                    className="flex flex-col gap-2 rounded-lg px-2 py-3 transition-[background-color] duration-150 ease-out hover:bg-primary/[0.04] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium text-foreground">
                          {token.name}
                        </span>
                        <TokenStatusBadge token={token} />
                        <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {scopeLabel(token.scopes)}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        <code className="font-mono">{token.tokenPrefix}…</code>
                        <span>Created {formatShortDate(token.createdAt)}</span>
                        <span>
                          {token.lastUsedAt
                            ? `Last used ${formatShortDate(token.lastUsedAt)}`
                            : "Never used"}
                        </span>
                      </div>
                    </div>
                    {token.active ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setTokenToRevoke(token)}
                        className="min-h-11 shrink-0 gap-1.5 self-start bg-muted px-3 text-xs text-muted-foreground hover:bg-accent hover:text-destructive sm:min-h-9 sm:self-auto"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                        Revoke
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}

      <ConfirmDialog
        open={tokenToRevoke !== null}
        onOpenChange={(open) => {
          if (!open) setTokenToRevoke(null);
        }}
        title="Revoke API key"
        description={
          tokenToRevoke
            ? `Revoke "${tokenToRevoke.name}"? Clients using this key will lose access immediately.`
            : ""
        }
        confirmLabel="Revoke"
        destructive
        pending={revokeMutation.isPending}
        onConfirm={() => {
          if (tokenToRevoke) revokeMutation.mutate(tokenToRevoke.id);
        }}
      />
    </section>
  );
}
