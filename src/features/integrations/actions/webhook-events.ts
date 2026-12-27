export const WEBHOOK_EVENTS = [
  "lead.created",
  "conversation.escalated",
  "booking.created",
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];
