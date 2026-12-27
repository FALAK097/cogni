import { useRef, type ChangeEvent, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { FileText, FileUp, Loader2, Sparkles, X } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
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
  "h-11 min-h-11 w-full rounded-xl bg-muted px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30 sm:text-sm";

export function StartStep({
  form,
  onWebsiteUrlChange,
  onBusinessNameChange,
  onTradeChange,
  onFilesSelected,
  onRemoveUpload,
  onSubmit,
  isSubmitting,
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
  error: string | null;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length > 0) {
      onFilesSelected(files);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  const documentsFull = form.uploads.length >= MAX_DOCUMENTS;

  return (
    <section
      aria-labelledby="onboarding-start-heading"
      className="rounded-3xl bg-background p-5 sm:p-7"
    >
      <div className="flex items-center gap-3.5">
        <CogniMascot size={52} mood="happy" />
        <h1
          id="onboarding-start-heading"
          className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Build your agent
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
            required
            placeholder="yourcompany.com"
            value={form.websiteUrl}
            disabled={isSubmitting}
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
              Business name{" "}
              <span className="text-xs font-normal text-muted-foreground">Optional</span>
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
              onValueChange={(value) => {
                if (typeof value === "string") {
                  onTradeChange(value as TradeVertical);
                }
              }}
            >
              <SelectTrigger
                id="onboarding-trade"
                className="h-11 min-h-11 w-full min-w-0 rounded-xl bg-muted px-3.5 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring/30 data-[size=default]:h-11 sm:text-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl bg-popover shadow-none ring-0">
                {TRADE_OPTIONS.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="min-h-11 sm:min-h-9"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <fieldset className="m-0 min-w-0 space-y-2 border-0 p-0">
          <legend className="mb-2 flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 p-0">
            <span className="text-sm leading-none font-medium text-foreground">Documents</span>
            <span className="text-xs font-normal text-muted-foreground">
              Up to 3 · PDF, DOCX, TXT · 4 MB
            </span>
          </legend>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={handleFileChange}
          />

          <Button
            type="button"
            variant="secondary"
            disabled={isSubmitting || documentsFull}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-11 gap-2 rounded-xl px-4 text-sm"
          >
            <FileUp className="size-4" />
            Add documents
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
                    className="size-11 min-h-11 min-w-11 shrink-0 rounded-lg text-muted-foreground hover:bg-background hover:text-foreground sm:size-8 sm:min-h-8 sm:min-w-8"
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
            role="alert"
            className="rounded-2xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/inbox"
            className={cn(
              buttonVariants({ variant: "ghost", size: "lg" }),
              "min-h-11 w-full justify-center rounded-xl px-4 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:w-auto sm:justify-start",
            )}
          >
            Go to dashboard
          </Link>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="min-h-12 w-full gap-2 rounded-xl px-6 text-base font-semibold sm:w-auto sm:text-sm"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Building…
              </>
            ) : (
              <>
                <Sparkles className="size-4" />
                Build my agent
              </>
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
