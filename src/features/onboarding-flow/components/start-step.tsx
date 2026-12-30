import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { FileText, FileUp, Loader2, Sparkles, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MAX_DOCUMENTS, MAX_DOCUMENT_BYTES } from "@/features/onboarding-flow/client-utils";
import { TRADE_OPTIONS } from "@/features/onboarding-flow/constants";
import type { OnboardingUploadFile } from "@/features/onboarding-flow/types";
import type { TradeVertical } from "@/lib/brand";
import { cn } from "@/lib/utils";

export type StartFormValues = {
  websiteUrl: string;
  businessName: string;
  tradeVertical: TradeVertical;
  uploads: OnboardingUploadFile[];
};

const fieldControlClass =
  "h-12 min-h-12 w-full rounded-xl bg-muted px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:h-11 sm:min-h-11 sm:text-sm";

const fieldErrorClass =
  "rounded-lg bg-destructive/10 px-3.5 py-2.5 text-sm leading-relaxed text-[#b23a33]";

const maxMb = Math.round(MAX_DOCUMENT_BYTES / (1024 * 1024));

export function StartStep({
  form,
  onWebsiteUrlChange,
  onBusinessNameChange,
  onTradeChange,
  onFilesSelected,
  onRemoveUpload,
  onSubmit,
  isSubmitting,
  isReadingFiles,
  error,
  websiteError,
  uploadErrors,
  submitLabel = "Build Spark",
}: {
  form: StartFormValues;
  onWebsiteUrlChange: (value: string) => void;
  onBusinessNameChange: (value: string) => void;
  onTradeChange: (value: TradeVertical) => void;
  onFilesSelected: (files: File[]) => void;
  onRemoveUpload: (id: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  isReadingFiles: boolean;
  error: string | null;
  websiteError: string | null;
  uploadErrors: string[];
  submitLabel?: string;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length > 0) onFilesSelected(files);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  const documentsFull = form.uploads.length >= MAX_DOCUMENTS;
  const busy = isSubmitting || isReadingFiles;

  function handleDragOver(event: DragEvent<HTMLButtonElement>) {
    if (busy || documentsFull) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLButtonElement>) {
    const next = event.relatedTarget;
    if (next && event.currentTarget.contains(next as Node)) return;
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (busy || documentsFull) return;
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length > 0) onFilesSelected(files);
  }

  return (
    <section aria-labelledby="onboarding-start-heading">
      <header className="flex items-center gap-3">
        <CogniMascot size={40} mood="happy" />
        <div className="min-w-0">
          <h1
            id="onboarding-start-heading"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Set up your workspace
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Add your website and Spark builds itself.
          </p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="mt-7 space-y-6" aria-busy={busy}>
        <div className="space-y-2">
          <Label htmlFor="onboarding-website" className="text-sm font-medium text-foreground">
            Business website
          </Label>
          <Input
            id="onboarding-website"
            type="text"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="yourcompany.com"
            value={form.websiteUrl}
            disabled={isSubmitting}
            aria-required="true"
            aria-invalid={websiteError ? true : undefined}
            aria-describedby={websiteError ? "onboarding-website-error" : undefined}
            onChange={(event) => onWebsiteUrlChange(event.target.value)}
            className={fieldControlClass}
          />
          {websiteError && (
            <p id="onboarding-website-error" role="alert" className={fieldErrorClass}>
              {websiteError}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label
              htmlFor="onboarding-business-name"
              className="text-sm font-medium text-foreground"
            >
              Business name
            </Label>
            <Input
              id="onboarding-business-name"
              type="text"
              autoComplete="organization"
              placeholder="Northstar Roofing"
              value={form.businessName}
              disabled={isSubmitting}
              onChange={(event) => onBusinessNameChange(event.target.value)}
              className={fieldControlClass}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="onboarding-trade" className="text-sm font-medium text-foreground">
              Trade
            </Label>
            <Select
              value={form.tradeVertical}
              items={TRADE_OPTIONS}
              disabled={isSubmitting}
              onValueChange={(value) => {
                if (typeof value === "string") onTradeChange(value as TradeVertical);
              }}
            >
              <SelectTrigger
                id="onboarding-trade"
                className="h-12 min-h-12 w-full min-w-0 rounded-xl bg-muted px-3.5 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 data-[size=default]:h-12 sm:h-11 sm:text-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-2xl bg-muted">
                {TRADE_OPTIONS.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="min-h-11 rounded-lg focus:bg-background sm:min-h-9"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="min-w-0 space-y-2">
          <div
            id="onboarding-documents-label"
            className="flex items-baseline justify-between gap-2"
          >
            <span className="text-sm font-medium text-foreground">
              Documents <span className="font-normal text-muted-foreground">optional</span>
            </span>
            {form.uploads.length > 0 && (
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {form.uploads.length}/{MAX_DOCUMENTS}
              </span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            disabled={busy}
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            disabled={busy || documentsFull}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "flex min-h-11 w-full items-center gap-3 rounded-2xl px-3.5 py-3.5 text-left outline-none transition-[background-color,transform] duration-150 ease-out active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none motion-reduce:active:scale-100",
              isDragging ? "bg-primary/[0.07]" : "bg-muted hover:bg-primary/[0.05]",
            )}
          >
            {isReadingFiles ? (
              <Loader2 className="size-4 shrink-0 animate-spin text-primary motion-reduce:animate-none" />
            ) : (
              <FileUp className="size-4 shrink-0 text-muted-foreground" />
            )}
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground">
                {isReadingFiles
                  ? "Reading documents…"
                  : isDragging
                    ? "Drop to add documents"
                    : documentsFull
                      ? "Document limit reached"
                      : "Add documents"}
              </span>
              <span
                id="onboarding-documents-limits"
                className="mt-0.5 block text-xs text-muted-foreground"
              >
                PDF, DOCX or TXT · up to {MAX_DOCUMENTS} files · {maxMb} MB each
              </span>
            </span>
          </button>

          {uploadErrors.length > 0 && (
            <div
              id="onboarding-upload-error"
              role="alert"
              className={cn("space-y-1", fieldErrorClass)}
            >
              {uploadErrors.map((message, index) => (
                <p key={`${message}-${index}`}>{message}</p>
              ))}
            </div>
          )}

          {form.uploads.length > 0 && (
            <ul className="space-y-1.5 pt-1">
              {form.uploads.map((file) => (
                <li
                  key={file.id}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-muted pr-1 pl-3.5 sm:min-h-10"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 truncate text-sm font-medium text-foreground">
                      {file.name}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {Math.max(1, Math.round(file.size / 1024))} KB
                    </span>
                  </span>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove ${file.name}`}
                          disabled={isSubmitting}
                          onClick={() => onRemoveUpload(file.id)}
                          className="size-11 min-h-11 min-w-11 shrink-0 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground sm:size-8 sm:min-h-8 sm:min-w-8"
                        >
                          <X className="size-4" />
                        </Button>
                      }
                    />
                    <TooltipContent side="top">Remove file</TooltipContent>
                  </Tooltip>
                </li>
              ))}
            </ul>
          )}
        </div>

        {error && (
          <p id="onboarding-start-error" role="alert" className={fieldErrorClass}>
            {error}
          </p>
        )}

        <div className="flex justify-end pt-1">
          <Button
            type="submit"
            disabled={busy}
            className="min-h-12 w-full gap-2 rounded-xl px-6 text-sm font-semibold sm:w-auto"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                Building…
              </>
            ) : isReadingFiles ? (
              <>
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                Reading documents…
              </>
            ) : (
              <>
                <Sparkles className="size-4" />
                {submitLabel}
              </>
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
