import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { ArrowLeft } from "@/components/icons";
import {
  createWorkspaceFromWebsite,
  getOnboardingStatus,
  promoteWorkspaceStatus,
  rerunWorkspaceOnboarding,
} from "@/features/workspaces/server/workspace-lifecycle";
import {
  getAgentStudioData,
  publishAgent,
  saveAgentSettings,
  type AgentStudioData,
} from "@/features/agent/server-fn";
import { buildAgentSettingsPayload, formFromWidget } from "@/features/agent/form-types";
import { switchActiveWorkspace } from "@/features/auth/server-fn";
import {
  MAX_DOCUMENTS,
  MAX_DOCUMENT_BYTES,
  readFileAsBase64,
  resolveDocumentMimeType,
} from "@/features/onboarding-flow/client-utils";
import { BuildingStep } from "@/features/onboarding-flow/components/building-step";
import { OnboardingStepper } from "@/features/onboarding-flow/components/onboarding-stepper";
import { PublishStep } from "@/features/onboarding-flow/components/publish-step";
import { ReadyStep } from "@/features/onboarding-flow/components/ready-step";
import { StartStep } from "@/features/onboarding-flow/components/start-step";
import type {
  BuildJob,
  BuildStatus,
  OnboardingFlowState,
  OnboardingUploadFile,
  PublishStage,
  WizardStep,
} from "@/features/onboarding-flow/types";
import { normalizeHostname } from "@/features/widget/domain";
import { BRAND, type TradeVertical } from "@/lib/brand";

type InitialWizardState = {
  step: WizardStep;
  workspaceId: string | null;
  workspaceName: string | null;
  job: BuildJob | null;
};

function mapRunStatus(status: string): BuildStatus {
  if (status === "COMPLETED") return "COMPLETED";
  if (status === "FAILED") return "FAILED";
  if (status === "QUEUED") return "QUEUED";
  return "RUNNING";
}

function deriveInitialState(flowState: OnboardingFlowState, forceNew: boolean): InitialWizardState {
  const workspace = forceNew
    ? null
    : (flowState.workspaces.find((entry) => entry.latestOnboarding !== null) ??
      flowState.workspaces[0] ??
      null);
  const run = workspace?.latestOnboarding ?? null;
  if (!workspace || !run) {
    return { step: "start", workspaceId: null, workspaceName: null, job: null };
  }

  const status = mapRunStatus(run.status);
  const job: BuildJob = {
    workspaceId: workspace.id,
    workflowRunId: run.id,
    demoSlug: workspace.demoSlug ?? run.progress?.demoSlug ?? null,
    status,
    progress: run.progress,
    errorMessage: run.errorMessage,
  };

  if (status === "COMPLETED") {
    return {
      step: "ready",
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      job,
    };
  }

  return {
    step: "building",
    workspaceId: workspace.id,
    workspaceName: workspace.name,
    job,
  };
}

export function OnboardingWizard({
  flowState,
  forceNew,
}: {
  flowState: OnboardingFlowState;
  forceNew: boolean;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [initial] = useState(() => deriveInitialState(flowState, forceNew));
  const [step, setStep] = useState<WizardStep>(initial.step);
  const [workspaceId, setWorkspaceId] = useState<string | null>(initial.workspaceId);
  const [job, setJob] = useState<BuildJob | null>(initial.job);

  const [websiteUrl, setWebsiteUrl] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [tradeVertical, setTradeVertical] = useState<TradeVertical>("GENERAL_SERVICE");
  const [uploads, setUploads] = useState<OnboardingUploadFile[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isReadingFiles, setIsReadingFiles] = useState(false);
  const readingFilesRef = useRef(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [isRetrying, setIsRetrying] = useState(false);
  const [buildActionError, setBuildActionError] = useState<string | null>(null);

  const [studio, setStudio] = useState<AgentStudioData | null>(null);
  const [studioLoading, setStudioLoading] = useState(initial.step === "ready");
  const [displayName, setDisplayName] = useState("");
  const [readyError, setReadyError] = useState<string | null>(null);
  const displayNameTouchedRef = useRef(false);

  const [publishStage, setPublishStage] = useState<PublishStage>("prepare");
  const [publishError, setPublishError] = useState<string | null>(null);
  const [domainDraft, setDomainDraft] = useState("");
  const [domainError, setDomainError] = useState<string | null>(null);
  const [isAddingDomain, setIsAddingDomain] = useState(false);

  const activeJobId = job?.workflowRunId ?? null;
  const activeJobWorkspaceId = job?.workspaceId ?? null;
  const activeJobStatus = job?.status ?? null;

  useEffect(() => {
    if (step !== "building" || !activeJobId || !activeJobWorkspaceId || !activeJobStatus) return;
    if (activeJobStatus !== "QUEUED" && activeJobStatus !== "RUNNING") return;

    let cancelled = false;
    let timer: number | null = null;
    let failures = 0;

    function schedule() {
      if (cancelled) return;
      timer = window.setTimeout(() => void poll(), 2000);
    }

    async function poll() {
      try {
        const res = await getOnboardingStatus({
          data: { workspaceId: activeJobWorkspaceId!, workflowRunId: activeJobId! },
        });
        if (cancelled) return;
        failures = 0;
        const nextStatus: BuildStatus =
          res.status === "COMPLETED"
            ? "COMPLETED"
            : res.status === "FAILED"
              ? "FAILED"
              : res.status === "QUEUED"
                ? "QUEUED"
                : "RUNNING";
        setJob((prev) =>
          prev && prev.workflowRunId === activeJobId
            ? {
                ...prev,
                status: nextStatus,
                progress: res.progress ?? prev.progress,
                errorMessage: res.errorMessage,
                demoSlug: res.demoSlug ?? prev.demoSlug,
              }
            : prev,
        );
        if (nextStatus === "COMPLETED") {
          setStudioLoading(true);
          setReadyError(null);
          setStep("ready");
        }
        if (nextStatus === "COMPLETED" || nextStatus === "FAILED") return;
      } catch (error) {
        if (cancelled) return;
        failures += 1;
        if (failures >= 3) {
          setJob((prev) =>
            prev && prev.workflowRunId === activeJobId
              ? {
                  ...prev,
                  status: "ERROR",
                  errorMessage:
                    error instanceof Error ? error.message : "Lost connection to the build.",
                }
              : prev,
          );
          return;
        }
      }
      schedule();
    }

    void poll();
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [step, activeJobId, activeJobWorkspaceId, activeJobStatus]);

  useEffect(() => {
    if (step !== "ready" || !workspaceId) return;
    let cancelled = false;

    void (async () => {
      try {
        await switchActiveWorkspace({ data: { workspaceId } });
        const data = await getAgentStudioData();
        if (cancelled) return;
        setReadyError(null);
        setStudio(data);
        if (!displayNameTouchedRef.current) {
          setDisplayName(data.widget.displayName);
        }
      } catch (error) {
        if (cancelled) return;
        setReadyError(error instanceof Error ? error.message : "Could not load your agent.");
      } finally {
        if (!cancelled) setStudioLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [step, workspaceId]);

  async function handleFilesSelected(files: File[]) {
    if (readingFilesRef.current || files.length === 0) return;
    const remainingSlots = Math.max(0, MAX_DOCUMENTS - uploads.length);
    if (remainingSlots === 0) {
      toast.error("You can attach up to 3 documents.");
      return;
    }
    if (files.length > remainingSlots) {
      toast.error("You can attach up to 3 documents.");
    }

    readingFilesRef.current = true;
    setIsReadingFiles(true);
    const next: OnboardingUploadFile[] = [];
    try {
      for (const file of files.slice(0, remainingSlots)) {
        if (file.size > MAX_DOCUMENT_BYTES) {
          toast.error(`${file.name} exceeds 4 MB.`);
          continue;
        }
        const mimeType = resolveDocumentMimeType(file);
        if (!mimeType) {
          toast.error(`${file.name} is not a supported document.`);
          continue;
        }
        try {
          const base64 = await readFileAsBase64(file);
          next.push({
            id: crypto.randomUUID(),
            name: file.name,
            mimeType,
            size: file.size,
            base64,
          });
        } catch {
          toast.error(`Could not read ${file.name}.`);
        }
      }
      if (next.length > 0) {
        setUploads((prev) => [...prev, ...next].slice(0, MAX_DOCUMENTS));
      }
    } finally {
      readingFilesRef.current = false;
      setIsReadingFiles(false);
    }
  }

  function handleRemoveUpload(id: string) {
    setUploads((prev) => prev.filter((file) => file.id !== id));
  }

  async function handleCreateAgent() {
    if (isCreating || isReadingFiles) return;
    const trimmedUrl = websiteUrl.trim();
    if (!trimmedUrl) {
      setStartError("Business website is required.");
      return;
    }

    setIsCreating(true);
    setStartError(null);
    try {
      const result = await createWorkspaceFromWebsite({
        data: {
          websiteUrl: trimmedUrl,
          businessName: businessName.trim() || undefined,
          tradeVertical,
          files: uploads.map((file) => ({
            name: file.name,
            mimeType: file.mimeType,
            base64: file.base64,
          })),
        },
      });

      const nextJob: BuildJob = {
        workspaceId: result.workspaceId,
        workflowRunId: result.workflowRunId,
        demoSlug: result.demoSlug,
        status: result.mode === "inline" ? "COMPLETED" : "QUEUED",
        progress: result.progress,
        errorMessage: null,
      };

      setWorkspaceId(result.workspaceId);
      void navigate({ to: "/onboarding", search: { resume: result.workspaceId }, replace: true });
      setJob(nextJob);
      setUploads([]);
      setBuildActionError(null);
      setStudio(null);
      setDisplayName("");
      setReadyError(null);
      displayNameTouchedRef.current = false;
      if (result.mode === "inline") {
        setStudioLoading(true);
        setStep("ready");
      } else {
        setStep("building");
      }
    } catch (error) {
      setStartError(
        error instanceof Error ? error.message : "Could not start building your agent.",
      );
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRetryBuild() {
    if (!job || isRetrying) return;

    if (job.status === "ERROR") {
      setBuildActionError(null);
      setJob((prev) => (prev ? { ...prev, status: "RUNNING", errorMessage: null } : prev));
      return;
    }

    if (job.status !== "FAILED") return;

    setIsRetrying(true);
    setBuildActionError(null);
    try {
      const result = await rerunWorkspaceOnboarding({ data: { workspaceId: job.workspaceId } });
      setJob({
        workspaceId: job.workspaceId,
        workflowRunId: result.workflowRunId,
        demoSlug: job.demoSlug,
        status: result.mode === "inline" ? "COMPLETED" : "QUEUED",
        progress: result.progress,
        errorMessage: null,
      });
      if (result.mode === "inline") {
        setStudioLoading(true);
        setReadyError(null);
        setStep("ready");
      }
    } catch (error) {
      setBuildActionError(error instanceof Error ? error.message : "Could not restart the build.");
    } finally {
      setIsRetrying(false);
    }
  }

  function handleBackToStart() {
    setJob(null);
    setWorkspaceId(null);
    setStudio(null);
    setStudioLoading(false);
    setDisplayName("");
    displayNameTouchedRef.current = false;
    setBuildActionError(null);
    setStartError(null);
    setReadyError(null);
    setIsRetrying(false);
    setIsReadingFiles(false);
    readingFilesRef.current = false;
    setStep("start");
    void navigate({ to: "/onboarding", search: { new: true }, replace: true });
  }

  function handleDisplayNameChange(value: string) {
    displayNameTouchedRef.current = true;
    setDisplayName(value);
    if (readyError) setReadyError(null);
  }

  async function runPublishPipeline() {
    if (!workspaceId) return;
    setPublishError(null);
    setPublishStage("prepare");

    try {
      await switchActiveWorkspace({ data: { workspaceId } });
      let data = await getAgentStudioData();

      const trimmedName = displayName.trim();
      if (trimmedName && trimmedName !== data.widget.displayName) {
        const form = formFromWidget(data.widget);
        const saved = await saveAgentSettings({
          data: {
            ...buildAgentSettingsPayload({ ...form, displayName: trimmedName }),
            changedFields: ["displayName"],
          },
        });
        data = {
          ...data,
          widget: saved.widget,
          publication: saved.publication,
          hasEmbedDomain: saved.widget.authorizedDomains.length > 0,
          published: saved.publication.current !== null,
        };
      }
      setStudio(data);

      setPublishStage("live");
      await promoteWorkspaceStatus({ data: { workspaceId, status: "LIVE" } });
      data = {
        ...data,
        isLive: true,
        workspace: { ...data.workspace, status: "LIVE" },
      };
      setStudio(data);

      setPublishStage("publish");
      if (!data.publication.current || data.publication.hasUnpublishedChanges) {
        const published = await publishAgent();
        data = {
          ...data,
          widget: published.widget,
          publication: published.publication,
          hasEmbedDomain: published.widget.authorizedDomains.length > 0,
          published: true,
        };
      }
      data = await getAgentStudioData();
      setStudio(data);
      setPublishStage("done");
      queryClient.removeQueries({ queryKey: ["agent"] });
    } catch (error) {
      setPublishError(error instanceof Error ? error.message : "Could not publish your agent.");
    }
  }

  function handleContinueToPublish() {
    if (!workspaceId) return;
    if (studio && !displayName.trim()) {
      setReadyError("Agent name is required.");
      return;
    }
    setReadyError(null);
    setPublishError(null);
    setPublishStage("prepare");
    setStep("publish");
    void runPublishPipeline();
  }

  function handleDomainDraftChange(value: string) {
    setDomainDraft(value);
    if (domainError) setDomainError(null);
  }

  async function handleAddDomain() {
    if (!workspaceId || !studio || isAddingDomain || !domainDraft.trim()) return;
    const normalized = normalizeHostname(domainDraft);
    if (!normalized) {
      setDomainError("Enter a valid domain.");
      return;
    }
    if (studio.widget.authorizedDomains.includes(normalized)) {
      setDomainError("That domain is already authorized.");
      return;
    }

    setIsAddingDomain(true);
    setDomainError(null);
    try {
      await switchActiveWorkspace({ data: { workspaceId } });
      const form = formFromWidget(studio.widget);
      const saved = await saveAgentSettings({
        data: {
          ...buildAgentSettingsPayload(form, {
            authorizedDomains: [...studio.widget.authorizedDomains, normalized],
          }),
          changedFields: ["authorizedDomains"],
        },
      });
      setStudio((prev) =>
        prev
          ? {
              ...prev,
              widget: saved.widget,
              publication: saved.publication,
              hasEmbedDomain: saved.widget.authorizedDomains.length > 0,
              published: saved.publication.current !== null,
            }
          : prev,
      );
      setDomainDraft("");
      toast.success("Domain added.");
    } catch (error) {
      setDomainError(error instanceof Error ? error.message : "Could not add domain.");
    } finally {
      setIsAddingDomain(false);
    }
  }

  const activeWorkspaceRow =
    workspaceId !== null ? flowState.workspaces.find((ws) => ws.id === workspaceId) : undefined;
  const stats = {
    sources:
      studio?.readySourceCount ??
      job?.progress?.pagesCrawled ??
      activeWorkspaceRow?.readySourceCount ??
      0,
    qaPairs: job?.progress?.qaPairsCreated ?? activeWorkspaceRow?.qaPairCount ?? 0,
    chunks: job?.progress?.chunksIndexed ?? 0,
  };

  let stepContent: ReactNode;
  if (step === "building" && job) {
    stepContent = (
      <BuildingStep
        status={job.status}
        progress={job.progress}
        errorMessage={job.errorMessage}
        actionError={buildActionError}
        isRetrying={isRetrying}
        onRetry={() => void handleRetryBuild()}
        onBack={handleBackToStart}
      />
    );
  } else if (step === "ready" && workspaceId) {
    stepContent = (
      <ReadyStep
        stats={stats}
        displayName={displayName}
        displayNameLoading={studioLoading && !studio}
        onDisplayNameChange={handleDisplayNameChange}
        onContinue={handleContinueToPublish}
        error={readyError}
      />
    );
  } else if (step === "publish" && workspaceId) {
    stepContent = (
      <PublishStep
        stage={publishStage}
        error={publishError}
        studio={studio}
        domainDraft={domainDraft}
        domainError={domainError}
        isAddingDomain={isAddingDomain}
        onDomainDraftChange={handleDomainDraftChange}
        onAddDomain={() => void handleAddDomain()}
        onRetry={() => void runPublishPipeline()}
      />
    );
  } else {
    stepContent = (
      <StartStep
        form={{ websiteUrl, businessName, tradeVertical, uploads }}
        onWebsiteUrlChange={(value) => {
          setWebsiteUrl(value);
          if (startError) setStartError(null);
        }}
        onBusinessNameChange={setBusinessName}
        onTradeChange={setTradeVertical}
        onFilesSelected={(files) => void handleFilesSelected(files)}
        onRemoveUpload={handleRemoveUpload}
        onSubmit={() => void handleCreateAgent()}
        isSubmitting={isCreating}
        isReadingFiles={isReadingFiles}
        error={startError}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          to="/"
          className="inline-flex min-h-12 items-center gap-2.5 rounded-xl text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <CogniMascot size={42} mood="idle" />
          <span className="text-xl font-semibold tracking-tight">{BRAND.name}</span>
        </Link>
        <Link
          to="/inbox"
          reloadDocument
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-muted-foreground transition-[color,background-color,transform] duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <ArrowLeft className="size-4" />
          Workspace
        </Link>
      </header>

      <main className="mx-auto grid w-full max-w-5xl gap-8 px-4 pb-20 pt-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <div className="min-w-0">
          <div className="mb-8">
            <OnboardingStepper currentStep={step} />
          </div>
          {stepContent}
          {step === "building" && job && (job.status === "RUNNING" || job.status === "QUEUED") && (
            <button
              type="button"
              className="mt-5 min-h-11 rounded-xl px-1 text-sm font-medium text-primary transition-[opacity,transform] duration-150 ease-out hover:opacity-80 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              onClick={async () => {
                try {
                  await switchActiveWorkspace({ data: { workspaceId: job.workspaceId } });
                  queryClient.clear();
                  window.location.assign("/agent");
                } catch {
                  setBuildActionError("Could not open this workspace. Try again.");
                }
              }}
            >
              Open widget while indexing
            </button>
          )}
        </div>
        <aside className="hidden lg:block">
          <div className="sticky top-8 space-y-4 px-1 py-2">
            <CogniMascot size={44} mood="happy" />
            <p className="text-sm leading-relaxed text-foreground">
              {step === "start"
                ? "A workspace with an AI agent, shared inbox, knowledge base and dashboard."
                : step === "building"
                  ? "Your site is being turned into a working support agent."
                  : step === "ready"
                    ? "Review the name, then publish the embed."
                    : "Publish once and paste the script on your site."}
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
