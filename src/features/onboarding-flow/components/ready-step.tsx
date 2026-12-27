import { CogniMascot } from "@/components/brand/cogni-mascot";
import { ArrowRight, ExternalLink } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/features/onboarding-flow/components/copy-button";
import { cn } from "@/lib/utils";

export function ReadyStep({
  stats,
  demoSlug,
  origin,
  displayName,
  displayNameLoading,
  onDisplayNameChange,
  onContinue,
  error,
}: {
  stats: { sources: number; qaPairs: number; chunks: number };
  demoSlug: string | null;
  origin: string;
  displayName: string;
  displayNameLoading: boolean;
  onDisplayNameChange: (value: string) => void;
  onContinue: () => void;
  error: string | null;
}) {
  const demoPath = demoSlug ? `/demo/${demoSlug}` : null;
  const demoUrl = demoPath ? `${origin}${demoPath}` : null;

  return (
    <section
      aria-labelledby="onboarding-ready-heading"
      className="rounded-3xl bg-background p-5 sm:p-7"
    >
      <div className="flex items-center gap-3.5">
        <CogniMascot size={48} mood="happy" />
        <h1
          id="onboarding-ready-heading"
          className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Your agent is ready
        </h1>
      </div>

      <div className="mt-6 space-y-5">
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "Sources", value: stats.sources },
            { label: "Q&As", value: stats.qaPairs },
            { label: "Chunks", value: stats.chunks },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-surface-subtle px-3 py-3.5">
              <div className="font-display text-2xl font-semibold text-foreground tabular-nums">
                {stat.value}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">{stat.label}</div>
            </div>
          ))}
        </div>

        {demoSlug && demoPath && demoUrl && (
          <div className="space-y-1.5">
            <span className="text-sm font-medium text-foreground">Demo link</span>
            <div className="flex flex-col gap-2 rounded-2xl bg-surface-subtle p-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="min-w-0 flex-1 truncate px-1.5 font-mono text-xs text-muted-foreground sm:text-sm">
                {demoUrl}
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <CopyButton
                  text={demoUrl}
                  idleLabel="Copy link"
                  copiedLabel="Copied"
                  toastSuccess="Demo link copied."
                  className="flex-1 bg-background text-foreground hover:bg-muted sm:flex-none"
                />
                <a
                  href={demoPath}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    "min-h-11 flex-1 gap-1.5 rounded-xl bg-background px-3 text-xs font-medium text-foreground hover:bg-muted sm:min-h-9 sm:flex-none",
                  )}
                >
                  <ExternalLink className="size-3.5" />
                  Open demo
                </a>
              </div>
            </div>
          </div>
        )}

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
            className="h-11 min-h-11 rounded-xl bg-muted px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30 sm:text-sm"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-2xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="flex sm:justify-end">
          <Button
            type="button"
            disabled={displayNameLoading}
            onClick={onContinue}
            className="min-h-12 w-full gap-2 rounded-xl px-6 text-base font-semibold sm:w-auto sm:text-sm"
          >
            Continue to publish
            <ArrowRight className="size-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}
