import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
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
import type { AgentSettingsFieldKey } from "@/features/agent/settings-fields";
import { listWorkspaceKnowledge } from "@/features/knowledge/server-fn";
import { switchActiveWorkspace } from "@/features/auth/server-fn";
import {
  MAX_DOCUMENTS,
  MAX_DOCUMENT_BYTES,
  domainFromWebsiteUrl,
  readFileAsBase64,
  resolveDocumentMimeType,
  validateWebsiteUrl,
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

type ReviewKnowledge = Awaited<ReturnType<typeof listWorkspaceKnowledge>>;

const EMPTY_PROMPTS = ["", "", "", ""];

function mapRunStatus(status: string): BuildStatus {
  if (status === "COMPLETED") return "COMPLETED";
  if (
    status === "FAILED" ||
    status === "ERROR" ||
    status === "TERMINATED" ||
    status === "CANCELLED"
  ) {
    return "FAILED";
  }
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
  const creatingRef = useRef(false);
  const readingFilesRef = useRef(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [websiteError, setWebsiteError] = useState<string | null>(null);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);

  const [isRetrying, setIsRetrying] = useState(false);
  const [buildActionError, setBuildActionError] = useState<string | null>(null);

  const [studio, setStudio] = useState<AgentStudioData | null>(null);
  const [knowledge, setKnowledge] = useState<ReviewKnowledge | null>(null);
  const [reviewLoading, setReviewLoading] = useState(initial.step === "ready");
  const [reviewLoadError, setReviewLoadError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [starterPrompts, setStarterPrompts] = useState<string[]>(EMPTY_PROMPTS);
  const [readyError, setReadyError] = useState<string | null>(null);
  const reviewTouchedRef = useRef(false);
  const starterPromptsTouchedRef = useRef(false);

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
        const nextStatus = mapRunStatus(res.status);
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
          setReviewLoading(true);
          setReviewLoadError(null);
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

  const loadReviewData = useCallback(
    async (targetWorkspaceId: string, shouldApply: () => boolean = () => true) => {
      try {
        await switchActiveWorkspace({ data: { workspaceId: targetWorkspaceId } });
        const [data, knowledgeData] = await Promise.all([
          getAgentStudioData(),
          listWorkspaceKnowledge(),
        ]);
        if (!shouldApply()) return;
        setReviewLoadError(null);
        setReadyError(null);
        setStudio(data);
        setKnowledge(knowledgeData);
        if (!reviewTouchedRef.current) {
          setDisplayName(data.widget.displayName);
          setWelcomeMessage(data.widget.welcomeMessage);
          const prompts =
            data.widget.starterPrompts.length > 0
              ? data.widget.starterPrompts
              : data.widget.suggestions;
          setStarterPrompts(EMPTY_PROMPTS.map((_, index) => (prompts[index] ?? "").slice(0, 120)));
          starterPromptsTouchedRef.current = false;
        }
      } catch (error) {
        if (!shouldApply()) return;
        setReviewLoadError(error instanceof Error ? error.message : "Could not load your agent.");
      } finally {
        if (shouldApply()) setReviewLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (step !== "ready" || !workspaceId) return;
    let cancelled = false;

    void (async () => {
      try {
        await switchActiveWorkspace({ data: { workspaceId } });
        const [data, knowledgeData] = await Promise.all([
          getAgentStudioData(),
          listWorkspaceKnowledge(),
        ]);
        if (cancelled) return;
        setReviewLoadError(null);
        setReadyError(null);
        setStudio(data);
        setKnowledge(knowledgeData);
        if (!reviewTouchedRef.current) {
          setDisplayName(data.widget.displayName);
          setWelcomeMessage(data.widget.welcomeMessage);
          const prompts =
            data.widget.starterPrompts.length > 0
              ? data.widget.starterPrompts
              : data.widget.suggestions;
          setStarterPrompts(EMPTY_PROMPTS.map((_, index) => (prompts[index] ?? "").slice(0, 120)));
          starterPromptsTouchedRef.current = false;
        }
      } catch (error) {
        if (cancelled) return;
        setReviewLoadError(error instanceof Error ? error.message : "Could not load your agent.");
      } finally {
        if (!cancelled) setReviewLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [step, workspaceId]);

  async function handleFilesSelected(files: File[]) {
    if (readingFilesRef.current || files.length === 0) return;
    setUploadErrors([]);
    const remainingSlots = Math.max(0, MAX_DOCUMENTS - uploads.length);
    if (remainingSlots === 0) {
      setUploadErrors([`You can attach up to ${MAX_DOCUMENTS} documents.`]);
      return;
    }
    const errors: string[] = [];
    if (files.length > remainingSlots) {
      errors.push(
        `Only ${remainingSlots} more document${remainingSlots === 1 ? "" : "s"} can be added.`,
      );
    }

    readingFilesRef.current = true;
    setIsReadingFiles(true);
    const next: OnboardingUploadFile[] = [];
    const maxMb = Math.round(MAX_DOCUMENT_BYTES / (1024 * 1024));
    try {
      for (const file of files.slice(0, remainingSlots)) {
        if (file.size === 0) {
          errors.push(`${file.name} is empty.`);
          continue;
        }
        if (file.size > MAX_DOCUMENT_BYTES) {
          errors.push(`${file.name} is larger than ${maxMb} MB.`);
          continue;
        }
        const mimeType = resolveDocumentMimeType(file);
        if (!mimeType) {
          errors.push(`${file.name} isn't a PDF, DOCX or TXT file.`);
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
          errors.push(`Could not read ${file.name}.`);
        }
      }
      if (next.length > 0) {
        setUploads((prev) => [...prev, ...next].slice(0, MAX_DOCUMENTS));
      }
      if (errors.length > 0) setUploadErrors(errors);
    } finally {
      readingFilesRef.current = false;
      setIsReadingFiles(false);
    }
  }

  function handleRemoveUpload(id: string) {
    setUploadErrors([]);
    setUploads((prev) => prev.filter((file) => file.id !== id));
  }

  async function handleCreateAgent() {
    if (creatingRef.current || isCreating || isReadingFiles) return;
    const validation = validateWebsiteUrl(websiteUrl);
    if (!validation.ok) {
      setWebsiteError(validation.message);
      setStartError(null);
      return;
    }

    creatingRef.current = true;
    setWebsiteError(null);
    setStartError(null);
    setIsCreating(true);
    try {
      const result = await createWorkspaceFromWebsite({
        data: {
          websiteUrl: validation.url,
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
      setUploadErrors([]);
      setBuildActionError(null);
      setStudio(null);
      setKnowledge(null);
      setDisplayName("");
      setWelcomeMessage("");
      setStarterPrompts(EMPTY_PROMPTS);
      setReadyError(null);
      setReviewLoadError(null);
      reviewTouchedRef.current = false;
      starterPromptsTouchedRef.current = false;
      if (result.mode === "inline") {
        setReviewLoading(true);
        setStep("ready");
      } else {
        setStep("building");
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not start building your agent.";
      if (/url|website|domain|http/i.test(message)) {
        setWebsiteError(message);
      } else {
        setStartError(message);
      }
    } finally {
      creatingRef.current = false;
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
        setReviewLoading(true);
        setReviewLoadError(null);
        setReadyError(null);
        setStudio(null);
        setKnowledge(null);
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
    setKnowledge(null);
    setReviewLoading(false);
    setReviewLoadError(null);
    setDisplayName("");
    setWelcomeMessage("");
    setStarterPrompts(EMPTY_PROMPTS);
    reviewTouchedRef.current = false;
    starterPromptsTouchedRef.current = false;
    setBuildActionError(null);
    setStartError(null);
    setWebsiteError(null);
    setUploadErrors([]);
    setReadyError(null);
    setIsRetrying(false);
    setIsReadingFiles(false);
    readingFilesRef.current = false;
    setStep("start");
    void navigate({ to: "/onboarding", search: { new: true }, replace: true });
  }

  function markReviewTouched() {
    reviewTouchedRef.current = true;
    if (readyError) setReadyError(null);
  }

  function handleDisplayNameChange(value: string) {
    markReviewTouched();
    setDisplayName(value);
  }

  function handleWelcomeMessageChange(value: string) {
    markReviewTouched();
    setWelcomeMessage(value);
  }

  function handleStarterPromptChange(index: number, value: string) {
    markReviewTouched();
    starterPromptsTouchedRef.current = true;
    setStarterPrompts((prev) => {
      const next = EMPTY_PROMPTS.map((_, slot) => prev[slot] ?? "");
      next[index] = value;
      return next;
    });
  }

  async function runPublishPipeline() {
    if (!workspaceId) return;
    setPublishError(null);
    setPublishStage("prepare");

    const trimmedName = displayName.trim();
    const trimmedWelcome = welcomeMessage.trim();
    const cleanedPrompts = starterPrompts
      .map((prompt) => prompt.trim())
      .filter((prompt) => prompt.length > 0)
      .slice(0, 4);

    try {
      if (!trimmedName) throw new Error("Agent name is required.");
      if (trimmedName.length > 60) throw new Error("Agent name must be 60 characters or fewer.");
      if (!trimmedWelcome) throw new Error("Welcome message is required.");
      if (trimmedWelcome.length > 240) {
        throw new Error("Welcome message must be 240 characters or fewer.");
      }
      if (cleanedPrompts.some((prompt) => prompt.length > 120)) {
        throw new Error("Starter prompts must be 120 characters or fewer.");
      }

      await switchActiveWorkspace({ data: { workspaceId } });
      let data = await getAgentStudioData();

      const changedFields: AgentSettingsFieldKey[] = [];
      if (trimmedName !== data.widget.displayName) changedFields.push("displayName");
      if (trimmedWelcome !== data.widget.welcomeMessage) changedFields.push("welcomeMessage");
      const promptsChanged = starterPromptsTouchedRef.current;
      if (promptsChanged) changedFields.push("starterPrompts", "suggestions");

      if (changedFields.length > 0) {
        const form = formFromWidget(data.widget);
        const saved = await saveAgentSettings({
          data: {
            ...buildAgentSettingsPayload({
              ...form,
              displayName: trimmedName,
              welcomeMessage: trimmedWelcome,
              starterPrompts: promptsChanged ? cleanedPrompts : form.starterPrompts,
            }),
            changedFields,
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
    if (!studio) {
      setReadyError("Agent details are still loading.");
      return;
    }
    const trimmedName = displayName.trim();
    const trimmedWelcome = welcomeMessage.trim();
    if (!trimmedName) {
      setReadyError("Agent name is required.");
      return;
    }
    if (trimmedName.length > 60) {
      setReadyError("Agent name must be 60 characters or fewer.");
      return;
    }
    if (!trimmedWelcome) {
      setReadyError("Welcome message is required.");
      return;
    }
    if (trimmedWelcome.length > 240) {
      setReadyError("Welcome message must be 240 characters or fewer.");
      return;
    }
    if (starterPrompts.some((prompt) => prompt.trim().length > 120)) {
      setReadyError("Starter prompts must be 120 characters or fewer.");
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

  async function handleAddDomain(rawValue?: string) {
    if (!workspaceId || !studio || isAddingDomain) return;
    const sourceValue = (rawValue ?? domainDraft).trim();
    if (!sourceValue) {
      setDomainError("Enter a domain like yourcompany.com.");
      return;
    }
    const normalized = normalizeHostname(sourceValue);
    if (!normalized) {
      setDomainError("Enter a valid domain like yourcompany.com.");
      return;
    }

    const candidateDomains = [normalized];
    if (normalized.startsWith("www.")) {
      const root = normalized.slice(4);
      if (root) candidateDomains.push(root);
    } else if (normalized.includes(".") && !/^\d{1,3}(\.\d{1,3}){3}$/.test(normalized)) {
      candidateDomains.push(`www.${normalized}`);
    }
    const existingDomains = new Set(studio.widget.authorizedDomains);
    const domainsToAdd = candidateDomains.filter((domain) => !existingDomains.has(domain));
    if (domainsToAdd.length === 0) {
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
            authorizedDomains: [...studio.widget.authorizedDomains, ...domainsToAdd],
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
  const suggestedDomain = domainFromWebsiteUrl(
    studio?.workspace.websiteUrl ?? activeWorkspaceRow?.websiteUrl ?? websiteUrl,
  );
  const stats = {
    sources:
      knowledge?.totals.sources ??
      studio?.readySourceCount ??
      job?.progress?.pagesCrawled ??
      activeWorkspaceRow?.readySourceCount ??
      0,
    qaPairs:
      knowledge?.totals.qaPairs ??
      job?.progress?.qaPairsCreated ??
      activeWorkspaceRow?.qaPairCount ??
      0,
    chunks: knowledge?.totals.chunks ?? job?.progress?.chunksIndexed ?? 0,
  };

  let stepContent: ReactNode;
  if (step === "building" && job) {
    stepContent = (
      <BuildingStep
        status={job.status}
        progress={job.progress}
        errorMessage={job.errorMessage}
        actionError={buildActionError}
        warnings={job.progress?.warnings ?? []}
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
        welcomeMessage={welcomeMessage}
        starterPrompts={starterPrompts}
        loading={reviewLoading}
        loadError={reviewLoadError}
        onRetryLoad={() => {
          setReviewLoading(true);
          setReviewLoadError(null);
          void loadReviewData(workspaceId);
        }}
        onDisplayNameChange={handleDisplayNameChange}
        onWelcomeMessageChange={handleWelcomeMessageChange}
        onStarterPromptChange={handleStarterPromptChange}
        onContinue={handleContinueToPublish}
        error={readyError}
        sources={knowledge?.documents ?? []}
        qaPairs={knowledge?.qaPairs ?? []}
        warnings={job?.progress?.warnings ?? []}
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
        suggestedDomain={suggestedDomain}
        onDomainDraftChange={handleDomainDraftChange}
        onAddDomain={(value) => void handleAddDomain(value)}
        onRetry={() => void runPublishPipeline()}
      />
    );
  } else {
    stepContent = (
      <StartStep
        form={{ websiteUrl, businessName, tradeVertical, uploads }}
        onWebsiteUrlChange={(value) => {
          setWebsiteUrl(value);
          if (websiteError) setWebsiteError(null);
          if (startError) setStartError(null);
        }}
        onBusinessNameChange={(value) => {
          setBusinessName(value);
          if (startError) setStartError(null);
        }}
        onTradeChange={setTradeVertical}
        onFilesSelected={(files) => void handleFilesSelected(files)}
        onRemoveUpload={handleRemoveUpload}
        onSubmit={() => void handleCreateAgent()}
        isSubmitting={isCreating}
        isReadingFiles={isReadingFiles}
        error={startError}
        websiteError={websiteError}
        uploadErrors={uploadErrors}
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
              Open agent while indexing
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
