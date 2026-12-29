import { WIZARD_STEPS } from "@/features/onboarding-flow/constants";
import type { WizardStep } from "@/features/onboarding-flow/types";
import { cn } from "@/lib/utils";

export function OnboardingStepper({ currentStep }: { currentStep: WizardStep }) {
  const currentIndex = WIZARD_STEPS.findIndex((item) => item.id === currentStep);

  return (
    <nav aria-label="Onboarding progress">
      <ol className="flex items-center gap-2">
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
                className={cn(
                  "h-1 rounded-full transition-[background-color] duration-200 ease-out",
                  state === "complete" && "bg-primary",
                  state === "current" && "bg-primary",
                  state === "upcoming" && "bg-muted",
                )}
              />
              <span
                className={cn(
                  "truncate text-xs transition-[color] duration-150 ease-out",
                  state === "upcoming" ? "text-muted-foreground" : "text-foreground",
                  state === "current" ? "font-semibold" : "font-medium",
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
