import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  Dot,
  Loader2,
  RefreshCw,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { BUILD_STEPS } from "@/features/onboarding-flow/constants";
import type { BuildStatus, OnboardingProgressState } from "@/features/onboarding-flow/types";
import { cn } from "@/lib/utils";

function computePercent(
  progress: OnboardingProgressState | null,
  status: BuildStatus,
): number | undefined {
  if (status === "COMPLETED") return 100;
  if (!progress || progress.totalSteps <= 0) return undefined;
  const total = Math.max(1, progress.totalSteps);
  const ratio = Math.min(1, Math.max(0, (progress.stepIndex - 1) / total));
  return Math.round(ratio * 100);
}

export function BuildingStep({
  status,
  progress,
  errorMessage,
  actionError,
  warnings = [],
  isRetrying,
  onRetry,
  onBack,
}: {
  status: BuildStatus;
  progress: OnboardingProgressState | null;
  errorMessage: string | null;
  actionError: string | null;
  warnings?: string[];
  isRetrying: boolean;
  onRetry: () => void;
  onBack: () => void;
}) {
  const isFailed = status === "FAILED" || status === "ERROR";
  const isComplete = status === "COMPLETED";
  const activeIndex = isComplete
    ? BUILD_STEPS.length
    : progress
      ? Math.min(BUILD_STEPS.length - 1, Math.max(0, progress.stepIndex - 1))
      : 0;
  const failedIndex = isFailed ? activeIndex : -1;
  const percent = computePercent(progress, status);

  const heading = isComplete ? "Spark ready" : isFailed ? "Build stopped" : "Building Spark";
  const liveLabel = isComplete
    ? "Spark ready"
    : isFailed
      ? "Build stopped"
      : (progress?.label ?? (status === "QUEUED" ? "Queued" : "Starting"));

  const pagesCrawled = progress?.pagesCrawled ?? 0;
  const chunksIndexed = progress?.chunksIndexed ?? 0;
  const qaPairsCreated = progress?.qaPairsCreated ?? 0;
  const errorText = actionError ?? errorMessage ?? "The build stopped unexpectedly.";

  return (
    <section aria-labelledby="onboarding-building-heading" aria-busy={!isFailed && !isComplete}>
      <header className="flex items-center gap-3">
        <CogniMascot size={40} mood={isComplete ? "happy" : isFailed ? "idle" : "thinking"} />
        <h1
          id="onboarding-building-heading"
          className="font-display text-page-title text-foreground"
        >
          {heading}
        </h1>
      </header>

      <div className="mt-8 flex items-baseline justify-between gap-3">
        <output
          aria-live="polite"
          className="min-w-0 truncate text-sm font-medium text-muted-foreground"
        >
          {liveLabel}
        </output>
        {percent !== undefined && (
          <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
            {percent}%
          </span>
        )}
      </div>
      <progress
        aria-label="Spark build progress"
        value={percent}
        max={100}
        className="mt-2 h-2 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
      />

      <ol className="mt-6 space-y-1 rounded-2xl bg-surface-subtle p-2">
        {BUILD_STEPS.map((item, index) => {
          const state =
            isComplete || index < activeIndex
              ? "done"
              : index === failedIndex
                ? "failed"
                : index === activeIndex
                  ? "active"
                  : "pending";
          return (
            <li
              key={item.id}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm",
                state === "active" && "bg-background",
              )}
            >
              {state === "done" ? (
                <Check className="size-4 shrink-0 text-primary" />
              ) : state === "failed" ? (
                <AlertCircle className="size-4 shrink-0 text-destructive" />
              ) : state === "active" ? (
                <Loader2 className="size-4 shrink-0 animate-spin text-primary motion-reduce:animate-none" />
              ) : (
                <Dot className="size-4 shrink-0 text-muted-foreground" />
              )}
              <span
                className={cn(
                  state === "failed"
                    ? "font-medium text-destructive"
                    : state === "active"
                      ? "font-medium text-foreground"
                      : state === "done"
                        ? "text-foreground"
                        : "text-muted-foreground",
                )}
              >
                {item.label}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {[
          { label: "Pages", value: pagesCrawled },
          { label: "Chunks", value: chunksIndexed },
          { label: "Q&As", value: qaPairsCreated },
        ].map((stat) => (
          <div key={stat.label} className="min-w-0 rounded-xl bg-surface-subtle px-4 py-3">
            <div className="text-page-title text-foreground tabular-nums">{stat.value}</div>
            <div className="mt-1 truncate text-xs font-medium text-muted-foreground">
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {warnings.length > 0 && (
        <div className="mt-6 rounded-xl bg-warning-muted px-4 py-3">
          <p className="flex items-center gap-2 text-sm font-medium text-warning-foreground">
            <AlertTriangle className="size-4 shrink-0" />
            Warnings
          </p>
          <ul className="mt-2 space-y-1 pl-6 text-sm leading-relaxed text-warning-foreground">
            {warnings.map((warning, index) => (
              <li key={`${warning}-${index}`}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {!isFailed && actionError && (
        <p
          role="alert"
          className="mt-6 rounded-xl bg-destructive-muted px-4 py-3 text-sm leading-relaxed text-destructive-foreground"
        >
          {actionError}
        </p>
      )}

      {isFailed && (
        <div className="mt-6 space-y-4">
          <p
            role="alert"
            className="rounded-xl bg-destructive-muted px-4 py-3 text-sm leading-relaxed text-destructive-foreground"
          >
            {errorText}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              disabled={isRetrying}
              onClick={onBack}
              className="min-h-11 w-full gap-2 rounded-full px-4 text-sm sm:w-auto"
            >
              <ArrowLeft className="size-4" />
              Back
            </Button>
            <Button
              type="button"
              disabled={isRetrying}
              onClick={onRetry}
              className="min-h-11 w-full gap-2 rounded-full px-6 text-sm font-semibold sm:w-auto"
            >
              {isRetrying ? (
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              ) : (
                <RefreshCw className="size-4" />
              )}
              {status === "ERROR" ? "Retry" : "Retry build"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
