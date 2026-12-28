import { CogniMascot } from "@/components/brand/cogni-mascot";
import { AlertCircle, ArrowLeft, Check, Dot, Loader2, RefreshCw } from "@/components/icons";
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
  isRetrying,
  onRetry,
  onBack,
}: {
  status: BuildStatus;
  progress: OnboardingProgressState | null;
  errorMessage: string | null;
  actionError: string | null;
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

  const heading = isComplete ? "Demo ready" : isFailed ? "Build stopped" : "Building your agent";
  const liveLabel = isComplete
    ? "Demo ready"
    : isFailed
      ? "Build stopped"
      : (progress?.label ?? (status === "QUEUED" ? "Queued" : "Starting"));

  const pagesCrawled = progress?.pagesCrawled ?? 0;
  const chunksIndexed = progress?.chunksIndexed ?? 0;
  const qaPairsCreated = progress?.qaPairsCreated ?? 0;

  const errorText = actionError ?? errorMessage ?? "The build stopped unexpectedly.";

  return (
    <section
      aria-labelledby="onboarding-building-heading"
      className="rounded-3xl bg-background p-5 sm:p-7"
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <CogniMascot size={48} mood={isComplete ? "happy" : isFailed ? "idle" : "thinking"} />
        <h1
          id="onboarding-building-heading"
          className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          {heading}
        </h1>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <output
          aria-live="polite"
          className="min-w-0 truncate text-sm font-medium text-muted-foreground"
        >
          {liveLabel}
        </output>
        {percent !== undefined && (
          <span className="shrink-0 font-display text-lg font-semibold text-foreground tabular-nums">
            {percent}%
          </span>
        )}
      </div>

      <progress
        aria-label="Agent build progress"
        value={percent}
        max={100}
        className="mt-2 h-2 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
      />

      <ol className="mt-5 space-y-0.5 rounded-2xl bg-surface-subtle p-2">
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
                "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm",
                state === "active" && "bg-background",
              )}
            >
              {state === "done" ? (
                <Check className="size-4 shrink-0 text-primary" />
              ) : state === "failed" ? (
                <AlertCircle className="size-4 shrink-0 text-destructive" />
              ) : state === "active" ? (
                <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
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

      <div className="mt-4 grid grid-cols-3 gap-2">
        {[
          { label: "Pages", value: pagesCrawled },
          { label: "Chunks", value: chunksIndexed },
          { label: "Q&As", value: qaPairsCreated },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl bg-surface-subtle px-3 py-3">
            <div className="font-display text-xl font-semibold text-foreground tabular-nums">
              {stat.value}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">{stat.label}</div>
          </div>
        ))}
      </div>

      {!isFailed && actionError && (
        <p
          role="alert"
          className="mt-5 rounded-2xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
        >
          {actionError}
        </p>
      )}

      {isFailed && (
        <div className="mt-5 space-y-4">
          <p
            role="alert"
            className="rounded-2xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
          >
            {errorText}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              disabled={isRetrying}
              onClick={onBack}
              className="min-h-11 w-full gap-1.5 rounded-xl px-4 text-sm text-muted-foreground hover:bg-muted hover:text-foreground sm:w-auto"
            >
              <ArrowLeft className="size-4" />
              Back
            </Button>
            <Button
              type="button"
              disabled={isRetrying}
              onClick={onRetry}
              className="min-h-12 w-full gap-2 rounded-xl px-5 text-sm font-semibold sm:w-auto"
            >
              {isRetrying ? (
                <Loader2 className="size-4 animate-spin" />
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
