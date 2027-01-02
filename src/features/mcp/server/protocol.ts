import {
  MCP_DEFAULT_PROTOCOL_VERSION,
  MCP_SERVER_NAME,
  MCP_SERVER_VERSION,
  MCP_SUPPORTED_PROTOCOL_VERSIONS,
  getMcpToolCatalogEntry,
} from "@/features/mcp/constants";
import {
  MCP_TOOLS,
  McpToolError,
  executeMcpTool,
  getMcpToolSchema,
  type McpToolDefinition,
} from "@/features/mcp/server/tools";
import type { McpAuthContext } from "@/features/mcp/server/tokens";
import { logError } from "@/lib/logging/logger";

export type JsonRpcId = string | number | null;

export type JsonRpcResponse =
  | {
      jsonrpc: "2.0";
      id: JsonRpcId;
      result: unknown;
    }
  | {
      jsonrpc: "2.0";
      id: JsonRpcId;
      error: {
        code: number;
        message: string;
        data?: unknown;
      };
    };

class JsonRpcError extends Error {
  code: number;
  data?: unknown;

  constructor(code: number, message: string, data?: unknown) {
    super(message);
    this.name = "JsonRpcError";
    this.code = code;
    this.data = data;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorResponse(
  id: JsonRpcId,
  code: number,
  message: string,
  data?: unknown,
): JsonRpcResponse {
  return {
    jsonrpc: "2.0",
    id,
    error: data === undefined ? { code, message } : { code, message, data },
  };
}

function resultResponse(id: JsonRpcId, result: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id, result };
}

function buildToolDescriptor(tool: McpToolDefinition) {
  const catalog = getMcpToolCatalogEntry(tool.name);
  const rawSchema = getMcpToolSchema(tool) as Record<string, unknown>;
  const inputSchema = { ...rawSchema };
  delete inputSchema.$schema;
  return {
    name: tool.name,
    title: catalog?.title ?? tool.name,
    description: catalog?.description ?? "",
    inputSchema,
    annotations: {
      title: catalog?.title ?? tool.name,
      readOnlyHint: tool.scope === "read",
      destructiveHint: false,
      idempotentHint: tool.scope === "read",
      openWorldHint: false,
    },
  };
}

// Tool schemas are static; convert Zod to JSON Schema once per isolate instead
// of on every tools/list request.
const TOOL_DESCRIPTORS = MCP_TOOLS.map(buildToolDescriptor);

const RESOURCES = [
  {
    uri: "cogni://workspace/overview",
    name: "Workspace overview",
    description: "Workspace profile, inbox, lead, and knowledge totals, widget status, and team.",
    mimeType: "application/json",
  },
  {
    uri: "cogni://knowledge/sources",
    name: "Knowledge sources",
    description: "Knowledge sources with status, source type, URL, and chunk counts.",
    mimeType: "application/json",
  },
  {
    uri: "cogni://knowledge/qa",
    name: "Q&A pairs",
    description: "Saved question-and-answer pairs with category and enabled state.",
    mimeType: "application/json",
  },
  {
    uri: "cogni://agent/settings",
    name: "Agent settings",
    description: "Spark draft configuration, widget settings and publication status.",
    mimeType: "application/json",
  },
  {
    uri: "cogni://insights/latest",
    name: "Latest insights",
    description: "Support analytics for the last 30 days.",
    mimeType: "application/json",
  },
  {
    uri: "cogni://leads",
    name: "Leads",
    description: "Captured leads with status, urgency, tags and custom fields.",
    mimeType: "application/json",
  },
] as const;

const RESOURCE_TEMPLATES = [
  {
    uriTemplate: "cogni://conversations/{conversationId}",
    name: "Conversation",
    description: "A conversation with contact context and recent messages.",
    mimeType: "application/json",
  },
] as const;

const PROMPTS = [
  {
    name: "triage_inbox",
    title: "Triage inbox",
    description:
      "Review open and unread conversations, prioritize urgent or escalated items, and recommend next actions.",
    arguments: [],
  },
  {
    name: "draft_grounded_reply",
    title: "Draft grounded reply",
    description:
      "Read a conversation, search the knowledge base, and prepare a grounded reply for review.",
    arguments: [
      {
        name: "conversationId",
        description: "Conversation to respond to.",
        required: true,
      },
      {
        name: "intent",
        description: "Goal of the reply.",
        required: false,
      },
    ],
  },
  {
    name: "close_knowledge_gaps",
    title: "Close knowledge gaps",
    description: "Review recent leads and conversations, find missing answers, and add Q&A pairs.",
    arguments: [],
  },
  {
    name: "weekly_insights_review",
    title: "Weekly insights review",
    description:
      "Summarize support metrics, top questions, negative feedback and knowledge gaps, then suggest concrete fixes.",
    arguments: [
      {
        name: "rangeDays",
        description: "7, 30 or 90 days. Defaults to 30.",
        required: false,
      },
    ],
  },
] as const;

function chooseProtocolVersion(params: unknown) {
  if (isRecord(params) && typeof params.protocolVersion === "string") {
    if ((MCP_SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(params.protocolVersion)) {
      return params.protocolVersion;
    }
  }
  return MCP_DEFAULT_PROTOCOL_VERSION;
}

function handleInitialize(params: unknown) {
  return {
    protocolVersion: chooseProtocolVersion(params),
    capabilities: {
      tools: { listChanged: false },
      resources: { subscribe: false, listChanged: false },
      prompts: { listChanged: false },
    },
    serverInfo: {
      name: MCP_SERVER_NAME,
      title: "Cogni",
      version: MCP_SERVER_VERSION,
    },
    instructions:
      "Cogni workspace MCP server. Start with workspace_overview to orient, then use read tools to inspect knowledge, conversations, leads, insights and Spark settings. Write tools require a read & write token. Confirm with the user before sending customer replies, updating conversations, changing leads, editing knowledge, or publishing Spark.",
  };
}

async function handleToolsCall(ctx: McpAuthContext, params: unknown) {
  if (!isRecord(params) || typeof params.name !== "string" || !params.name.trim()) {
    throw new JsonRpcError(-32602, "tools/call requires a tool name.");
  }
  const toolName = params.name.trim();
  const rawArguments = params.arguments ?? {};
  if (!isRecord(rawArguments)) {
    throw new JsonRpcError(-32602, "tools/call arguments must be a JSON object.");
  }

  try {
    const result = await executeMcpTool(ctx, toolName, rawArguments);
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      structuredContent: result,
      isError: false,
    };
  } catch (error) {
    if (error instanceof McpToolError) {
      return {
        content: [{ type: "text", text: error.message }],
        isError: true,
      };
    }
    logError("mcp.tool.failed", {
      workspaceId: ctx.workspace.id,
      tokenId: ctx.token.id,
      tool: toolName,
      error: error instanceof Error ? error.message : "Unknown MCP tool error",
    });
    return {
      content: [{ type: "text", text: "Tool execution failed." }],
      isError: true,
    };
  }
}

async function handleResourceRead(ctx: McpAuthContext, params: unknown) {
  if (!isRecord(params) || typeof params.uri !== "string" || !params.uri.trim()) {
    throw new JsonRpcError(-32602, "resources/read requires a uri.");
  }
  const uri = params.uri.trim();

  let result: Record<string, unknown>;
  try {
    if (uri === "cogni://workspace/overview") {
      result = await executeMcpTool(ctx, "workspace_overview", {});
    } else if (uri === "cogni://knowledge/sources") {
      result = await executeMcpTool(ctx, "list_knowledge_sources", { limit: 100 });
    } else if (uri === "cogni://knowledge/qa") {
      result = await executeMcpTool(ctx, "list_qa_pairs", { limit: 100 });
    } else if (uri === "cogni://agent/settings") {
      result = await executeMcpTool(ctx, "get_agent_settings", {});
    } else if (uri === "cogni://insights/latest") {
      result = await executeMcpTool(ctx, "get_insights", { rangeDays: 30 });
    } else if (uri === "cogni://leads") {
      result = await executeMcpTool(ctx, "list_leads", { limit: 100 });
    } else if (uri.startsWith("cogni://conversations/")) {
      const conversationId = decodeURIComponent(uri.slice("cogni://conversations/".length));
      if (!conversationId) throw new JsonRpcError(-32602, "Invalid conversation resource URI.");
      result = await executeMcpTool(ctx, "get_conversation", { conversationId });
    } else {
      throw new JsonRpcError(-32002, "Resource not found.");
    }
  } catch (error) {
    if (error instanceof JsonRpcError) throw error;
    if (error instanceof McpToolError) {
      throw new JsonRpcError(-32002, error.message);
    }
    throw error;
  }

  return {
    contents: [
      {
        uri,
        mimeType: "application/json",
        text: JSON.stringify(result, null, 2),
      },
    ],
  };
}

function handlePromptGet(params: unknown) {
  if (!isRecord(params) || typeof params.name !== "string") {
    throw new JsonRpcError(-32602, "prompts/get requires a prompt name.");
  }
  const promptArgs = isRecord(params.arguments) ? params.arguments : {};

  if (params.name === "triage_inbox") {
    return {
      description: "Triage open and unread conversations, then recommend next actions.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: "Use list_conversations for open and unread conversations. Inspect urgent, escalated, or unread threads with get_conversation. Summarize what needs attention first, who should own each conversation, and any replies or knowledge updates to make. Do not send replies or change conversations until I confirm.",
          },
        },
      ],
    };
  }

  if (params.name === "draft_grounded_reply") {
    const conversationId =
      typeof promptArgs.conversationId === "string" ? promptArgs.conversationId.trim() : "";
    if (!conversationId) {
      throw new JsonRpcError(-32602, "draft_grounded_reply requires conversationId.");
    }
    const intent =
      typeof promptArgs.intent === "string" && promptArgs.intent.trim()
        ? ` Intent: ${promptArgs.intent.trim()}`
        : "";
    return {
      description: "Draft a reply grounded in Cogni knowledge and conversation context.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Read conversation ${conversationId} with get_conversation, then use search_knowledge for the visitor's question. Draft a concise reply grounded only in the retrieved sources.${intent} Show me the draft and citations before calling reply_to_conversation.`,
          },
        },
      ],
    };
  }

  if (params.name === "close_knowledge_gaps") {
    return {
      description: "Find missing knowledge and add Q&A pairs.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: "Review recent conversations and leads with list_conversations, get_conversation, and list_leads. Identify recurring questions the knowledge base does not answer. Propose concise Q&A pairs grounded in workspace facts, then use add_qa_pair for the ones I approve.",
          },
        },
      ],
    };
  }

  if (params.name === "weekly_insights_review") {
    const rawRange = promptArgs.rangeDays;
    const rangeDays = rawRange === 7 || rawRange === 90 ? rawRange : 30;
    return {
      description: "Review support metrics and suggest concrete improvements.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Call get_insights with rangeDays ${rangeDays}. Summarize total conversations, AI resolution rate, response time, satisfaction, top questions, negative feedback and open knowledge gaps. Suggest the highest-impact knowledge or Spark updates, and use read tools to verify sources before proposing write actions. Do not change anything until I confirm.`,
          },
        },
      ],
    };
  }

  throw new JsonRpcError(-32602, `Unknown prompt: ${params.name}`);
}

function parseRequestId(message: Record<string, unknown>, hasId: boolean): JsonRpcId {
  if (!hasId) return null;
  const id = message.id;
  if (id === null || typeof id === "string" || typeof id === "number") return id;
  throw new JsonRpcError(-32600, "Invalid request id.");
}

export async function handleMcpJsonRpcMessage(
  ctx: McpAuthContext,
  payload: unknown,
): Promise<JsonRpcResponse | null> {
  if (!isRecord(payload)) {
    return errorResponse(null, -32600, "Invalid Request.");
  }

  const hasId = Object.prototype.hasOwnProperty.call(payload, "id");
  let id: JsonRpcId = null;
  try {
    id = parseRequestId(payload, hasId);
  } catch (error) {
    if (error instanceof JsonRpcError) return errorResponse(null, error.code, error.message);
    return errorResponse(null, -32600, "Invalid Request.");
  }

  if (payload.jsonrpc !== "2.0" || typeof payload.method !== "string" || !payload.method.trim()) {
    return hasId ? errorResponse(id, -32600, "Invalid Request.") : null;
  }

  const method = payload.method.trim();
  const params = payload.params;
  const isNotification = !hasId;

  if (isNotification || method.startsWith("notifications/")) {
    return null;
  }

  try {
    switch (method) {
      case "initialize":
        return resultResponse(id, handleInitialize(params));
      case "ping":
        return resultResponse(id, {});
      case "tools/list":
        return resultResponse(id, { tools: TOOL_DESCRIPTORS });
      case "tools/call":
        return resultResponse(id, await handleToolsCall(ctx, params));
      case "resources/list":
        return resultResponse(id, { resources: RESOURCES });
      case "resources/templates/list":
        return resultResponse(id, { resourceTemplates: RESOURCE_TEMPLATES });
      case "resources/read":
        return resultResponse(id, await handleResourceRead(ctx, params));
      case "prompts/list":
        return resultResponse(id, { prompts: PROMPTS });
      case "prompts/get":
        return resultResponse(id, handlePromptGet(params));
      case "logging/setLevel":
        return resultResponse(id, {});
      default:
        throw new JsonRpcError(-32601, `Method not found: ${method}`);
    }
  } catch (error) {
    if (error instanceof JsonRpcError) {
      return errorResponse(id, error.code, error.message, error.data);
    }
    logError("mcp.rpc.failed", {
      workspaceId: ctx.workspace.id,
      tokenId: ctx.token.id,
      method,
      error: error instanceof Error ? error.message : "Unknown MCP protocol error",
    });
    return errorResponse(id, -32603, "Internal error.");
  }
}
