import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { Loader2, Save, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { promoteWorkspaceStatus } from "@/features/workspaces/server/workspace-lifecycle";
import {
  getAgentStudioData,
  publishAgent,
  saveAgentSettings,
  setAgentEnabled,
  type AgentStudioData,
} from "@/features/agent/server-fn";
import {
  areAgentFormsEqual,
  buildAgentSettingsPayload,
  formFromWidget,
  validateAgentForm,
  type AgentFormState,
} from "@/features/agent/form-types";
import { AGENT_SETTINGS_FIELD_KEYS } from "@/features/agent/settings-fields";
import type { AgentSettingsInput } from "@/features/agent/schema";
import {
  AppearanceSection,
  DomainsSection,
  IdentitySection,
  VisitorIntakeSection,
} from "@/features/agent/components/sections";
import { PlaygroundPanel } from "@/features/agent/components/playground-panel";
import { EmbedPanel } from "@/features/agent/components/embed-panel";
import { SetupStrip } from "@/features/agent/components/setup-strip";
import { normalizeHostname } from "@/features/widget/domain";
import { cn } from "@/lib/utils";

export function AgentStudioPage({ initialData }: { initialData: AgentStudioData }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const queryKey = ["agent", "studio", initialData.workspace.id] as const;

  const { data } = useQuery({
    queryKey,
    queryFn: () => getAgentStudioData(),
    initialData,
  });

  const [form, setForm] = useState<AgentFormState>(() => formFromWidget(initialData.widget));
  const [baseline, setBaseline] = useState<AgentFormState>(() =>
    formFromWidget(initialData.widget),
  );
  const [domainDraft, setDomainDraft] = useState("");
  const [publishOpen, setPublishOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isGoingLive, setIsGoingLive] = useState(false);

  const dirty = useMemo(() => !areAgentFormsEqual(form, baseline), [form, baseline]);

  useEffect(() => {
    if (!dirty) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  const canManage = data.canManage;
  const workspace = data.workspace;
  const publication = data.publication;

  function applyStudioResult(
    result: Pick<AgentStudioData, "widget" | "publication">,
    resetForm: boolean,
  ) {
    queryClient.setQueryData<AgentStudioData>(queryKey, (prev) =>
      prev
        ? {
            ...prev,
            widget: result.widget,
            publication: result.publication,
            hasEmbedDomain: result.widget.authorizedDomains.length > 0,
            published: result.publication.current !== null,
          }
        : prev,
    );
    if (resetForm) {
      const next = formFromWidget(result.widget);
      setForm(next);
      setBaseline(next);
    }
  }

  function changedFieldList(nextForm: AgentFormState, currentBaseline: AgentFormState) {
    const next = buildAgentSettingsPayload(nextForm);
    const previous = buildAgentSettingsPayload(currentBaseline);
    return AGENT_SETTINGS_FIELD_KEYS.filter(
      (key) => JSON.stringify(next[key]) !== JSON.stringify(previous[key]),
    );
  }

  const saveMutation = useMutation({
    mutationFn: (payload: AgentSettingsInput) => saveAgentSettings({ data: payload }),
    onSuccess: (result) => {
      applyStudioResult(result, true);
      toast.success("Agent saved.");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not save agent.");
    },
  });

  const enabledMutation = useMutation({
    mutationFn: (enabled: boolean) => setAgentEnabled({ data: { enabled } }),
    onMutate: async (enabled: boolean) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<AgentStudioData>(queryKey);
      queryClient.setQueryData<AgentStudioData>(queryKey, (prev) =>
        prev ? { ...prev, widget: { ...prev.widget, isEnabled: enabled } } : prev,
      );
      return { previous };
    },
    onSuccess: (_result, enabled) => {
      toast.success(enabled ? "Agent enabled." : "Agent disabled.");
    },
    onError: (error, _enabled, context) => {
      if (context?.previous) {
        queryClient.setQueryData<AgentStudioData>(queryKey, context.previous);
      }
      toast.error(error instanceof Error ? error.message : "Could not update agent status.");
    },
  });

  function resolveFormForSubmit(): AgentFormState | null {
    let nextForm = form;
    const draft = publishOpen ? domainDraft.trim() : "";
    if (draft) {
      const normalized = normalizeHostname(draft);
      if (!normalized) {
        toast.error("Enter a valid domain.");
        return null;
      }
      if (!nextForm.authorizedDomains.includes(normalized)) {
        nextForm = { ...nextForm, authorizedDomains: [...nextForm.authorizedDomains, normalized] };
        setForm(nextForm);
      }
      setDomainDraft("");
    }

    const validationError = validateAgentForm(nextForm);
    if (validationError) {
      toast.error(validationError);
      return null;
    }
    return nextForm;
  }

  function handleSave() {
    if (!canManage || saveMutation.isPending || isPublishing) return;
    const nextForm = resolveFormForSubmit();
    if (!nextForm) return;
    saveMutation.mutate({
      ...buildAgentSettingsPayload(nextForm),
      changedFields: changedFieldList(nextForm, baseline),
    });
  }

  async function handlePublish() {
    if (!canManage || isPublishing || saveMutation.isPending) return;
    const nextForm = resolveFormForSubmit();
    if (!nextForm) return;
    const needsSave = !areAgentFormsEqual(nextForm, baseline);

    setIsPublishing(true);
    try {
      if (needsSave) {
        const saved = await saveAgentSettings({
          data: {
            ...buildAgentSettingsPayload(nextForm),
            changedFields: changedFieldList(nextForm, baseline),
          },
        });
        applyStudioResult(saved, true);
      }
      const result = await publishAgent();
      applyStudioResult(result, false);
      toast.success(`Published v${result.version}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not publish agent.");
    } finally {
      setIsPublishing(false);
    }
  }

  async function handleGoLive() {
    if (!canManage || isGoingLive) return;
    setIsGoingLive(true);
    try {
      await promoteWorkspaceStatus({ data: { workspaceId: workspace.id, status: "LIVE" } });
      queryClient.setQueryData<AgentStudioData>(queryKey, (prev) =>
        prev ? { ...prev, isLive: true, workspace: { ...prev.workspace, status: "LIVE" } } : prev,
      );
      await queryClient.invalidateQueries({ queryKey });
      await router.invalidate();
      toast.success("Workspace activated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not activate workspace.");
    } finally {
      setIsGoingLive(false);
    }
  }

  function handleAddDomain() {
    const normalized = normalizeHostname(domainDraft);
    if (!normalized) {
      toast.error("Enter a valid domain.");
      return;
    }
    setForm((prev) =>
      prev.authorizedDomains.includes(normalized)
        ? prev
        : { ...prev, authorizedDomains: [...prev.authorizedDomains, normalized] },
    );
    setDomainDraft("");
  }

  function handleRemoveDomain(domain: string) {
    setForm((prev) => ({
      ...prev,
      authorizedDomains: prev.authorizedDomains.filter((item) => item !== domain),
    }));
  }

  const statusLabel =
    workspace.status === "LIVE" ? "Live" : workspace.status === "PAUSED" ? "Paused" : "Setup";

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8 sm:py-8">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <ClientAvatar
              seed={workspace.slug}
              imageUrl={workspace.logo}
              alt={workspace.name}
              size={36}
              variant="bauhaus"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
                  Widget
                </h1>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                    workspace.status === "LIVE"
                      ? "bg-success-muted text-success"
                      : workspace.status === "PAUSED"
                        ? "bg-muted text-muted-foreground"
                        : "bg-accent text-foreground",
                  )}
                >
                  {statusLabel}
                </span>
              </div>
              <div className="mt-0.5 truncate text-xs text-muted-foreground">{workspace.name}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {publication.current && (
              <span className="inline-flex min-h-7 items-center rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium text-primary tabular-nums">
                Published v{publication.current.version}
              </span>
            )}
            {publication.hasUnpublishedChanges && (
              <span className="inline-flex min-h-7 items-center rounded-full bg-tag-bg px-2.5 py-0.5 text-[11px] font-medium text-tag-fg">
                Unpublished changes
              </span>
            )}
            {dirty && (
              <span className="inline-flex min-h-7 items-center rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                Unsaved changes
              </span>
            )}
            {!canManage && (
              <span className="inline-flex min-h-7 items-center rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                Read only
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {canManage && (
              <div className="flex min-h-11 items-center gap-2 rounded-full bg-muted px-3.5 sm:min-h-9">
                <span className="text-xs font-medium text-muted-foreground">Enabled</span>
                <Switch
                  checked={data.widget.isEnabled}
                  disabled={enabledMutation.isPending}
                  aria-label="Agent enabled"
                  onCheckedChange={(checked) => enabledMutation.mutate(checked)}
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={!canManage || !dirty || saveMutation.isPending || isPublishing}
              onClick={handleSave}
              className="min-h-11 gap-2 rounded-full px-4 transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-9"
            >
              {saveMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Save
            </Button>
            <Button
              type="button"
              disabled={!canManage || isPublishing || saveMutation.isPending}
              onClick={() => setPublishOpen(true)}
              className="min-h-11 gap-2 rounded-full px-4 transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-9"
            >
              {isPublishing && <Loader2 className="size-4 animate-spin" />}
              Publish
            </Button>
          </div>
        </div>
      </header>

      <SetupStrip
        readySourceCount={data.readySourceCount}
        published={Boolean(publication.current)}
        publishedVersion={publication.current?.version ?? null}
        hasUnpublishedChanges={publication.hasUnpublishedChanges}
        hasEmbedDomain={data.hasEmbedDomain}
        isLive={data.isLive}
        canPublish={canManage}
        publishing={isPublishing || saveMutation.isPending}
        onPublish={() => setPublishOpen(true)}
        canGoLive={canManage}
        goingLive={isGoingLive}
        onGoLive={() => void handleGoLive()}
        onOpenDomains={() => setPublishOpen(true)}
      />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            handleSave();
          }}
          className="min-w-0"
        >
          <Tabs defaultValue="appearance" className="gap-4">
            <TabsList className="group-data-[orientation=horizontal]/tabs:h-auto w-fit max-w-full gap-0.5 overflow-x-auto rounded-full bg-muted p-1">
              {(
                [
                  ["appearance", "Appearance"],
                  ["agent", "Agent"],
                  ["behavior", "Behavior"],
                ] as const
              ).map(([value, label]) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="h-auto min-h-11 flex-none rounded-full px-3.5 py-0 text-sm font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] data-active:bg-background data-active:text-foreground sm:min-h-8 sm:text-xs group-data-[variant=default]/tabs-list:data-active:shadow-none"
                >
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="appearance">
              <AppearanceSection form={form} setForm={setForm} canManage={canManage} />
            </TabsContent>
            <TabsContent value="agent">
              <IdentitySection form={form} setForm={setForm} canManage={canManage} />
            </TabsContent>
            <TabsContent value="behavior">
              <VisitorIntakeSection form={form} setForm={setForm} canManage={canManage} />
            </TabsContent>
          </Tabs>
        </form>
        <aside className="min-w-0 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto">
          <PlaygroundPanel
            publicKey={data.publicKey}
            widget={form}
            workspace={workspace}
            hasUnpublishedChanges={dirty || publication.hasUnpublishedChanges}
          />
        </aside>
      </div>
      <Dialog
        open={publishOpen}
        onOpenChange={(open) => {
          if (!open) setDomainDraft("");
          setPublishOpen(open);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-h-[90dvh] gap-5 overflow-y-auto sm:max-w-xl"
        >
          <div className="flex items-start justify-between gap-3 pr-0">
            <div className="space-y-1.5">
              <DialogTitle>Publish widget</DialogTitle>
              <DialogDescription>Publish to update the live widget.</DialogDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close publish dialog"
              onClick={() => {
                setDomainDraft("");
                setPublishOpen(false);
              }}
              className="size-11 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground sm:size-9"
            >
              <X className="size-4" />
            </Button>
          </div>
          <DomainsSection
            form={form}
            canManage={canManage && !isPublishing}
            domainDraft={domainDraft}
            onDomainDraftChange={setDomainDraft}
            onAddDomain={handleAddDomain}
            onRemoveDomain={handleRemoveDomain}
          />
          <EmbedPanel
            appHost={data.appHost}
            publicKey={data.publicKey}
            currentVersion={publication.current?.version ?? null}
            domains={data.widget.authorizedDomains}
            enabled={data.widget.isEnabled}
          />
          {canManage && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={handleSave}
                disabled={isPublishing || saveMutation.isPending || (!dirty && !domainDraft.trim())}
                className="min-h-11 rounded-full px-4 text-sm sm:min-h-9"
              >
                {saveMutation.isPending && <Loader2 className="size-4 animate-spin" />}
                {saveMutation.isPending ? "Saving…" : "Save without publishing"}
              </Button>
              <Button
                type="button"
                disabled={
                  isPublishing ||
                  saveMutation.isPending ||
                  (!!publication.current &&
                    !dirty &&
                    !publication.hasUnpublishedChanges &&
                    !domainDraft.trim())
                }
                onClick={() => void handlePublish()}
                className="min-h-11 rounded-full px-5 text-sm sm:min-h-9"
              >
                {isPublishing && <Loader2 className="size-4 animate-spin" />}
                {isPublishing ? "Publishing…" : "Publish changes"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
