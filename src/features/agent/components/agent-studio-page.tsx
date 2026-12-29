import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import {
  Bot,
  Code,
  Loader2,
  Save,
  Sliders,
  Sparkles,
  Users,
  X,
  type Hugeicon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
  BehaviorSection,
  DomainsSection,
  IdentitySection,
  SectionHeader,
  VisitorIntakeSection,
} from "@/features/agent/components/sections";
import { PlaygroundPanel } from "@/features/agent/components/playground-panel";
import { EmbedPanel } from "@/features/agent/components/embed-panel";
import { SetupStrip } from "@/features/agent/components/setup-strip";
import { normalizeHostname } from "@/features/widget/domain";
import { cn } from "@/lib/utils";

const STUDIO_SECTIONS: readonly {
  key: "general" | "appearance" | "behavior" | "intake" | "install";
  label: string;
  icon: Hugeicon;
}[] = [
  { key: "general", label: "General", icon: Bot },
  { key: "appearance", label: "Appearance", icon: Sparkles },
  { key: "behavior", label: "Behavior", icon: Sliders },
  { key: "intake", label: "Visitor intake", icon: Users },
  { key: "install", label: "Install & deploy", icon: Code },
];

type SectionKey = (typeof STUDIO_SECTIONS)[number]["key"];
type StudioView = "settings" | "preview";

function SectionNav({
  activeSection,
  onSelect,
  orientation,
  className,
}: {
  activeSection: SectionKey;
  onSelect: (section: SectionKey) => void;
  orientation: "vertical" | "horizontal";
  className?: string;
}) {
  const vertical = orientation === "vertical";
  const buttons = STUDIO_SECTIONS.map((section) => {
    const Icon = section.icon;
    const active = activeSection === section.key;
    return (
      <li key={section.key} className={vertical ? undefined : "shrink-0"}>
        <button
          type="button"
          aria-current={active ? "true" : undefined}
          onClick={() => onSelect(section.key)}
          className={cn(
            "flex min-h-11 items-center gap-2 rounded-xl text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
            vertical ? "w-full px-3 text-left" : "min-h-11 px-3",
            !vertical && "rounded-lg",
            active
              ? vertical
                ? "bg-muted text-foreground"
                : "bg-background text-foreground"
              : cn("text-muted-foreground hover:text-foreground", vertical && "hover:bg-muted/60"),
          )}
        >
          <Icon className="size-4 shrink-0" />
          <span className={vertical ? "min-w-0 flex-1 truncate" : undefined}>{section.label}</span>
        </button>
      </li>
    );
  });

  if (!vertical) {
    return (
      <nav aria-label="Widget sections" className={cn("mb-5 lg:hidden", className)}>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <ul className="flex w-max gap-1 rounded-xl bg-muted p-1">{buttons}</ul>
        </div>
      </nav>
    );
  }

  return (
    <nav aria-label="Widget sections" className={cn("min-w-0", className)}>
      <ul className="sticky top-[88px] space-y-1">{buttons}</ul>
    </nav>
  );
}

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
  const [activeSection, setActiveSection] = useState<SectionKey>("general");
  const [smallView, setSmallView] = useState<StudioView>("settings");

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
      toast.success("Spark saved.");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not save Spark.");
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
      toast.success(enabled ? "Spark enabled." : "Spark disabled.");
    },
    onError: (error, _enabled, context) => {
      if (context?.previous) {
        queryClient.setQueryData<AgentStudioData>(queryKey, context.previous);
      }
      toast.error(error instanceof Error ? error.message : "Could not update Spark status.");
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
      toast.error(error instanceof Error ? error.message : "Could not publish Spark.");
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

  function openInstall() {
    setActiveSection("install");
    setSmallView("settings");
  }

  const statusLabel =
    workspace.status === "LIVE" ? "Live" : workspace.status === "PAUSED" ? "Paused" : "Setup";
  const sectionProps = { form, setForm, canManage };
  const busy = saveMutation.isPending || isPublishing;

  return (
    <div className="mx-auto max-w-[1380px] px-4 pb-12 sm:px-6 lg:px-8">
      <header className="sticky top-0 z-30 -mx-4 bg-background px-4 pt-5 pb-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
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
                      ? "bg-success-muted text-[#0b6f6b]"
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

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:justify-end">
            <div className="flex flex-wrap items-center gap-1.5">
              {publication.current && (
                <span className="inline-flex min-h-7 items-center rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium text-foreground tabular-nums">
                  Published v{publication.current.version}
                </span>
              )}
              {publication.hasUnpublishedChanges && (
                <span className="inline-flex min-h-7 items-center rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Unpublished changes
                </span>
              )}
              {dirty && (
                <span className="inline-flex min-h-7 items-center rounded-full bg-tag-bg px-2.5 py-0.5 text-[11px] font-medium text-tag-fg">
                  Unsaved changes
                </span>
              )}
              {!canManage && (
                <span className="inline-flex min-h-7 items-center rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Read only
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex min-h-11 items-center gap-2 rounded-full bg-muted px-3.5 sm:min-h-9">
                <span className="text-xs font-medium text-muted-foreground">Enabled</span>
                <Switch
                  checked={data.widget.isEnabled}
                  disabled={!canManage || enabledMutation.isPending}
                  aria-label="Spark enabled"
                  onCheckedChange={(checked) => enabledMutation.mutate(checked)}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={!canManage || !dirty || busy}
                onClick={handleSave}
                className="min-h-11 gap-2 rounded-full px-4 transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9"
              >
                {saveMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Save className="size-4" />
                )}
                Save
              </Button>
              <Button
                type="button"
                disabled={!canManage || busy}
                onClick={() => setPublishOpen(true)}
                className="min-h-11 gap-2 rounded-full px-4 transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9"
              >
                {isPublishing && (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                )}
                Publish
              </Button>
            </div>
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
        publishing={busy}
        onPublish={() => setPublishOpen(true)}
        canGoLive={canManage}
        goingLive={isGoingLive}
        onGoLive={() => void handleGoLive()}
        onOpenDomains={openInstall}
      />

      <div className="mt-4 xl:hidden">
        <fieldset
          aria-label="Studio view"
          className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
        >
          {(
            [
              ["settings", "Settings"],
              ["preview", "Preview"],
            ] as const
          ).map(([value, label]) => {
            const active = smallView === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setSmallView(value)}
                className={cn(
                  "min-h-11 rounded-lg px-3 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
                  active
                    ? "bg-background text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            );
          })}
        </fieldset>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[208px_minmax(0,1fr)] xl:grid-cols-[208px_minmax(0,1fr)_minmax(360px,400px)] xl:gap-8">
        <SectionNav
          orientation="vertical"
          activeSection={activeSection}
          onSelect={setActiveSection}
          className={cn(smallView === "preview" ? "hidden xl:block" : "hidden lg:block")}
        />

        <div className={cn("min-w-0", smallView === "preview" && "hidden xl:block")}>
          <SectionNav
            orientation="horizontal"
            activeSection={activeSection}
            onSelect={setActiveSection}
          />

          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleSave();
            }}
            className="min-w-0 max-w-[680px]"
          >
            {activeSection === "general" && <IdentitySection {...sectionProps} />}
            {activeSection === "appearance" && <AppearanceSection {...sectionProps} />}
            {activeSection === "behavior" && <BehaviorSection {...sectionProps} />}
            {activeSection === "intake" && <VisitorIntakeSection {...sectionProps} />}
            {activeSection === "install" && (
              <section aria-labelledby="agent-install-heading" className="space-y-8">
                <SectionHeader
                  id="agent-install-heading"
                  title="Install & deploy"
                  description="Authorize domains and embed the widget."
                />
                <DomainsSection
                  form={form}
                  canManage={canManage}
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
              </section>
            )}
          </form>
        </div>

        <aside
          className={cn(
            "min-w-0 lg:col-span-2 xl:col-span-1",
            smallView === "settings" ? "hidden xl:block" : "block",
          )}
        >
          <div className="mx-auto w-full max-w-[520px] xl:sticky xl:top-[88px] xl:mx-0 xl:max-w-none">
            <PlaygroundPanel
              publicKey={data.publicKey}
              widget={form}
              workspace={workspace}
              hasUnpublishedChanges={dirty || publication.hasUnpublishedChanges}
              publishedVersion={publication.current?.version ?? null}
              className="h-[65dvh] min-h-[440px] max-h-[660px] xl:h-[calc(100dvh-11rem)] xl:min-h-[460px] xl:max-h-[860px]"
            />
          </div>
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
            <Tooltip>
              <TooltipTrigger
                render={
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
                }
              />
              <TooltipContent side="top">Close publish dialog</TooltipContent>
            </Tooltip>
          </div>
          <DomainsSection
            form={form}
            canManage={canManage && !isPublishing}
            domainDraft={domainDraft}
            onDomainDraftChange={setDomainDraft}
            onAddDomain={handleAddDomain}
            onRemoveDomain={handleRemoveDomain}
            idPrefix="publish-"
          />
          <EmbedPanel
            appHost={data.appHost}
            publicKey={data.publicKey}
            currentVersion={publication.current?.version ?? null}
            domains={data.widget.authorizedDomains}
            enabled={data.widget.isEnabled}
            idPrefix="publish-"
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
                {saveMutation.isPending && (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                )}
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
                {isPublishing && (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                )}
                {isPublishing ? "Publishing…" : "Publish changes"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
