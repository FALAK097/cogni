import { TRADE_VERTICALS, type TradeVertical } from "@/lib/brand";

import type { OnboardingStepKey, PublishStage, WizardStep } from "./types";

export const TRADE_LABELS: Record<TradeVertical, string> = {
  ROOFING: "Roofing",
  HVAC: "HVAC",
  PLUMBING: "Plumbing",
  ELECTRICAL: "Electrical",
  GENERAL_SERVICE: "General service",
};

export const TRADE_OPTIONS = TRADE_VERTICALS.map((value) => ({
  value,
  label: TRADE_LABELS[value],
}));

export const WIZARD_STEPS: { id: WizardStep; label: string }[] = [
  { id: "start", label: "Business" },
  { id: "building", label: "Build" },
  { id: "ready", label: "Review" },
  { id: "activate", label: "Activate" },
  { id: "publish", label: "Publish" },
];

export const BUILD_STEPS: { id: OnboardingStepKey; label: string }[] = [
  { id: "extract-brand", label: "Reading your brand" },
  { id: "crawl-site", label: "Crawling site pages" },
  { id: "index-knowledge", label: "Indexing knowledge" },
  { id: "synthesize-agent", label: "Configuring Spark" },
  { id: "finalize-demo", label: "Finalizing workspace" },
];

export const PUBLISH_STEPS: {
  id: Exclude<PublishStage, "done">;
  label: string;
  activeLabel: string;
}[] = [
  { id: "prepare", label: "Prepare workspace", activeLabel: "Preparing workspace" },
  { id: "live", label: "Activate workspace", activeLabel: "Activating workspace" },
  { id: "publish", label: "Publish Spark", activeLabel: "Publishing Spark" },
];
