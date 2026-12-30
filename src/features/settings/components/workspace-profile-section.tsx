"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { Loader2 } from "@/components/icons";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { TIMEZONE_SUGGESTIONS, TRADE_LABELS } from "@/features/settings/constants";
import { updateWorkspaceProfile, type WorkspaceProfile } from "@/features/settings/server-fn";
import { TRADE_VERTICALS, type TradeVertical } from "@/lib/brand";
import { cn } from "@/lib/utils";

const FIELD_CLASS =
  "h-11 min-h-11 w-full rounded-lg bg-muted px-3 text-base text-foreground placeholder:text-muted-foreground sm:h-10 sm:min-h-10 sm:text-sm";
const TEXTAREA_CLASS =
  "min-h-16 w-full rounded-lg bg-muted px-3 py-2.5 text-base text-foreground placeholder:text-muted-foreground sm:min-h-20 sm:text-sm";
const SELECT_TRIGGER_CLASS =
  "h-11 w-full min-w-0 rounded-lg bg-muted px-3 text-base data-[size=default]:h-11 sm:h-10 sm:text-sm";
const LABEL_CLASS = "mb-1.5 text-xs font-medium text-muted-foreground";

const TRADE_OPTIONS = TRADE_VERTICALS.map((value) => ({
  value,
  label: TRADE_LABELS[value],
}));

const BUSINESS_DAY_OPTIONS = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
] as const;

function parseAreasInput(value: string): string[] {
  const seen = new Set<string>();
  const areas: string[] = [];
  for (const part of value.split(",")) {
    const area = part.trim();
    if (!area) continue;
    const key = area.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    areas.push(area);
  }
  return areas;
}

function isValidWebsiteUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function WorkspaceProfileSection({
  profile,
  canManage,
}: {
  profile: WorkspaceProfile;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const [name, setName] = useState(profile.name);
  const [websiteUrl, setWebsiteUrl] = useState(profile.websiteUrl ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [tradeVertical, setTradeVertical] = useState<TradeVertical>(profile.tradeVertical);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [serviceAreas, setServiceAreas] = useState(profile.serviceAreas.join(", "));
  const [businessHours, setBusinessHours] = useState(profile.businessHours ?? "");
  const [awayMessageEnabled, setAwayMessageEnabled] = useState(profile.awayMessageEnabled);
  const [awayMessage, setAwayMessage] = useState(profile.awayMessage);
  const [businessDays, setBusinessDays] = useState<number[]>(profile.businessDays);
  const [businessHoursStart, setBusinessHoursStart] = useState(profile.businessHoursStart);
  const [businessHoursEnd, setBusinessHoursEnd] = useState(profile.businessHoursEnd);
  const [nameError, setNameError] = useState(false);
  const [websiteError, setWebsiteError] = useState(false);
  const [awayMessageError, setAwayMessageError] = useState(false);

  const timezoneOptions = (
    TIMEZONE_SUGGESTIONS.includes(timezone)
      ? [...TIMEZONE_SUGGESTIONS]
      : [timezone, ...TIMEZONE_SUGGESTIONS]
  ).map((zone) => ({ value: zone, label: zone }));

  const initialDaysKey = [...profile.businessDays].sort((a, b) => a - b).join(",");
  const currentDaysKey = [...businessDays].sort((a, b) => a - b).join(",");
  const isDirty =
    name !== profile.name ||
    websiteUrl !== (profile.websiteUrl ?? "") ||
    phone !== (profile.phone ?? "") ||
    tradeVertical !== profile.tradeVertical ||
    timezone !== profile.timezone ||
    serviceAreas !== profile.serviceAreas.join(", ") ||
    businessHours !== (profile.businessHours ?? "") ||
    awayMessageEnabled !== profile.awayMessageEnabled ||
    awayMessage !== profile.awayMessage ||
    currentDaysKey !== initialDaysKey ||
    businessHoursStart !== profile.businessHoursStart ||
    businessHoursEnd !== profile.businessHoursEnd;

  const mutation = useMutation({
    mutationFn: () =>
      updateWorkspaceProfile({
        data: {
          name: name.trim(),
          websiteUrl: websiteUrl.trim() ? websiteUrl.trim() : null,
          phone: phone.trim() ? phone.trim() : null,
          tradeVertical,
          timezone: timezone.trim(),
          serviceAreas: parseAreasInput(serviceAreas),
          businessHours: businessHours.trim() ? businessHours.trim() : null,
          awayMessageEnabled,
          awayMessage: awayMessage.trim(),
          businessDays: [...businessDays].sort((a, b) => a - b),
          businessHoursStart,
          businessHoursEnd,
        },
      }),
    onSuccess: async () => {
      toast.success("Workspace saved.");
      await queryClient.invalidateQueries({ queryKey: ["settings", "workspace"] });
      await router.invalidate();
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not save workspace.");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage) return;
    const missingName = !name.trim();
    const invalidWebsite = !isValidWebsiteUrl(websiteUrl);
    const missingAway = awayMessageEnabled && !awayMessage.trim();
    setNameError(missingName);
    setWebsiteError(invalidWebsite);
    setAwayMessageError(missingAway);
    if (missingName || invalidWebsite || missingAway) return;
    mutation.mutate();
  }

  function toggleBusinessDay(day: number) {
    if (!canManage) return;
    setBusinessDays((previous) => {
      if (previous.includes(day)) {
        if (previous.length === 1) return previous;
        return previous.filter((value) => value !== day);
      }
      return [...previous, day].sort((a, b) => a - b);
    });
  }

  return (
    <section aria-labelledby="settings-workspace-heading">
      <h2
        id="settings-workspace-heading"
        className="font-display text-base font-semibold tracking-tight text-foreground"
      >
        Workspace
      </h2>
      <form
        onSubmit={handleSubmit}
        aria-busy={mutation.isPending || undefined}
        className="mt-3 rounded-xl bg-surface-subtle p-4 sm:p-5"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="settings-name" className={LABEL_CLASS}>
              Workspace name
            </Label>
            <Input
              id="settings-name"
              type="text"
              required
              maxLength={120}
              aria-invalid={nameError || undefined}
              aria-describedby={nameError ? "settings-name-error" : undefined}
              disabled={!canManage}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (nameError) setNameError(false);
              }}
              className={FIELD_CLASS}
            />
            {nameError && (
              <p id="settings-name-error" role="alert" className="mt-1 text-xs text-destructive">
                Workspace name is required.
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="settings-trade" className={LABEL_CLASS}>
              Trade
            </Label>
            <Select
              value={tradeVertical}
              items={TRADE_OPTIONS}
              onValueChange={(next) => {
                if (
                  typeof next === "string" &&
                  (TRADE_VERTICALS as readonly string[]).includes(next)
                ) {
                  setTradeVertical(next as TradeVertical);
                }
              }}
            >
              <SelectTrigger
                id="settings-trade"
                disabled={!canManage}
                className={SELECT_TRIGGER_CLASS}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-lg bg-muted ring-0">
                {TRADE_OPTIONS.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="focus:bg-foreground/10 focus:text-foreground"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="settings-website" className={LABEL_CLASS}>
              Website
            </Label>
            <Input
              id="settings-website"
              type="text"
              inputMode="url"
              maxLength={500}
              disabled={!canManage}
              placeholder="https://example.com"
              aria-invalid={websiteError || undefined}
              aria-describedby={websiteError ? "settings-website-error" : undefined}
              value={websiteUrl}
              onChange={(event) => {
                setWebsiteUrl(event.target.value);
                if (websiteError) setWebsiteError(false);
              }}
              className={FIELD_CLASS}
            />
            {websiteError && (
              <p id="settings-website-error" role="alert" className="mt-1 text-xs text-destructive">
                Enter a valid http(s) URL.
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="settings-phone" className={LABEL_CLASS}>
              Phone
            </Label>
            <Input
              id="settings-phone"
              type="tel"
              autoComplete="tel"
              maxLength={40}
              disabled={!canManage}
              placeholder="+1 555 010 2000"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <Label htmlFor="settings-timezone" className={LABEL_CLASS}>
              Timezone
            </Label>
            <Select
              value={timezone}
              items={timezoneOptions}
              onValueChange={(next) => {
                if (typeof next === "string") setTimezone(next);
              }}
            >
              <SelectTrigger
                id="settings-timezone"
                disabled={!canManage}
                className={SELECT_TRIGGER_CLASS}
              >
                <SelectValue placeholder="America/New_York" />
              </SelectTrigger>
              <SelectContent className="max-h-72 rounded-lg bg-muted ring-0">
                {timezoneOptions.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="focus:bg-foreground/10 focus:text-foreground"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="settings-service-areas" className={LABEL_CLASS}>
              Service areas
            </Label>
            <Input
              id="settings-service-areas"
              type="text"
              disabled={!canManage}
              placeholder="Austin, Round Rock, Cedar Park"
              value={serviceAreas}
              onChange={(event) => setServiceAreas(event.target.value)}
              className={FIELD_CLASS}
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="settings-hours" className={LABEL_CLASS}>
              Business hours
            </Label>
            <Textarea
              id="settings-hours"
              rows={3}
              maxLength={2000}
              disabled={!canManage}
              placeholder="Mon–Fri 9:00–17:00"
              value={businessHours}
              onChange={(event) => setBusinessHours(event.target.value)}
              className={TEXTAREA_CLASS}
            />
          </div>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-foreground">Availability</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <fieldset className="m-0 min-w-0 border-0 p-0 sm:col-span-2">
              <legend className={LABEL_CLASS}>Business days</legend>
              <div className="flex w-fit flex-wrap gap-1 rounded-xl bg-muted p-1">
                {BUSINESS_DAY_OPTIONS.map((day) => {
                  const selected = businessDays.includes(day.value);
                  return (
                    <Button
                      key={day.value}
                      type="button"
                      variant="ghost"
                      aria-pressed={selected}
                      aria-label={day.label}
                      disabled={!canManage || (selected && businessDays.length === 1)}
                      onClick={() => toggleBusinessDay(day.value)}
                      className={cn(
                        "min-h-11 min-w-11 rounded-lg px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10",
                        selected
                          ? "bg-background text-foreground hover:bg-background"
                          : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                      )}
                    >
                      {day.label}
                    </Button>
                  );
                })}
              </div>
            </fieldset>
            <div>
              <Label htmlFor="settings-hours-start" className={LABEL_CLASS}>
                Opens
              </Label>
              <Input
                id="settings-hours-start"
                type="time"
                required
                disabled={!canManage}
                value={businessHoursStart}
                onChange={(event) => setBusinessHoursStart(event.target.value)}
                className={FIELD_CLASS}
              />
            </div>
            <div>
              <Label htmlFor="settings-hours-end" className={LABEL_CLASS}>
                Closes
              </Label>
              <Input
                id="settings-hours-end"
                type="time"
                required
                disabled={!canManage}
                value={businessHoursEnd}
                onChange={(event) => setBusinessHoursEnd(event.target.value)}
                className={FIELD_CLASS}
              />
            </div>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-foreground">After-hours auto-reply</h3>
          <div className="mt-3 space-y-4">
            <div className="flex min-h-11 items-center justify-between gap-3">
              <Label
                htmlFor="settings-away-enabled"
                className="text-sm font-medium text-foreground"
              >
                Auto-reply
              </Label>
              <Switch
                id="settings-away-enabled"
                className="after:-inset-y-[13px]"
                checked={awayMessageEnabled}
                disabled={!canManage}
                onCheckedChange={(checked) => {
                  setAwayMessageEnabled(checked);
                  if (!checked) setAwayMessageError(false);
                }}
              />
            </div>
            <div>
              <Label htmlFor="settings-away-message" className={LABEL_CLASS}>
                Message
              </Label>
              <Textarea
                id="settings-away-message"
                rows={3}
                required={awayMessageEnabled}
                maxLength={500}
                aria-invalid={awayMessageError || undefined}
                aria-describedby={awayMessageError ? "settings-away-message-error" : undefined}
                disabled={!canManage || !awayMessageEnabled}
                value={awayMessage}
                onChange={(event) => {
                  setAwayMessage(event.target.value);
                  if (awayMessageError && event.target.value.trim()) setAwayMessageError(false);
                }}
                className={TEXTAREA_CLASS}
              />
              {awayMessageError && (
                <p
                  id="settings-away-message-error"
                  role="alert"
                  className="mt-1 text-xs text-destructive"
                >
                  Auto-reply message is required.
                </p>
              )}
            </div>
          </div>
        </div>

        {canManage && (
          <div className="mt-5 flex justify-end">
            <Button
              type="submit"
              disabled={mutation.isPending || !isDirty}
              className="min-h-11 gap-2 px-5 text-sm sm:min-h-10"
            >
              {mutation.isPending && (
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              )}
              Save
            </Button>
          </div>
        )}
      </form>
    </section>
  );
}
