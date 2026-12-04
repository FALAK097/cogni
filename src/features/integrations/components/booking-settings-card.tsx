"use client";

import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { queryKeys } from "@/lib/query-keys";
import { useActiveWorkspaceId } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

export type BookingSettings = {
  enabled: boolean;
  timezone: string;
  durationMinutes: number;
  bufferMinutes: number;
  minimumNoticeMinutes: number;
  allowedDays?: number[];
  workingHours: { start: string; end: string; weekdays: number[] };
  handoffFallback: string;
  notificationChannel: "INBOX";
};

const DAY_NAMES = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

export function BookingSettingsCard() {
  const workspaceId = useActiveWorkspaceId();
  const query = useQuery<{ settings: BookingSettings }>({
    queryKey: queryKeys.integrations.bookingSettings(),
    queryFn: async () => {
      const response = await fetch("/api/dashboard/booking");
      if (!response.ok) throw new Error("Could not load booking settings.");
      return response.json() as Promise<{ settings: BookingSettings }>;
    },
  });

  if (query.isLoading) return <BookingSettingsSkeleton />;
  if (!query.data) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-4 border-l-2 border-destructive py-1 pl-3 text-sm text-destructive"
      >
        <p>Booking settings unavailable.</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          {query.isFetching ? "Retrying…" : "Retry"}
        </Button>
      </div>
    );
  }

  return (
    <section aria-labelledby="booking-settings-heading" className="space-y-6">
      <div className="border-b border-border pb-4">
        <h2 id="booking-settings-heading" className="text-base font-semibold tracking-tight">
          Booking
        </h2>
      </div>

      {query.isError ? (
        <output className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-destructive py-1 pl-3 text-sm text-destructive">
          <p>Couldn&apos;t refresh booking settings.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            {query.isFetching ? "Retrying…" : "Retry"}
          </Button>
        </output>
      ) : null}

      <BookingForm
        key={JSON.stringify(query.data.settings)}
        initial={query.data.settings}
        workspaceId={workspaceId}
      />
    </section>
  );
}

function BookingSettingsSkeleton() {
  return (
    <output aria-busy="true" aria-label="Loading booking settings" className="block space-y-6">
      <div aria-hidden="true" className="border-b border-border pb-4">
        <Skeleton className="h-5 w-24" />
      </div>
      <div aria-hidden="true" className="flex items-center justify-between py-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-5 w-9 rounded-full" />
      </div>
      <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
        ))}
      </div>
      <Skeleton aria-hidden="true" className="h-9 w-28 rounded-md" />
    </output>
  );
}

function BookingForm({
  initial,
  workspaceId,
}: {
  initial: BookingSettings;
  workspaceId: string | null;
}) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (settings: BookingSettings) => {
      const response = await fetch("/api/dashboard/booking", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not save booking settings.");
      return body;
    },
    onSuccess: () => {
      if (workspaceId) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.widget.config(workspaceId) });
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.integrations.bookingSettings() });
    },
  });

  const form = useForm({
    defaultValues: {
      ...initial,
      bufferMinutes: initial.bufferMinutes ?? 15,
      allowedDays: initial.allowedDays ?? initial.workingHours.weekdays ?? [1, 2, 3, 4, 5],
      handoffFallback:
        initial.handoffFallback ||
        "No slots currently available. A team member will follow up with you directly in this chat.",
      notificationChannel: initial.notificationChannel || "INBOX",
    },
    onSubmit: async ({ value }) => {
      const allowed = value.allowedDays ?? value.workingHours.weekdays;
      await mutation.mutateAsync({
        ...value,
        workingHours: {
          ...value.workingHours,
          weekdays: allowed,
        },
      });
    },
  });

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="enabled">
        {(field) => (
          <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
            <Label htmlFor="booking-enabled" className="cursor-pointer text-sm font-medium">
              Enable appointment booking
            </Label>
            <Switch
              id="booking-enabled"
              checked={field.state.value}
              onCheckedChange={field.handleChange}
            />
          </div>
        )}
      </form.Field>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <form.Field name="timezone">
          {(field) => (
            <Field label="Timezone" htmlFor="booking-timezone">
              <Input
                id="booking-timezone"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                placeholder="UTC"
                className="h-9 text-sm"
              />
            </Field>
          )}
        </form.Field>

        <form.Field name="durationMinutes">
          {(field) => (
            <Field label="Meeting length (min)" htmlFor="booking-duration">
              <Input
                id="booking-duration"
                type="number"
                min={15}
                max={240}
                value={field.state.value}
                onChange={(event) => field.handleChange(Number(event.target.value))}
                className="h-9 text-sm tabular-nums"
              />
            </Field>
          )}
        </form.Field>

        <form.Field name="bufferMinutes">
          {(field) => (
            <Field label="Buffer (min)" htmlFor="booking-buffer">
              <Input
                id="booking-buffer"
                type="number"
                min={0}
                max={120}
                value={field.state.value}
                onChange={(event) => field.handleChange(Number(event.target.value))}
                className="h-9 text-sm tabular-nums"
              />
            </Field>
          )}
        </form.Field>

        <form.Field name="workingHours.start">
          {(field) => (
            <Field label="Start time" htmlFor="booking-start">
              <Input
                id="booking-start"
                type="time"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                className="h-9 text-sm tabular-nums"
              />
            </Field>
          )}
        </form.Field>

        <form.Field name="workingHours.end">
          {(field) => (
            <Field label="End time" htmlFor="booking-end">
              <Input
                id="booking-end"
                type="time"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                className="h-9 text-sm tabular-nums"
              />
            </Field>
          )}
        </form.Field>
      </div>

      <form.Field name="allowedDays">
        {(field) => {
          const selected = field.state.value ?? [1, 2, 3, 4, 5];
          const toggleDay = (day: number) => {
            const next = selected.includes(day)
              ? selected.filter((d) => d !== day)
              : [...selected, day].sort();
            if (next.length > 0) {
              field.handleChange(next);
            }
          };

          return (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Available days</Label>
              <div className="flex flex-wrap gap-1.5">
                {DAY_NAMES.map((day) => {
                  const active = selected.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      className={cn(
                        "h-8 min-w-10 rounded-md px-2.5 text-xs font-medium transition-colors",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }}
      </form.Field>

      <form.Field name="handoffFallback">
        {(field) => (
          <Field label="Handoff fallback message" htmlFor="booking-fallback">
            <Textarea
              id="booking-fallback"
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
              rows={2}
              className="resize-none text-sm"
            />
          </Field>
        )}
      </form.Field>

      {mutation.isError ? (
        <p
          role="alert"
          className="border-l-2 border-destructive py-0.5 pl-3 text-xs text-destructive"
        >
          {mutation.error.message}
        </p>
      ) : null}

      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={mutation.isPending}>
          {mutation.isPending ? "Saving…" : "Save changes"}
        </Button>
        {mutation.isSuccess ? (
          <output aria-live="polite" className="text-xs text-muted-foreground">
            Saved
          </output>
        ) : null}
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </Label>
      {children}
    </div>
  );
}
