import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Check, Dot, Inbox, Loader2, Plus, RefreshCw, Sliders } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AgentStudioData } from "@/features/agent/server-fn";
import { CopyButton } from "@/features/onboarding-flow/components/copy-button";
import { PUBLISH_STEPS } from "@/features/onboarding-flow/constants";
import type { PublishStage } from "@/features/onboarding-flow/types";
import { cn } from "@/lib/utils";

const errorClass =
  "rounded-lg bg-destructive/10 px-3.5 py-3 text-sm leading-relaxed text-[#b23a33]";

const fieldControlClass =
  "h-12 min-h-12 min-w-0 flex-1 rounded-xl bg-muted px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:h-11 sm:text-sm";

export function PublishStep({
  stage,
  error,
  studio,
  domainDraft,
  domainError,
  isAddingDomain,
  suggestedDomain,
  onDomainDraftChange,
  onAddDomain,
  onRetry,
  onStart,
}: {
  stage: PublishStage;
  error: string | null;
  studio: AgentStudioData | null;
  domainDraft: string;
  domainError: string | null;
  isAddingDomain: boolean;
  suggestedDomain: string | null;
  onDomainDraftChange: (value: string) => void;
  onAddDomain: (value?: string) => void;
  onRetry: () => void;
  onStart: () => void;
}) {
  if (error) {
    return (
      <section aria-labelledby="onboarding-publish-heading">
        <header className="flex min-w-0 items-center gap-3">
          <CogniMascot size={40} mood="idle" />
          <h1
            id="onboarding-publish-heading"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Publish paused
          </h1>
        </header>

        <p role="alert" className={cn("mt-6", errorClass)}>
          {error}
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/agent"
            className={cn(
              buttonVariants({ variant: "ghost", size: "lg" }),
              "min-h-11 w-full justify-center rounded-xl px-4 text-sm sm:w-auto",
            )}
          >
            Open Spark Studio
          </Link>
          <Button
            type="button"
            onClick={onRetry}
            className="min-h-11 w-full gap-2 rounded-xl px-5 text-sm font-semibold sm:w-auto"
          >
            <RefreshCw className="size-4" />
            Retry
          </Button>
        </div>
      </section>
    );
  }

  if (stage === "idle") {
    return (
      <section aria-labelledby="onboarding-publish-heading">
        <header className="flex min-w-0 items-center gap-3">
          <CogniMascot size={40} mood="happy" />
          <h1
            id="onboarding-publish-heading"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Ready to publish
          </h1>
        </header>

        <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Your workspace is active. Publish Spark to generate the embed snippet for your site.
        </p>

        <div className="mt-6">
          <Button
            type="button"
            onClick={onStart}
            className="min-h-12 w-full gap-2 rounded-xl px-6 text-sm font-semibold sm:w-auto"
          >
            Publish Spark
          </Button>
        </div>
      </section>
    );
  }

  if (stage === "done" && studio) {
    const version = studio.publication.current?.version ?? null;
    const domains = studio.widget.authorizedDomains;
    const snippet = `<script src="https://${studio.appHost}/loader.js" data-key="${studio.publicKey}" async></script>`;
    const suggestedMissing =
      suggestedDomain && !domains.includes(suggestedDomain) ? suggestedDomain : null;

    return (
      <section aria-labelledby="onboarding-publish-heading">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-center gap-3">
            <CogniMascot size={40} mood="happy" />
            <h1
              id="onboarding-publish-heading"
              className="text-lg font-semibold tracking-tight text-foreground"
            >
              Spark is live
            </h1>
          </div>
          {version !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success-muted px-2.5 py-1 text-xs font-medium text-[#0b6f6b] tabular-nums">
              <Check className="size-3.5" />v{version}
            </span>
          )}
        </header>

        <div className="mt-7 space-y-8">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Embed snippet</h2>
              <CopyButton
                text={snippet}
                idleLabel="Copy"
                copiedLabel="Copied"
                toastSuccess="Embed snippet copied."
                className="bg-muted text-foreground hover:bg-accent"
              />
            </div>
            <pre className="overflow-x-auto rounded-xl bg-muted p-4 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-foreground">
              <code>{snippet}</code>
            </pre>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-foreground">Authorized domains</h2>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {domains.length === 0 ? "None" : domains.length}
              </span>
            </div>

            {domains.length > 0 ? (
              <ul className="space-y-1.5">
                {domains.map((domain) => (
                  <li
                    key={domain}
                    className="flex min-h-11 items-center gap-2 rounded-xl bg-muted px-3.5 py-2"
                  >
                    <Check className="size-4 shrink-0 text-primary" />
                    <span className="min-w-0 truncate font-mono text-sm text-foreground">
                      {domain}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl bg-tag-bg px-3.5 py-3 text-sm font-medium text-tag-fg">
                No domain authorized
              </p>
            )}

            {suggestedMissing && (
              <Button
                type="button"
                variant="secondary"
                disabled={isAddingDomain}
                onClick={() => onAddDomain(suggestedMissing)}
                className="min-h-11 gap-1.5 rounded-xl px-4 text-sm font-medium"
              >
                {isAddingDomain ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Plus className="size-4" />
                )}
                Add {suggestedMissing}
              </Button>
            )}

            <form
              onSubmit={(event) => {
                event.preventDefault();
                onAddDomain();
              }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <Label htmlFor="onboarding-domain" className="sr-only">
                Add domain
              </Label>
              <Input
                id="onboarding-domain"
                type="text"
                value={domainDraft}
                disabled={isAddingDomain}
                aria-invalid={domainError ? true : undefined}
                aria-describedby={domainError ? "onboarding-domain-error" : undefined}
                onChange={(event) => onDomainDraftChange(event.target.value)}
                placeholder="yourcompany.com"
                spellCheck={false}
                autoCapitalize="none"
                autoComplete="off"
                className={fieldControlClass}
              />
              <Button
                type="submit"
                variant="secondary"
                disabled={isAddingDomain || !domainDraft.trim()}
                className="min-h-11 shrink-0 gap-1.5 rounded-xl px-4 text-sm font-medium"
              >
                {isAddingDomain ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Plus className="size-4" />
                )}
                Add domain
              </Button>
            </form>

            {domainError && (
              <p id="onboarding-domain-error" role="alert" className={errorClass}>
                {domainError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              to="/inbox"
              className={cn(
                buttonVariants({ variant: "default", size: "lg" }),
                "min-h-12 w-full justify-center gap-2 rounded-xl px-5 text-sm font-semibold sm:w-auto",
              )}
            >
              <Inbox className="size-4" />
              Open inbox
            </Link>
            <Link
              to="/agent"
              className={cn(
                buttonVariants({ variant: "secondary", size: "lg" }),
                "min-h-11 w-full justify-center gap-2 rounded-xl px-4 text-sm font-medium sm:w-auto",
              )}
            >
              <Sliders className="size-4" />
              Open Spark Studio
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const workingStage: Exclude<PublishStage, "idle" | "done"> = stage === "done" ? "publish" : stage;
  const activeIndex = Math.max(
    0,
    PUBLISH_STEPS.findIndex((item) => item.id === workingStage),
  );
  const activeLabel = PUBLISH_STEPS[activeIndex]?.activeLabel ?? "Publishing Spark";

  return (
    <section aria-labelledby="onboarding-publish-heading" aria-busy="true">
      <header className="flex min-w-0 items-center gap-3">
        <CogniMascot size={40} mood="thinking" />
        <h1
          id="onboarding-publish-heading"
          className="text-lg font-semibold tracking-tight text-foreground"
        >
          Publishing Spark
        </h1>
      </header>

      <output aria-live="polite" className="mt-6 block text-sm font-medium text-muted-foreground">
        {activeLabel}
      </output>

      <ol className="mt-4 space-y-0.5 rounded-2xl bg-muted p-1.5">
        {PUBLISH_STEPS.map((item, index) => {
          const state = index < activeIndex ? "done" : index === activeIndex ? "active" : "pending";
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
              ) : state === "active" ? (
                <Loader2 className="size-4 shrink-0 animate-spin text-primary motion-reduce:animate-none" />
              ) : (
                <Dot className="size-4 shrink-0 text-muted-foreground" />
              )}
              <span
                className={cn(
                  state === "active"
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
    </section>
  );
}
