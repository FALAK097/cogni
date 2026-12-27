import { tool } from "ai";
import { z } from "zod";

import { createApprovalRequest } from "@/features/integrations/server/approval-service";
import { executeApprovedTool } from "@/features/integrations/server/tool-executor";
import type { Db } from "@/lib/db/client";
import { env } from "@/lib/env/server";

const availabilityInput = z
  .object({
    startAt: z.iso.datetime().describe("Start of the search window as an ISO timestamp."),
    endAt: z.iso.datetime().describe("End of the search window as an ISO timestamp."),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .describe("IANA timezone, for example America/New_York."),
  })
  .refine((value) => new Date(value.endAt) > new Date(value.startAt), {
    message: "The end of the search window must be after its start.",
  });

const bookingInput = z
  .object({
    title: z.string().trim().min(1).max(200),
    startAt: z.iso.datetime(),
    endAt: z.iso.datetime(),
    attendeeEmail: z.email(),
    timezone: z.string().trim().min(1).max(80),
    description: z.string().trim().max(5_000).optional(),
  })
  .refine((value) => new Date(value.endAt) > new Date(value.startAt), {
    message: "The meeting end time must be after the start.",
  });

/**
 * Binds only tools backed by a connected integration and enabled by the workspace's
 * tool policy. Development keeps the mock calendar path available for local testing.
 */
export async function createWidgetAgentTools({
  db,
  workspaceId,
  conversationId,
  agentRunId,
}: {
  db: Db;
  workspaceId: string;
  conversationId: string;
  agentRunId: string | null;
}) {
  const connection = await db.query.integration.findFirst({
    where: (fields, { and, eq }) =>
      and(eq(fields.workspaceId, workspaceId), eq(fields.provider, "GOOGLE_CALENDAR")),
    columns: { status: true },
  });
  const calendarConnected = connection?.status === "CONNECTED";
  if (!calendarConnected && env.ENV !== "development") {
    return {};
  }

  const policies = await db.query.integrationToolPolicy.findMany({
    where: (fields, { eq }) => eq(fields.workspaceId, workspaceId),
    columns: { provider: true, toolName: true, enabled: true, executionMode: true },
  });
  const policyFor = (toolName: string) =>
    policies.find(
      (policy) => policy.provider === "GOOGLE_CALENDAR" && policy.toolName === toolName,
    );

  const availabilityPolicy = policyFor("calendar.find_availability");
  const bookingPolicy = policyFor("calendar.create");

  const availabilityTool = tool({
    description:
      "Check free time in the workspace's connected Google Calendar. Use only after the visitor gives a date range and timezone.",
    inputSchema: availabilityInput,
    execute: async (input) => {
      const action = await executeApprovedTool({
        db,
        workspaceId,
        actionType: "calendar.find_availability",
        input: { ...input, conversationId, calendarIds: ["primary"] },
        idempotencyKey: `widget:availability:${conversationId}:${input.startAt}:${input.endAt}`,
        requestedById: agentRunId ?? `widget:${conversationId}`,
      });
      return {
        status: action.status,
        availability: action.result ? (JSON.parse(action.result) as unknown) : null,
      };
    },
  });

  const bookingTool = tool({
    description:
      "Request approval to create a Google Calendar meeting. Use only after the visitor explicitly confirms the title, exact times, timezone, and attendee email.",
    inputSchema: bookingInput,
    execute: async (input) => {
      const { approval } = await createApprovalRequest({
        db,
        workspaceId,
        actionType: "calendar.create",
        input: { ...input, conversationId, createMeetingRoom: true },
        summary: `Create ${input.title} with ${input.attendeeEmail} at ${input.startAt}`,
        conversationId,
        agentRunId: agentRunId ?? undefined,
      });
      return {
        status: "PENDING_APPROVAL",
        approvalId: approval.id,
        message: "The workspace team must approve this booking before it is created.",
      };
    },
  });

  const allowAvailability =
    availabilityPolicy?.enabled !== false && availabilityPolicy?.executionMode !== "APPROVAL";
  const allowBooking = bookingPolicy?.enabled !== false;

  return {
    ...(allowAvailability ? { checkCalendarAvailability: availabilityTool } : {}),
    ...(allowBooking ? { requestCalendarBooking: bookingTool } : {}),
  };
}
