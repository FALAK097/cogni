"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Check, Copy, Loader2, Plus, Plug, Send, Trash2, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  createWebhook,
  deleteWebhook,
  testWebhook,
  updateWebhook,
} from "@/features/integrations/actions/server-fn";
import { WEBHOOK_EVENTS, type WebhookEvent } from "@/features/integrations/actions/webhook-events";
import { cn } from "@/lib/utils";

export type WebhookItem = {
  id: string;
  url: string;
  events: string[];
  enabled: boolean;
  lastStatus: number | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
};

type WebhooksData = {
  isOwner: boolean;
  webhooks: WebhookItem[];
};

type UpdateWebhookInput = {
  id: string;
  url?: string;
  events?: WebhookEvent[];
  enabled?: boolean;
};

export function WebhooksSection({
  webhooks,
  isOwner,
  embedded = false,
  className,
}: {
  webhooks: WebhookItem[];
  isOwner: boolean;
  embedded?: boolean;
  className?: string;
}) {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<WebhookEvent[]>(["lead.created"]);
  const [newSecret, setNewSecret] = useState<{ secret: string; url: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<WebhookItem | null>(null);

  const createMutation = useMutation({
    mutationFn: (input: { url: string; events: WebhookEvent[] }) => createWebhook({ data: input }),
    onSuccess: async (result) => {
      setNewSecret({ secret: result.secret, url: result.webhook.url });
      setUrl("");
      setSelectedEvents(["lead.created"]);
      setFormOpen(false);
      toast.success("Webhook created.");
      await queryClient.invalidateQueries({ queryKey: ["integrations", "webhooks"] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not create webhook.");
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateWebhookInput) => updateWebhook({ data: input }),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["integrations", "webhooks"] });
      const previous = queryClient.getQueryData<WebhooksData>(["integrations", "webhooks"]);
      queryClient.setQueryData<WebhooksData>(["integrations", "webhooks"], (current) => {
        if (!current) return current;
        return {
          ...current,
          webhooks: current.webhooks.map((webhook) =>
            webhook.id === input.id
              ? {
                  ...webhook,
                  enabled: input.enabled ?? webhook.enabled,
                  url: input.url ?? webhook.url,
                  events: input.events ?? webhook.events,
                }
              : webhook,
          ),
        };
      });
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["integrations", "webhooks"], context.previous);
      }
      toast.error(error instanceof Error ? error.message : "Could not update webhook.");
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ["integrations", "webhooks"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteWebhook({ data: { id } }),
    onSuccess: async () => {
      toast.success("Webhook deleted.");
      await queryClient.invalidateQueries({ queryKey: ["integrations", "webhooks"] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not delete webhook.");
    },
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => testWebhook({ data: { id } }),
    onSuccess: async (result) => {
      if (result.ok) {
        toast.success(`Test delivered (${result.status ?? 200}).`);
      } else {
        toast.error(result.error ?? "Webhook test failed.");
      }
      await queryClient.invalidateQueries({ queryKey: ["integrations", "webhooks"] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Webhook test failed.");
    },
  });

  const anyPending = updateMutation.isPending || deleteMutation.isPending || testMutation.isPending;
  const updatingId = updateMutation.isPending ? updateMutation.variables?.id : null;
  const deletingId = deleteMutation.isPending ? deleteMutation.variables : null;
  const testingId = testMutation.isPending ? testMutation.variables : null;

  function toggleEvent(event: WebhookEvent) {
    setSelectedEvents((current) =>
      current.includes(event) ? current.filter((entry) => entry !== event) : [...current, event],
    );
  }

  async function handleCopySecret(secret: string) {
    try {
      await navigator.clipboard.writeText(secret);
      toast.success("Signing secret copied.");
    } catch {
      toast.error("Could not copy signing secret.");
    }
  }

  return (
    <section
      className={cn(embedded ? undefined : "mt-8", className)}
      aria-labelledby="webhooks-heading"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="webhooks-heading"
          className="font-display text-base font-semibold tracking-tight text-foreground"
        >
          Custom webhooks
        </h2>
        <Button
          type="button"
          variant="ghost"
          aria-expanded={formOpen}
          aria-controls="webhook-form"
          disabled={!isOwner || formOpen}
          onClick={() => setFormOpen(true)}
          className="min-h-11 gap-1.5 bg-muted px-3.5 text-xs font-medium text-foreground hover:bg-primary/[0.05] sm:min-h-9"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          Add webhook
        </Button>
      </div>

      {formOpen && (
        <form
          id="webhook-form"
          aria-busy={createMutation.isPending || undefined}
          onSubmit={(event) => {
            event.preventDefault();
            if (selectedEvents.length === 0) {
              toast.error("Choose at least one event.");
              return;
            }
            createMutation.mutate({ url: url.trim(), events: selectedEvents });
          }}
          className="mt-3 space-y-3 rounded-2xl bg-surface-subtle p-4"
        >
          <div>
            <Label
              htmlFor="webhook-url"
              className="mb-1.5 text-xs font-medium text-muted-foreground"
            >
              Endpoint URL
            </Label>
            <Input
              id="webhook-url"
              type="url"
              required
              autoComplete="url"
              placeholder="https://example.com/webhooks/cogni"
              disabled={createMutation.isPending}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              className="h-11 min-h-11 w-full rounded-xl bg-muted px-3.5 text-base sm:h-10 sm:min-h-10 sm:text-sm"
            />
          </div>
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-1.5 text-xs font-medium text-muted-foreground">Events</legend>
            <div className="flex w-fit flex-wrap items-center gap-1 rounded-xl bg-muted p-1">
              {WEBHOOK_EVENTS.map((event) => {
                const selected = selectedEvents.includes(event);
                return (
                  <Button
                    key={event}
                    type="button"
                    variant="ghost"
                    aria-pressed={selected}
                    disabled={createMutation.isPending}
                    onClick={() => toggleEvent(event)}
                    className={cn(
                      "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-medium sm:min-h-9",
                      selected
                        ? "bg-background text-foreground hover:bg-background"
                        : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                    )}
                  >
                    {selected && <Check className="size-3.5" aria-hidden="true" />}
                    {event}
                  </Button>
                );
              })}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={createMutation.isPending}
              onClick={() => {
                setFormOpen(false);
                setUrl("");
                setSelectedEvents(["lead.created"]);
              }}
              className="min-h-11 px-3 text-xs font-medium text-muted-foreground hover:bg-primary/[0.05] hover:text-foreground sm:min-h-9"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || !url.trim()}
              className="min-h-11 gap-1.5 px-4 text-xs font-medium sm:min-h-9"
            >
              {createMutation.isPending && (
                <Loader2
                  className="size-3.5 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              )}
              Create
            </Button>
          </div>
        </form>
      )}

      {newSecret && (
        <div className="mt-3 rounded-2xl bg-surface-subtle p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Signing secret</span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => void handleCopySecret(newSecret.secret)}
                className="min-h-11 gap-1.5 bg-muted px-3 text-xs font-medium text-foreground hover:bg-primary/[0.05] sm:min-h-9"
              >
                <Copy className="size-3.5" aria-hidden="true" />
                Copy
              </Button>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Dismiss signing secret"
                      onClick={() => setNewSecret(null)}
                      className="size-11 text-muted-foreground hover:bg-primary/[0.05] hover:text-foreground sm:size-9"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  }
                />
                <TooltipContent side="top">Dismiss signing secret</TooltipContent>
              </Tooltip>
            </div>
          </div>
          <div className="mt-1 truncate text-xs text-muted-foreground" title={newSecret.url}>
            {newSecret.url}
          </div>
          <code className="mt-2 block font-mono text-xs break-all text-foreground select-all">
            {newSecret.secret}
          </code>
        </div>
      )}

      <div className="mt-2 space-y-0.5">
        {webhooks.length === 0 ? (
          <EmptyState
            mode="inline"
            icon={Plug}
            title="No webhooks yet."
            className="rounded-2xl bg-surface-subtle"
          >
            {isOwner && !formOpen && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setFormOpen(true)}
                className="min-h-11 gap-1.5 px-3.5 text-xs font-medium sm:min-h-9"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Add webhook
              </Button>
            )}
          </EmptyState>
        ) : (
          webhooks.map((webhook) => {
            const isTesting = testingId === webhook.id;
            const isUpdating = updatingId === webhook.id;
            const isDeleting = deletingId === webhook.id;
            const deliveryOk =
              webhook.lastStatus !== null && webhook.lastStatus >= 200 && webhook.lastStatus < 300;

            return (
              <div
                key={webhook.id}
                className="flex flex-col gap-2.5 rounded-2xl px-3 py-3 transition-[background-color] duration-150 ease-out hover:bg-primary/[0.05] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="truncate text-sm font-medium text-foreground" title={webhook.url}>
                    {webhook.url}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {webhook.events.map((event) => (
                      <span
                        key={event}
                        className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                      >
                        {event}
                      </span>
                    ))}
                    {webhook.lastStatus !== null && webhook.lastStatus > 0 && (
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums",
                          deliveryOk
                            ? "bg-success-muted text-[#0b6f6b]"
                            : "bg-destructive/10 text-[#b23a33]",
                        )}
                      >
                        {webhook.lastStatus}
                      </span>
                    )}
                    {webhook.lastError && (
                      <span className="min-w-0 max-w-full truncate text-[11px] text-destructive">
                        {webhook.lastError}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
                  <Switch
                    aria-label={`Enable webhook ${webhook.url}`}
                    className="after:-inset-y-[13px]"
                    checked={webhook.enabled}
                    disabled={!isOwner || anyPending}
                    onCheckedChange={(checked) =>
                      updateMutation.mutate({ id: webhook.id, enabled: checked })
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={!isOwner || anyPending}
                    onClick={() => testMutation.mutate(webhook.id)}
                    className="min-h-11 gap-1.5 px-2.5 text-xs font-medium text-muted-foreground hover:bg-primary/[0.05] hover:text-foreground sm:min-h-9"
                  >
                    {isTesting ? (
                      <Loader2
                        className="size-3.5 animate-spin motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                    ) : (
                      <Send className="size-3.5" aria-hidden="true" />
                    )}
                    Test
                  </Button>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete webhook ${webhook.url}`}
                          disabled={!isOwner || anyPending}
                          onClick={() => setConfirmDelete(webhook)}
                          className="size-11 text-muted-foreground hover:bg-primary/[0.05] hover:text-destructive sm:size-9"
                        >
                          {isDeleting ? (
                            <Loader2
                              className="size-4 animate-spin motion-reduce:animate-none"
                              aria-hidden="true"
                            />
                          ) : (
                            <Trash2 className="size-4" aria-hidden="true" />
                          )}
                        </Button>
                      }
                    />
                    <TooltipContent side="top">Delete webhook</TooltipContent>
                  </Tooltip>
                  {isUpdating && (
                    <Loader2
                      className="size-3.5 animate-spin text-muted-foreground motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
      <ConfirmDialog
        open={confirmDelete !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDelete(null);
        }}
        title="Delete this webhook?"
        description={
          confirmDelete
            ? `${confirmDelete.url} will stop receiving events.`
            : "This endpoint will stop receiving events."
        }
        confirmLabel="Delete"
        destructive
        pending={deleteMutation.isPending}
        onConfirm={() => {
          if (!confirmDelete) return;
          deleteMutation.mutate(confirmDelete.id, {
            onSettled: () => setConfirmDelete(null),
          });
        }}
      />
    </section>
  );
}
