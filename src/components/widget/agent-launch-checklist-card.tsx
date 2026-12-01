"use client";

import { CheckCircle2, AlertCircle, Loader2, Dot, ChevronRight } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type AgentLaunchChecklist, type ReadinessStep } from "@/features/widget/agent-readiness";
import type { AgentTab } from "@/features/navigation/app-routes";

export function AgentLaunchChecklistCard({
  checklist,
  onNavigateTab,
  onPublish,
  onResume,
  onFocusDomain,
  compact = false,
  canManage = true,
}: {
  checklist: AgentLaunchChecklist;
  onNavigateTab?: (tab: AgentTab) => void;
  onPublish?: () => void;
  onResume?: () => void;
  onFocusDomain?: () => void;
  compact?: boolean;
  canManage?: boolean;
}) {
  const currentStep = checklist.currentStep;

  const handleStepAction = (step: ReadinessStep) => {
    if (!canManage) return;
    if (step.actionType === "publish") {
      onPublish?.();
    } else if (step.actionType === "resume") {
      onResume?.();
    } else if (step.actionType === "domain") {
      onFocusDomain?.();
    } else if (step.targetTab) {
      onNavigateTab?.(step.targetTab);
    }
  };

  if (compact) {
    if (checklist.complete) return null;

    return (
      <section
        aria-labelledby="insights-launch-readiness-title"
        className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4"
      >
        <h2
          id="insights-launch-readiness-title"
          className="text-sm font-medium text-foreground tabular-nums"
        >
          Setup progress: {checklist.completedCount}/{checklist.totalCount}
        </h2>

        {currentStep && currentStep.actionLabel ? (
          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5 px-3 text-xs"
            onClick={() => handleStepAction(currentStep)}
            disabled={!canManage}
          >
            <span>{currentStep.actionLabel}</span>
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Button>
        ) : null}
      </section>
    );
  }

  return (
    <section aria-labelledby="agent-launch-checklist-title" className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3
          id="agent-launch-checklist-title"
          className="text-sm font-semibold tracking-tight text-foreground"
        >
          Launch readiness
        </h3>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {checklist.completedCount}/{checklist.totalCount}
        </span>
      </div>

      <div className="divide-y divide-border">
        {checklist.steps.map((step, idx) => {
          const isComplete = step.status === "complete";
          const isInProgress = step.status === "in_progress";
          const isActionRequired = step.status === "action_required";

          return (
            <div
              key={step.id}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center",
                    isComplete && "text-success",
                    isInProgress && "text-foreground",
                    isActionRequired && "text-amber-600 dark:text-amber-400",
                    step.status === "pending" && "text-muted-foreground",
                  )}
                  aria-hidden="true"
                >
                  {isComplete ? (
                    <CheckCircle2 className="size-4" />
                  ) : isInProgress ? (
                    <Loader2 className="size-4 motion-safe:animate-spin" />
                  ) : isActionRequired ? (
                    <AlertCircle className="size-4" />
                  ) : (
                    <Dot className="size-4" />
                  )}
                </span>

                <div className="flex min-w-0 items-baseline gap-2">
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {idx + 1}.
                  </span>
                  <h4 className="text-sm font-medium text-foreground">{step.title}</h4>
                </div>
              </div>

              {step.actionLabel && canManage ? (
                <Button
                  type="button"
                  variant={isActionRequired ? "default" : "outline"}
                  size="sm"
                  className="h-8 shrink-0 self-start text-xs sm:self-center"
                  onClick={() => handleStepAction(step)}
                >
                  {step.actionLabel}
                </Button>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
