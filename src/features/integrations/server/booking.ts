import { z } from "zod";

const workingHoursSchema = z.object({
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).default([1, 2, 3, 4, 5]),
});

export const bookingSettingsReadSchema = z.object({
  enabled: z.boolean(),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
        return true;
      } catch {
        return false;
      }
    }, "Enter a valid IANA timezone."),
  durationMinutes: z.number().int().min(15).max(240),
  bufferMinutes: z.number().int().min(0).max(120).default(15),
  minimumNoticeMinutes: z.number().int().min(0).max(10_080).default(60),
  allowedDays: z.array(z.number().int().min(0).max(6)).min(1).optional(),
  workingHours: workingHoursSchema,
  handoffFallback: z
    .string()
    .trim()
    .max(500)
    .default(
      "No slots currently available. A team member will follow up with you directly in this chat.",
    ),
  notificationChannel: z.literal("INBOX").default("INBOX"),
});

/**
 * Stored settings may predate the interval constraint, so reads stay permissive:
 * the dashboard must still load the current values so an operator can correct them.
 */
export type AppointmentNotificationPayload = {
  workflowRunId: string;
  conversationId: string;
  title: string;
  startAt: string;
  endAt: string;
  attendeeEmail: string;
  timezone: string;
  status: "REQUESTED" | "CONFIRMED" | "FAILED" | "CANCELLED";
  notificationChannel: "INBOX" | "EMAIL" | "SLACK";
};

export const appointmentWorkflowInputSchema = z.object({
  conversationId: z.string().min(1),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  attendeeEmail: z.string().email(),
  title: z.string().trim().min(1).max(200).default("Customer meeting"),
  timezone: z.string().trim().min(1).max(80),
  handoffFallback: z.string().trim().max(500),
  // Legacy runs may store EMAIL or SLACK; keep them parseable so handoff still fires.
  notificationChannel: z.enum(["INBOX", "EMAIL", "SLACK"]),
});
