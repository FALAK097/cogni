import type { FormEvent } from "react";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  AlertTriangle,
  ArrowRight,
  FileText,
  Globe,
  Loader2,
  MessageSquare,
  RefreshCw,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
  "h-12 min-h-12 w-full rounded-xl bg-muted px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:h-11 sm:min-h-11 sm:text-sm";

const textareaClass =
  "min-h-24 w-full resize-y rounded-xl bg-muted px-3.5 py-2.5 text-base leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-20 sm:text-sm";

const errorClass =
  "rounded-lg bg-destructive/10 px-3.5 py-2.5 text-sm leading-relaxed text-[#b23a33]";

export function ReadyStep({
  stats,
  displayName,
  welcomeMessage,
  starterPrompts,
  loading,
  isSaving = false,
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
  isSaving?: boolean;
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
    <section aria-labelledby="onboarding-ready-heading" aria-busy={loading}>
      <header className="flex items-center gap-3">
        <CogniMascot size={40} mood="happy" />
        <h1
          id="onboarding-ready-heading"
          className="text-lg font-semibold tracking-tight text-foreground"
        >
          Spark is ready
        </h1>
      </header>

      <div className="mt-6 space-y-7">
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { label: "Sources", value: stats.sources },
            { label: "Q&As", value: stats.qaPairs },
            { label: "Chunks", value: stats.chunks },
          ].map((stat) => (
            <div key={stat.label} className="min-w-0 rounded-xl bg-muted px-3.5 py-3">
              <div className="text-lg font-semibold text-foreground tabular-nums">{stat.value}</div>
              <div className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
                {stat.label}
              </div>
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
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
            Loading Spark…
          </output>
        ) : loadError ? (
          <div className="space-y-3">
            <p role="alert" className={errorClass}>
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
          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-5">
                <div className="space-y-2">
                  <Label
                    htmlFor="onboarding-display-name"
                    className="text-sm font-medium text-foreground"
                  >
                    Spark name
                  </Label>
                  <Input
                    id="onboarding-display-name"
                    type="text"
                    maxLength={60}
                    autoComplete="off"
                    placeholder="Spark name"
                    value={displayName}
                    disabled={loading}
                    aria-required="true"
                    onChange={(event) => onDisplayNameChange(event.target.value)}
                    className={fieldControlClass}
                  />
                </div>

                <div className="space-y-2">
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
              </div>

              <fieldset className="m-0 min-w-0 space-y-2 border-0 p-0">
                <legend className="mb-1 p-0 text-sm font-medium text-foreground">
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

            <div className="grid gap-7 lg:grid-cols-2 lg:gap-6">
              <div className="min-w-0 space-y-2.5">
                <h2 className="text-sm font-semibold text-foreground">Indexed sources</h2>
                {visibleSources.length > 0 ? (
                  <ul className="space-y-0.5 rounded-2xl bg-muted p-1.5">
                    {visibleSources.map((source) => (
                      <li
                        key={source.id}
                        className="flex min-h-11 items-center gap-2.5 rounded-xl px-2.5 py-2"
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
                      <li className="px-2.5 py-1.5 text-xs text-muted-foreground tabular-nums">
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

              <div className="min-w-0 space-y-2.5">
                <h2 className="text-sm font-semibold text-foreground">Generated Q&amp;As</h2>
                {visibleQaPairs.length > 0 ? (
                  <ul className="space-y-0.5 rounded-2xl bg-muted p-1.5">
                    {visibleQaPairs.map((qa) => (
                      <li key={qa.id} className="flex items-start gap-2.5 rounded-xl px-2.5 py-2.5">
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
                      <li className="px-2.5 py-1.5 text-xs text-muted-foreground tabular-nums">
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
            </div>

            {error && (
              <p role="alert" className={errorClass}>
                {error}
              </p>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={loading || isSaving}
                aria-busy={isSaving}
                className="min-h-12 w-full gap-2 rounded-xl px-6 text-sm font-semibold sm:w-auto"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                    Saving…
                  </>
                ) : (
                  <>
                    Continue
                    <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
