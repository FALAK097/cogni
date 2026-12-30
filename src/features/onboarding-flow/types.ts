import type { WorkspacePlan } from "@/lib/billing/plans";

export type OnboardingStepKey =
  | "extract-brand"
  | "crawl-site"
  | "index-knowledge"
  | "synthesize-agent"
  | "finalize-demo";

export type OnboardingProgressState = {
  currentStep: OnboardingStepKey;
  stepIndex: number;
  totalSteps: number;
  label: string;
  pagesCrawled: number;
  chunksIndexed: number;
  qaPairsCreated: number;
  demoSlug: string | null;
  warnings?: string[];
  filesIndexed?: number;
};

export type OnboardingRunSummary = {
  id: string;
  status: string;
  progress: OnboardingProgressState | null;
  errorMessage: string | null;
};

export type OnboardingFlowWorkspace = {
  id: string;
  name: string;
  demoSlug: string | null;
  status: string;
  websiteUrl: string | null;
  readySourceCount: number;
  qaPairCount: number;
  plan: WorkspacePlan;
  latestOnboarding: OnboardingRunSummary | null;
};

export type OnboardingFlowState = {
  onboardingComplete: boolean;
  selfHosted: boolean;
  activeWorkspaceId: string;
  workspaces: OnboardingFlowWorkspace[];
};

export type WizardStep = "start" | "building" | "ready" | "activate" | "publish";

export type BuildStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "ERROR";

export type BuildJob = {
  workspaceId: string;
  workflowRunId: string;
  demoSlug: string | null;
  status: BuildStatus;
  progress: OnboardingProgressState | null;
  errorMessage: string | null;
};

export type PublishStage = "idle" | "prepare" | "live" | "publish" | "done";

export type OnboardingUploadFile = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  base64: string;
};
