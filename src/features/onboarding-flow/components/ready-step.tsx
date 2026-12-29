import { Link } from "@tanstack/react-router";
import type { FormEvent } from "react";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  MessageSquare,
  RefreshCw,
} from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type ReadySourceSummary = {
  id: string;
  title: string;
  sourceType: string;
  sourceUrl: string | null;
  chunkCount: number;
  status: string;
};

export type ReadyQaSummary = {
  id: string;
  question: string;
  answer: string;
};

const fieldControlClass =
  "h-12 min-h-12 rounded-xl bg-muted px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:h-11 sm:text-sm";

const textareaClass =
  "min-h-20 w-full resize-y rounded-xl bg-muted px-3.5 py-2.5 text-base leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:text-sm";

export function ReadyStep({
  stats,
  displayName,
  welcomeMessage,
  starterPrompts,
  loading,
  loadError,
  onRetryLoad,
  onDisplayNameChange,
  onWelcomeMessageChange,
  onStarterPromptChange,
  onContinue,
  error,
  sources,
  qaPairs,
  warnings,
}: {
  stats: { sources: number; qaPairs: number; chunks: number };
  displayName: string;
  welcomeMessage: string;
  starterPrompts: string[];
  loading: boolean;
  loadError: string | null;
  onRetryLoad: () => void;
  onDisplayNameChange: (value: string) => void;
  onWelcomeMessageChange: (value: string) => void;
  onStarterPromptChange: (index: number, value: string) => void;
  onContinue: () => void;
  error: string | null;
  sources: ReadySourceSummary[];
  qaPairs: ReadyQaSummary[];
  warnings: string[];
}) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onContinue();
  }

  const visibleSources = sources.slice(0, 6);
  const hiddenSourceCount = Math.max(0, sources.length - visibleSources.length);
  const visibleQaPairs = qaPairs.slice(0, 4);
  const hiddenQaCount = Math.max(0, qaPairs.length - visibleQaPairs.length);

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

      <div className="mt-8 space-y-7">
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Sources", value: stats.sources },
            { label: "Q&As", value: stats.qaPairs },
            { label: "Chunks", value: stats.chunks },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-muted px-3.5 py-3.5">
              <div className="text-2xl font-semibold text-foreground tabular-nums">
                {stat.value}
              </div>
              <div className="mt-0.5 text-xs font-medium text-muted-foreground">{stat.label}</div>
            </div>
          ))}
        </div>

        {warnings.length > 0 && (
          <div className="rounded-xl bg-muted px-3.5 py-3">
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              <AlertTriangle className="size-4 shrink-0 text-muted-foreground" />
              Warnings
            </p>
            <ul className="mt-2 space-y-1 pl-6 text-sm leading-relaxed text-muted-foreground">
              {warnings.map((warning, index) => (
                <li key={`${warning}-${index}`}>{warning}</li>
              ))}
            </ul>
          </div>
        )}

        {loading ? (
          <output className="flex items-center gap-2 rounded-xl bg-muted px-3.5 py-3 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading agent…
          </output>
        ) : loadError ? (
          <div className="space-y-3">
            <p
              role="alert"
              className="rounded-xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
            >
              {loadError}
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={onRetryLoad}
              className="min-h-11 gap-2 rounded-xl px-4 text-sm font-medium"
            >
              <RefreshCw className="size-4" />
              Retry
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-7">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label
                  htmlFor="onboarding-display-name"
                  className="text-sm font-medium text-foreground"
                >
                  Agent name
                </Label>
                <Input
                  id="onboarding-display-name"
                  type="text"
                  maxLength={60}
                  autoComplete="off"
                  placeholder="Agent name"
                  value={displayName}
                  disabled={loading}
                  aria-required="true"
                  onChange={(event) => onDisplayNameChange(event.target.value)}
                  className={fieldControlClass}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="onboarding-welcome-message"
                  className="text-sm font-medium text-foreground"
                >
                  Welcome message
                </Label>
                <textarea
                  id="onboarding-welcome-message"
                  rows={3}
                  maxLength={240}
                  value={welcomeMessage}
                  disabled={loading}
                  aria-required="true"
                  onChange={(event) => onWelcomeMessageChange(event.target.value)}
                  className={textareaClass}
                />
              </div>

              <fieldset className="m-0 min-w-0 space-y-2 border-0 p-0">
                <legend className="mb-1 text-sm font-medium text-foreground">
                  Starter prompts
                </legend>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {starterPrompts.map((prompt, index) => (
                    <div key={index} className="space-y-1">
                      <Label htmlFor={`onboarding-starter-${index}`} className="sr-only">
                        Starter prompt {index + 1}
                      </Label>
                      <Input
                        id={`onboarding-starter-${index}`}
                        type="text"
                        maxLength={120}
                        autoComplete="off"
                        placeholder={`Prompt ${index + 1}`}
                        value={prompt}
                        disabled={loading}
                        onChange={(event) => onStarterPromptChange(index, event.target.value)}
                        className={fieldControlClass}
                      />
                    </div>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">Indexed sources</h2>
                {sources.length > 0 && (
                  <Link
                    to="/knowledge"
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "sm" }),
                      "min-h-11 gap-1.5 rounded-xl px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground sm:min-h-8",
                    )}
                  >
                    Manage
                    <ExternalLink className="size-3.5" />
                  </Link>
                )}
              </div>
              {visibleSources.length > 0 ? (
                <ul className="space-y-0.5 rounded-2xl bg-muted p-2">
                  {visibleSources.map((source) => (
                    <li
                      key={source.id}
                      className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2"
                    >
                      {source.sourceType === "URL" ? (
                        <Globe className="size-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <FileText className="size-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                        {source.title}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {source.chunkCount} {source.chunkCount === 1 ? "chunk" : "chunks"}
                      </span>
                    </li>
                  ))}
                  {hiddenSourceCount > 0 && (
                    <li className="px-3 py-1.5 text-xs text-muted-foreground tabular-nums">
                      +{hiddenSourceCount} more
                    </li>
                  )}
                </ul>
              ) : (
                <p className="rounded-xl bg-muted px-3.5 py-3 text-sm text-muted-foreground">
                  No sources indexed
                </p>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">Generated Q&amp;As</h2>
              </div>
              {visibleQaPairs.length > 0 ? (
                <ul className="space-y-0.5 rounded-2xl bg-muted p-2">
                  {visibleQaPairs.map((qa) => (
                    <li key={qa.id} className="flex items-start gap-2.5 rounded-xl px-3 py-2.5">
                      <MessageSquare className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">{qa.question}</p>
                        <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                          {qa.answer}
                        </p>
                      </div>
                    </li>
                  ))}
                  {hiddenQaCount > 0 && (
                    <li className="px-3 py-1.5 text-xs text-muted-foreground tabular-nums">
                      +{hiddenQaCount} more
                    </li>
                  )}
                </ul>
              ) : (
                <p className="rounded-xl bg-muted px-3.5 py-3 text-sm text-muted-foreground">
                  No Q&amp;As generated
                </p>
              )}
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
                type="submit"
                disabled={loading}
                className="min-h-12 w-full gap-2 rounded-xl px-6 text-sm font-semibold sm:w-auto"
              >
                Continue to publish
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
