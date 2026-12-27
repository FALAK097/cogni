import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  Check,
  Dot,
  ExternalLink,
  Inbox,
  Loader2,
  Plus,
  RefreshCw,
  Sliders,
} from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AgentStudioData } from "@/features/agent/server-fn";
import { CopyButton } from "@/features/onboarding-flow/components/copy-button";
import { PUBLISH_STEPS } from "@/features/onboarding-flow/constants";
import type { PublishStage } from "@/features/onboarding-flow/types";
import { cn } from "@/lib/utils";

export function PublishStep({
  stage,
  error,
  studio,
  demoSlug,
  domainDraft,
  domainError,
  isAddingDomain,
  onDomainDraftChange,
  onAddDomain,
  onRetry,
}: {
  stage: PublishStage;
  error: string | null;
  studio: AgentStudioData | null;
  demoSlug: string | null;
  domainDraft: string;
  domainError: string | null;
  isAddingDomain: boolean;
  onDomainDraftChange: (value: string) => void;
  onAddDomain: () => void;
  onRetry: () => void;
}) {
  if (error) {
    return (
      <section
        aria-labelledby="onboarding-publish-heading"
        className="rounded-3xl bg-background p-5 sm:p-7"
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <CogniMascot size={48} mood="idle" />
          <h1
            id="onboarding-publish-heading"
            className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Publish paused
          </h1>
        </div>

        <p
          role="alert"
          className="mt-5 rounded-2xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
        >
          {error}
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/agent"
            className={cn(
              buttonVariants({ variant: "ghost", size: "lg" }),
              "min-h-11 w-full justify-center rounded-xl px-4 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:w-auto",
            )}
          >
            Open Agent Studio
          </Link>
          <Button
            type="button"
            onClick={onRetry}
            className="min-h-12 w-full gap-2 rounded-xl px-5 text-sm font-semibold sm:w-auto"
          >
            <RefreshCw className="size-4" />
            Retry publish
          </Button>
        </div>
      </section>
    );
  }

  if (stage === "done" && studio) {
    const version = studio.publication.current?.version ?? null;
    const domains = studio.widget.authorizedDomains;
    const snippet = `<script src="https://${studio.appHost}/loader.js" data-key="${studio.publicKey}" async></script>`;

    return (
      <section
        aria-labelledby="onboarding-publish-heading"
        className="rounded-3xl bg-background p-5 sm:p-7"
      >
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
          <div className="flex min-w-0 items-center gap-3.5">
            <CogniMascot size={48} mood="happy" />
            <h1
              id="onboarding-publish-heading"
              className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              Your agent is live
            </h1>
          </div>
          {version !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success-muted px-2.5 py-1 text-xs font-medium text-success tabular-nums">
              <Check className="size-3.5" />
              Published v{version}
            </span>
          )}
        </div>

        <div className="mt-6 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-foreground">Embed snippet</h2>
              <CopyButton
                text={snippet}
                idleLabel="Copy"
                copiedLabel="Copied"
                toastSuccess="Embed snippet copied."
                className="bg-surface-subtle text-foreground hover:bg-muted"
              />
            </div>
            <pre className="overflow-x-auto rounded-2xl bg-surface-subtle p-4 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-foreground">
              <code>{snippet}</code>
            </pre>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-sm font-semibold text-foreground">
                Authorized domains
              </h2>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {domains.length === 0
                  ? "None"
                  : `${domains.length} ${domains.length === 1 ? "domain" : "domains"}`}
              </span>
            </div>

            {domains.length > 0 ? (
              <ul className="space-y-1.5">
                {domains.map((domain) => (
                  <li
                    key={domain}
                    className="flex min-h-11 items-center gap-2 rounded-xl bg-surface-subtle px-3.5 py-2"
                  >
                    <Check className="size-4 shrink-0 text-primary" />
                    <span className="min-w-0 truncate font-mono text-sm text-foreground">
                      {domain}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl bg-tag-bg px-3.5 py-3 text-sm font-medium text-tag-fg">
                No domain authorized
              </p>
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
                onChange={(event) => onDomainDraftChange(event.target.value)}
                placeholder="yourcompany.com"
                spellCheck={false}
                autoCapitalize="none"
                autoComplete="off"
                className="h-11 min-h-11 min-w-0 flex-1 rounded-xl bg-muted px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30 sm:text-sm"
              />
              <Button
                type="submit"
                variant="secondary"
                disabled={isAddingDomain || !domainDraft.trim()}
                className="min-h-11 shrink-0 gap-1.5 rounded-xl px-4 text-sm font-medium"
              >
                {isAddingDomain ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                Add domain
              </Button>
            </form>

            {domainError && (
              <p role="alert" className="text-sm text-destructive">
                {domainError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              to="/inbox"
              className={cn(
                buttonVariants({ variant: "default", size: "lg" }),
                "min-h-12 w-full justify-center gap-2 rounded-xl px-5 text-base font-semibold sm:w-auto sm:text-sm",
              )}
            >
              <Inbox className="size-4" />
              Open Inbox
            </Link>
            <Link
              to="/agent"
              className={cn(
                buttonVariants({ variant: "secondary", size: "lg" }),
                "min-h-11 w-full justify-center gap-2 rounded-xl px-4 text-sm font-medium sm:w-auto",
              )}
            >
              <Sliders className="size-4" />
              Open Agent Studio
            </Link>
            {demoSlug && (
              <a
                href={`/demo/${demoSlug}`}
                target="_blank"
                rel="noreferrer"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "lg" }),
                  "min-h-11 w-full justify-center gap-2 rounded-xl px-4 text-sm font-medium text-foreground hover:bg-muted sm:w-auto",
                )}
              >
                <ExternalLink className="size-4" />
                View demo
              </a>
            )}
          </div>
        </div>
      </section>
    );
  }

  const workingStage: Exclude<PublishStage, "done"> = stage === "done" ? "publish" : stage;
  const activeIndex = Math.max(
    0,
    PUBLISH_STEPS.findIndex((item) => item.id === workingStage),
  );
  const activeLabel = PUBLISH_STEPS[activeIndex]?.activeLabel ?? "Publishing agent";

  return (
    <section
      aria-labelledby="onboarding-publish-heading"
      className="rounded-3xl bg-background p-5 sm:p-7"
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <CogniMascot size={48} mood="thinking" />
        <h1
          id="onboarding-publish-heading"
          className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Publishing your agent
        </h1>
      </div>

      <output aria-live="polite" className="mt-4 block text-sm font-medium text-muted-foreground">
        {activeLabel}
      </output>

      <ol className="mt-4 space-y-0.5 rounded-2xl bg-surface-subtle p-2">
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
                <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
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
