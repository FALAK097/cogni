import { WIZARD_STEPS } from "@/features/onboarding-flow/constants";
import type { WizardStep } from "@/features/onboarding-flow/types";
import { cn } from "@/lib/utils";

export function OnboardingStepper({ currentStep }: { currentStep: WizardStep }) {
  const currentIndex = WIZARD_STEPS.findIndex((item) => item.id === currentStep);

  return (
    <nav aria-label="Onboarding progress">
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {WIZARD_STEPS.map((item, index) => {
          const state =
            index < currentIndex ? "complete" : index === currentIndex ? "current" : "upcoming";
          return (
            <li
              key={item.id}
              aria-current={state === "current" ? "step" : undefined}
              className="flex min-w-0 flex-1 flex-col gap-2"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "h-1 rounded-full transition-[background-color] duration-200 ease-out motion-reduce:transition-none",
                  state === "complete" && "bg-primary/60",
                  state === "current" && "bg-primary",
                  state === "upcoming" && "bg-muted",
                )}
              />
              <span
                className={cn(
                  "truncate text-xs transition-[color] duration-150 ease-out motion-reduce:transition-none",
                  state === "upcoming"
                    ? "font-medium text-muted-foreground"
                    : state === "current"
                      ? "font-semibold text-foreground"
                      : "font-medium text-muted-foreground",
                )}
              >
                {item.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
