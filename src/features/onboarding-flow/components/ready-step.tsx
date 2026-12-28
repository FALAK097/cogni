import { CogniMascot } from "@/components/brand/cogni-mascot";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ReadyStep({
  stats,
  displayName,
  displayNameLoading,
  onDisplayNameChange,
  onContinue,
  error,
}: {
  stats: { sources: number; qaPairs: number; chunks: number };
  displayName: string;
  displayNameLoading: boolean;
  onDisplayNameChange: (value: string) => void;
  onContinue: () => void;
  error: string | null;
}) {
  return (
    <section aria-labelledby="onboarding-ready-heading">
      <div className="flex items-center gap-3.5">
        <CogniMascot size={44} mood="happy" />
        <h1
          id="onboarding-ready-heading"
          className="text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-3xl"
        >
          Your agent is ready
        </h1>
      </div>

      <div className="mt-8 space-y-6">
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Sources", value: stats.sources },
            { label: "Q&As", value: stats.qaPairs },
            { label: "Chunks", value: stats.chunks },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-surface-subtle px-3.5 py-3.5">
              <div className="text-2xl font-semibold text-foreground tabular-nums">
                {stat.value}
              </div>
              <div className="mt-0.5 text-xs font-medium text-muted-foreground">{stat.label}</div>
            </div>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="onboarding-display-name" className="text-sm font-medium text-foreground">
            Agent name
          </Label>
          <Input
            id="onboarding-display-name"
            type="text"
            maxLength={60}
            autoComplete="off"
            placeholder={displayNameLoading ? "Loading…" : "Agent name"}
            value={displayName}
            disabled={displayNameLoading}
            onChange={(event) => onDisplayNameChange(event.target.value)}
            className="h-12 min-h-12 rounded-xl bg-muted px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:h-11 sm:text-sm"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end">
          <Button
            type="button"
            disabled={displayNameLoading}
            onClick={onContinue}
            className="min-h-12 w-full gap-2 rounded-xl px-6 text-sm font-semibold sm:w-auto"
          >
            Continue
            <ArrowRight className="size-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}
