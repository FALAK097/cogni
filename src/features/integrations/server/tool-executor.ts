import { and, eq } from "drizzle-orm";

import {
  appendConversationMessage,
  updateConversationState,
  type MessageJson,
} from "@/features/conversations/server/conversation-service";
import { changeContactTag } from "@/features/contacts/server/contact-tags";
import {
  getIntegrationProviderCandidates,
  loadComposioSdk,
} from "@/features/integrations/server/composio-connections";
import {
  getIntegrationTool,
  parseToolInput,
  toComposioArguments,
  type ToolActionType,
} from "@/features/integrations/server/tool-registry";
import {
  ACTION_OUTCOME_UNKNOWN_MESSAGE,
  getActionExecutionDecision,
} from "@/features/integrations/action-recovery";
import type { Db } from "@/lib/db/client";
import { contact, integrationAction } from "@/lib/db/schema";
import { env } from "@/lib/env/server";
import { getCalendarAdapter } from "./calendar-adapter";

export class ActionOutcomeUnknownError extends Error {
  constructor() {
    super(ACTION_OUTCOME_UNKNOWN_MESSAGE);
    this.name = "ActionOutcomeUnknownError";
  }
}

class ActionNotSentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ActionNotSentError";
  }
}

function requiredString(input: Record<string, unknown>, key: string) {
  const value = input[key];
  if (typeof value !== "string" || value.length === 0) throw new Error(`Missing ${key}.`);
  return value;
}

async function requireConversation(db: Db, workspaceId: string, conversationId: string) {
  const result = await db.query.conversation.findFirst({
    where: (fields, { eq, and }) =>
      and(eq(fields.id, conversationId), eq(fields.workspaceId, workspaceId)),
    with: { contact: true },
  });
  if (!result) throw new Error("Conversation not found.");
  return result;
}

async function executeInternalTool({
  db,
  workspaceId,
  actionType,
  input,
}: {
  db: Db;
  workspaceId: string;
  actionType: string;
  input: Record<string, unknown>;
}) {
  const conversationId = requiredString(input, "conversationId");
  const currentConversation = await requireConversation(db, workspaceId, conversationId);

  if (actionType === "conversation.assign") {
    const membershipId = requiredString(input, "membershipId");
    const membership = await db.query.workspaceMember.findFirst({
      where: (fields, { eq, and }) =>
        and(eq(fields.id, membershipId), eq(fields.workspaceId, workspaceId)),
      columns: { id: true },
    });
    if (!membership) throw new Error("Teammate is not in this workspace.");
    await updateConversationState({
      db,
      workspaceId,
      conversationId,
      changes: {
        assignedMemberId: membershipId,
        status: "ASSIGNED",
        snoozedUntil: null,
        updatedAt: new Date().toISOString(),
      },
    });
    return { conversationId, assignedMemberId: membershipId };
  }

  if (actionType === "conversation.note") {
    const message = requiredString(input, "message");
    const note: MessageJson = {
      id: crypto.randomUUID(),
      body: message,
      authorType: "TEAM",
      authorName: "Spark",
      visibility: "INTERNAL",
      createdAt: new Date().toISOString(),
    };
    await appendConversationMessage({
      db,
      workspaceId,
      conversationId,
      message: note,
      updateLastMessageAt: false,
    });
    return { conversationId, noteId: note.id };
  }

  if (actionType === "contact.update") {
    const name = typeof input.name === "string" ? input.name : currentConversation.contact.name;
    const email = typeof input.email === "string" ? input.email : currentConversation.contact.email;
    const phone = typeof input.phone === "string" ? input.phone : currentConversation.contact.phone;
    await db
      .update(contact)
      .set({ name, email, phone, updatedAt: new Date().toISOString() })
      .where(
        and(eq(contact.id, currentConversation.contactId), eq(contact.workspaceId, workspaceId)),
      );
    return { contactId: currentConversation.contactId, name, email, phone };
  }

  if (actionType === "contact.add_tag") {
    const tag = requiredString(input, "tag");
    const result = await changeContactTag({
      db,
      workspaceId,
      contactId: currentConversation.contactId,
      action: "add",
      tag,
    });
    if (result.kind === "limit") throw new Error("This contact already has 50 tags.");
    if (result.kind === "not-found") throw new Error("Contact not found in this workspace.");
    return { contactId: currentConversation.contactId, tags: result.tags };
  }

  if (actionType === "conversation.set_status") {
    const status = requiredString(input, "status");
    if (status !== "OPEN" && status !== "ASSIGNED" && status !== "CLOSED") {
      throw new Error("Unsupported conversation status.");
    }
    await updateConversationState({
      db,
      workspaceId,
      conversationId,
      changes: { status, snoozedUntil: null, updatedAt: new Date().toISOString() },
    });
    return { conversationId, status };
  }

  if (actionType === "conversation.set_ai_paused") {
    const paused = input.paused;
    if (typeof paused !== "boolean") throw new Error("Missing paused state.");
    await updateConversationState({
      db,
      workspaceId,
      conversationId,
      changes: { aiPaused: paused, updatedAt: new Date().toISOString() },
    });
    return { conversationId, paused };
  }

  throw new Error("Unsupported internal tool.");
}

async function executeComposioTool({
  db,
  workspaceId,
  provider,
  actionType,
  input,
}: {
  db: Db;
  workspaceId: string;
  provider: string;
  actionType: ToolActionType;
  input: Record<string, unknown>;
}) {
  if (!env.COMPOSIO_API_KEY) throw new ActionNotSentError("Composio is not configured.");
  const tool = getIntegrationTool(actionType);
  if (!tool?.composioToolSlug || tool.provider !== provider) {
    throw new ActionNotSentError(`Unsupported ${provider} action.`);
  }
  const connection = await db.query.integration.findFirst({
    where: (fields, { and: andOp, eq: eqOp, inArray: inArrayOp }) =>
      andOp(
        eqOp(fields.workspaceId, workspaceId),
        inArrayOp(fields.provider, getIntegrationProviderCandidates(provider)),
      ),
  });
  if (!connection?.connectedAccountId || connection.status !== "CONNECTED") {
    throw new ActionNotSentError(`${provider} is not connected.`);
  }
  const { Composio } = await loadComposioSdk();
  const composio = new Composio({ apiKey: env.COMPOSIO_API_KEY });
  const args = toComposioArguments(actionType, input) as Record<string, unknown>;
  if (actionType === "email.send") {
    if (!args.from) {
      if (!env.RESEND_FROM_EMAIL) {
        throw new ActionNotSentError(
          "Resend needs a sender address. Add a from address or configure RESEND_FROM_EMAIL.",
        );
      }
      args.from = env.RESEND_FROM_EMAIL;
    }
    if (!args.reply_to && env.RESEND_REPLY_TO) args.reply_to = env.RESEND_REPLY_TO;
  }
  try {
    const result = await composio.tools.execute(
      tool.composioToolSlug,
      {
        userId: workspaceId,
        connectedAccountId: connection.connectedAccountId,
        version: connection.toolkitVersion ?? "latest",
        dangerouslySkipVersionCheck: connection.toolkitVersion === null,
        arguments: args,
      },
      { signal: AbortSignal.timeout(20_000) },
    );
    if (!result.successful) {
      // A failure envelope for a mutating call does not guarantee the upstream
      // change was not committed, so the outcome is unknown and must not be
      // retried blindly.
      if (tool.mutatesExternalState) throw new ActionOutcomeUnknownError();
      throw new ActionNotSentError(result.error ?? `${provider} action failed.`);
    }
    return result;
  } catch (error) {
    if (error instanceof ActionNotSentError || error instanceof ActionOutcomeUnknownError) {
      throw error;
    }
    if (tool.mutatesExternalState) throw new ActionOutcomeUnknownError();
    throw new ActionNotSentError(
      error instanceof Error ? error.message : `${provider} action failed.`,
    );
  }
}

async function executeCalendarTool({
  db,
  workspaceId,
  actionType,
  input,
}: {
  db: Db;
  workspaceId: string;
  actionType: ToolActionType;
  input: Record<string, unknown>;
}) {
  try {
    return await executeComposioTool({
      db,
      workspaceId,
      provider: "GOOGLE_CALENDAR",
      actionType,
      input,
    });
  } catch (error) {
    if (error instanceof ActionOutcomeUnknownError || env.ENV !== "development") throw error;
  }

  const adapter = await getCalendarAdapter(workspaceId, db);
  if (actionType === "calendar.find_availability") {
    return await adapter.findAvailability({
      startAt: input.startAt as string,
      endAt: input.endAt as string,
      timezone: input.timezone as string,
      calendarIds: input.calendarIds as string[] | undefined,
      durationMinutes: input.durationMinutes as number | undefined,
      bufferMinutes: input.bufferMinutes as number | undefined,
      allowedDays: input.allowedDays as number[] | undefined,
      workingHours: input.workingHours as { start: string; end: string } | undefined,
    });
  }

  if (actionType === "calendar.create") {
    return await adapter.createEvent({
      title: input.title as string,
      startAt: input.startAt as string,
      endAt: input.endAt as string,
      attendeeEmail: input.attendeeEmail as string,
      timezone: input.timezone as string,
      description: input.description as string | undefined,
      createMeetingRoom: input.createMeetingRoom as boolean | undefined,
      conversationId: input.conversationId as string | undefined,
    });
  }

  throw new Error(`Unsupported calendar action: ${actionType}`);
}

export async function executeApprovedTool({
  db,
  workspaceId,
  actionType,
  input,
  idempotencyKey,
  requestedById,
}: {
  db: Db;
  workspaceId: string;
  actionType: string;
  input: unknown;
  idempotencyKey: string;
  requestedById: string;
}) {
  const parsed = parseToolInput(actionType, input);
  const existing = await db.query.integrationAction.findFirst({
    where: (fields, { eq, and }) =>
      and(eq(fields.workspaceId, workspaceId), eq(fields.idempotencyKey, idempotencyKey)),
  });
  const recovery = getActionExecutionDecision(
    existing?.status,
    existing?.provider ?? parsed.tool.provider,
    existing?.actionType ?? parsed.tool.actionType,
  );
  if (recovery === "RETURN_COMPLETED" && existing) return existing;
  if (recovery === "BLOCK_RUNNING") throw new Error("This action is already running.");
  if (recovery === "RECONCILE_UNKNOWN") {
    if (existing?.status === "FAILED") {
      await db
        .update(integrationAction)
        .set({
          status: "UNKNOWN",
          errorMessage: ACTION_OUTCOME_UNKNOWN_MESSAGE,
          updatedAt: new Date().toISOString(),
        })
        .where(
          and(
            eq(integrationAction.id, existing.id),
            eq(integrationAction.workspaceId, workspaceId),
            eq(integrationAction.status, existing.status),
          ),
        );
    }
    throw new ActionOutcomeUnknownError();
  }

  const policy = await db.query.integrationToolPolicy.findFirst({
    where: (fields, { and: andOp, eq: eqOp }) =>
      andOp(
        eqOp(fields.workspaceId, workspaceId),
        eqOp(fields.provider, parsed.tool.provider),
        eqOp(fields.toolName, parsed.tool.actionType),
      ),
    columns: { enabled: true },
  });
  if (policy && !policy.enabled) {
    throw new Error("This action is disabled for this workspace.");
  }

  const now = new Date().toISOString();
  const [action] = existing
    ? await db
        .update(integrationAction)
        .set({ status: "RUNNING", errorMessage: null, updatedAt: now })
        .where(
          and(
            eq(integrationAction.id, existing.id),
            eq(integrationAction.workspaceId, workspaceId),
            eq(integrationAction.status, existing.status),
          ),
        )
        .returning()
    : await db
        .insert(integrationAction)
        .values({
          id: crypto.randomUUID(),
          workspaceId,
          provider: parsed.tool.provider,
          actionType: parsed.tool.actionType,
          idempotencyKey,
          requestedById,
          payload: JSON.stringify(parsed.input),
          status: "RUNNING",
          updatedAt: now,
        })
        .onConflictDoNothing()
        .returning();
  if (!action) throw new Error("This action is already running.");

  try {
    const result =
      parsed.tool.provider === "INTERNAL"
        ? await executeInternalTool({ db, workspaceId, actionType, input: parsed.input })
        : parsed.tool.provider === "GOOGLE_CALENDAR"
          ? await executeCalendarTool({
              db,
              workspaceId,
              actionType: parsed.tool.actionType,
              input: parsed.input,
            })
          : await executeComposioTool({
              db,
              workspaceId,
              provider: parsed.tool.provider,
              actionType: parsed.tool.actionType,
              input: parsed.input,
            });
    const [completed] = await db
      .update(integrationAction)
      .set({
        status: "COMPLETED",
        result: JSON.stringify(result),
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(eq(integrationAction.id, action.id), eq(integrationAction.workspaceId, workspaceId)),
      )
      .returning();
    return completed;
  } catch (error) {
    const outcomeUnknown = error instanceof ActionOutcomeUnknownError;
    const notSent = error instanceof ActionNotSentError;
    const message = outcomeUnknown
      ? ACTION_OUTCOME_UNKNOWN_MESSAGE
      : error instanceof Error
        ? error.message
        : "Tool execution failed.";
    await db
      .update(integrationAction)
      .set({
        status: outcomeUnknown ? "UNKNOWN" : notSent ? "NOT_SENT" : "FAILED",
        errorMessage: message,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(eq(integrationAction.id, action.id), eq(integrationAction.workspaceId, workspaceId)),
      );
    throw error;
  }
}
