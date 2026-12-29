import { useRef, type ChangeEvent, type FormEvent } from "react";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { FileText, FileUp, Loader2, Sparkles, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MAX_DOCUMENTS } from "@/features/onboarding-flow/client-utils";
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
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  return (
    <section aria-labelledby="onboarding-start-heading">
      <div className="flex items-center gap-3.5">
        <CogniMascot size={44} mood="happy" />
        <h1
          id="onboarding-start-heading"
          className="text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-3xl"
        >
          Set up your workspace
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div className="space-y-1.5">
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
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "onboarding-start-error" : undefined}
            onChange={(event) => onWebsiteUrlChange(event.target.value)}
            className={fieldControlClass}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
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

          <div className="space-y-1.5">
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
              <SelectContent className="rounded-2xl bg-muted ">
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

        <fieldset className="m-0 min-w-0 space-y-3 border-0 p-0">
          <legend className="mb-1 text-sm font-medium text-foreground">
            Documents
            {form.uploads.length > 0 && (
              <span className="text-muted-foreground tabular-nums">
                {" "}
                · {form.uploads.length}/{MAX_DOCUMENTS}
              </span>
            )}
          </legend>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            disabled={busy}
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="secondary"
            disabled={busy || documentsFull}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-11 gap-2 rounded-xl px-4 text-sm"
          >
            {isReadingFiles ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileUp className="size-4" />
            )}
            {isReadingFiles ? "Reading documents…" : "Add documents"}
          </Button>

          {form.uploads.length > 0 && (
            <ul className="space-y-1.5">
              {form.uploads.map((file) => (
                <li
                  key={file.id}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-muted pr-0.5 pl-3.5 sm:min-h-10"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate text-sm font-medium text-foreground">
                      {file.name}
                    </span>
                  </span>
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
                </li>
              ))}
            </ul>
          )}
        </fieldset>

        {error && (
          <p
            id="onboarding-start-error"
            role="alert"
            className="rounded-xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            disabled={busy}
            className={cn("min-h-12 w-full gap-2 rounded-xl px-6 text-sm font-semibold sm:w-auto")}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Building…
              </>
            ) : isReadingFiles ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Reading documents…
              </>
            ) : (
              <>
                <Sparkles className="size-4" />
                Build workspace
              </>
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
