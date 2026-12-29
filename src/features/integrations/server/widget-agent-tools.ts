import { tool, type Tool } from "ai";

import { getComposioProviderBySlug } from "@/features/integrations/server/composio-connections";
import { createApprovalRequest } from "@/features/integrations/server/approval-service";
import { executeApprovedTool } from "@/features/integrations/server/tool-executor";
import {
  getWidgetToolInputSchema,
  integrationTools,
  summarizeToolInput,
  type IntegrationToolDefinition,
  type ToolActionType,
} from "@/features/integrations/server/tool-registry";
import type { Db } from "@/lib/db/client";
import { env } from "@/lib/env/server";

const WIDGET_TOOL_NAMES: Partial<Record<ToolActionType, string>> = {
  "calendar.find_availability": "checkCalendarAvailability",
  "calendar.create": "requestCalendarBooking",
};

function widgetToolName(actionType: ToolActionType) {
  const explicit = WIDGET_TOOL_NAMES[actionType];
  if (explicit) return explicit;
  const words = actionType.split(/[._-]+/).filter(Boolean);
  return words
    .map((word, index) => (index === 0 ? word : `${word.charAt(0).toUpperCase()}${word.slice(1)}`))
    .join("");
}

function normalizeProviderKey(provider: string) {
  if (provider.startsWith("composio:")) {
    return getComposioProviderBySlug(provider) ?? provider;
  }
  return provider;
}

function buildApprovalMessage(tool: IntegrationToolDefinition, approvalId: string) {
  if (tool.actionType === "calendar.create") {
    return {
      status: "PENDING_APPROVAL",
      approvalId,
      message: "The workspace team must approve this booking before it is created.",
    };
  }
  return {
    status: "PENDING_APPROVAL",
    approvalId,
    message: `The workspace team must approve this action before it runs.`,
  };
}

/**
 * Binds every enabled tool backed by a connected integration (plus the local
 * mock calendar in development). Approval-mode tools queue approvals instead of
 * executing, and disabled tool policies are never exposed to the model.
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
  const [connections, policies] = await Promise.all([
    db.query.integration.findMany({
      where: (fields, { eq }) => eq(fields.workspaceId, workspaceId),
      columns: { provider: true, status: true },
    }),
    db.query.integrationToolPolicy.findMany({
      where: (fields, { eq }) => eq(fields.workspaceId, workspaceId),
      columns: { provider: true, toolName: true, enabled: true, executionMode: true },
    }),
  ]);

  const connectedProviders = new Set(
    connections
      .filter((connection) => connection.status === "CONNECTED")
      .map((connection) => normalizeProviderKey(connection.provider)),
  );
  const policyByKey = new Map(
    policies.map((policy) => [
      `${normalizeProviderKey(policy.provider)}:${policy.toolName}`,
      policy,
    ]),
  );

  const agentTools: Record<string, Tool> = {};

  for (const definition of integrationTools) {
    if (definition.provider === "INTERNAL" || !definition.composioToolSlug) continue;
    const provider = definition.provider;
    const connected =
      connectedProviders.has(provider) ||
      (provider === "GOOGLE_CALENDAR" && env.ENV === "development");
    if (definition.requiresConnection && !connected) continue;

    const policy = policyByKey.get(`${provider}:${definition.actionType}`);
    if (policy?.enabled === false) continue;
    const executionMode: "AUTO" | "APPROVAL" =
      policy?.executionMode === "AUTO" || policy?.executionMode === "APPROVAL"
        ? policy.executionMode
        : definition.requiresApproval
          ? "APPROVAL"
          : "AUTO";

    const name = widgetToolName(definition.actionType);
    const description = `${definition.description}${
      executionMode === "APPROVAL"
        ? " Requires workspace approval before it runs. Clearly say when a request is pending approval."
        : ""
    }`;

    agentTools[name] = tool({
      description,
      inputSchema: getWidgetToolInputSchema(definition),
      execute: async (input) => {
        const toolInput: Record<string, unknown> = {
          ...(input as Record<string, unknown>),
          conversationId,
        };
        if (definition.actionType === "calendar.create") {
          toolInput.createMeetingRoom = toolInput.createMeetingRoom ?? true;
        }

        if (executionMode === "APPROVAL") {
          const detail = summarizeToolInput(definition, toolInput);
          const summary = detail ? `${definition.label}: ${detail}` : definition.label;
          const { approval } = await createApprovalRequest({
            db,
            workspaceId,
            actionType: definition.actionType,
            input: toolInput,
            summary,
            conversationId,
            agentRunId: agentRunId ?? undefined,
          });
          return buildApprovalMessage(definition, approval.id);
        }

        const idempotencyKey =
          definition.actionType === "calendar.find_availability"
            ? `widget:availability:${conversationId}:${String(input.startAt ?? "")}:${String(input.endAt ?? "")}`
            : `widget:${definition.actionType}:${conversationId}:${crypto.randomUUID()}`;
        const action = await executeApprovedTool({
          db,
          workspaceId,
          actionType: definition.actionType,
          input: toolInput,
          idempotencyKey,
          requestedById: agentRunId ?? `widget:${conversationId}`,
        });
        const parsedResult = action.result ? (JSON.parse(action.result) as unknown) : null;
        if (definition.actionType === "calendar.find_availability") {
          return { status: action.status, availability: parsedResult };
        }
        return { status: action.status, result: parsedResult };
      },
    });
  }

  return agentTools;
}
