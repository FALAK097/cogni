export const MCP_SCOPES = ["read", "write"] as const;
export type McpScope = (typeof MCP_SCOPES)[number];

export const MCP_TOKEN_PREFIX = "cogni_mcp_";
export const MCP_TOKEN_DISPLAY_PREFIX_LENGTH = 18;

export const MCP_SERVER_NAME = "cogni";
export const MCP_SERVER_VERSION = "1.1.0";
export const MCP_DEFAULT_PROTOCOL_VERSION = "2025-11-25";
export const MCP_SUPPORTED_PROTOCOL_VERSIONS = [
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;

export const MCP_TOOL_CATALOG = [
  {
    name: "workspace_overview",
    title: "Workspace overview",
    scope: "read",
    description:
      "Workspace profile, inbox, lead, and knowledge totals, widget status, and team members.",
  },
  {
    name: "search_knowledge",
    title: "Search knowledge",
    scope: "read",
    description:
      "Search indexed knowledge sources and Q&A pairs with the same hybrid retrieval used by the widget.",
  },
  {
    name: "list_knowledge_sources",
    title: "List knowledge sources",
    scope: "read",
    description: "List indexed sources with status, type, URL, and chunk counts.",
  },
  {
    name: "list_qa_pairs",
    title: "List Q&A pairs",
    scope: "read",
    description: "List saved question-and-answer pairs with category and enabled state.",
  },
  {
    name: "list_conversations",
    title: "List conversations",
    scope: "read",
    description: "List inbox conversations by status, search, label, or channel.",
  },
  {
    name: "get_conversation",
    title: "Get conversation",
    scope: "read",
    description: "Read a conversation, contact context, and recent messages.",
  },
  {
    name: "list_leads",
    title: "List leads",
    scope: "read",
    description: "List captured leads with status, urgency, and search filters.",
  },
  {
    name: "get_insights",
    title: "Get insights",
    scope: "read",
    description:
      "Read support analytics for a 7, 30, or 90 day range: KPIs, conversation trends, top questions, feedback and knowledge gaps.",
  },
  {
    name: "get_agent_settings",
    title: "Get agent settings",
    scope: "read",
    description: "Read Spark's draft configuration, widget settings and publication status.",
  },
  {
    name: "add_qa_pair",
    title: "Add Q&A pair",
    scope: "write",
    description:
      "Create a saved Q&A pair, or update it when the same question already exists, and reindex it.",
  },
  {
    name: "delete_qa_pair",
    title: "Delete Q&A pair",
    scope: "write",
    description: "Remove a saved Q&A pair and its search index entry.",
  },
  {
    name: "add_knowledge_text",
    title: "Add knowledge text",
    scope: "write",
    description: "Index a plain-text knowledge note or policy as a searchable source.",
  },
  {
    name: "add_knowledge_url",
    title: "Add knowledge URL",
    scope: "write",
    description:
      "Crawl and index a public web page or sitemap as a knowledge source, or refresh it if it already exists.",
  },
  {
    name: "delete_knowledge_source",
    title: "Delete knowledge source",
    scope: "write",
    description: "Delete a knowledge source, its chunks, search entries and stored file.",
  },
  {
    name: "update_agent_settings",
    title: "Update agent settings",
    scope: "write",
    description:
      "Update Spark draft fields such as name, welcome message, instructions, colors, starter prompts, domains, model or lead capture.",
  },
  {
    name: "publish_agent",
    title: "Publish agent",
    scope: "write",
    description:
      "Publish the current Spark draft as a new live widget version. Fails if saved tests require a passing run first.",
  },
  {
    name: "reply_to_conversation",
    title: "Reply to conversation",
    scope: "write",
    description: "Send a public reply or add an internal note to a conversation.",
  },
  {
    name: "update_conversation",
    title: "Update conversation",
    scope: "write",
    description:
      "Close or reopen, assign, snooze, label, prioritize, or pause Spark on a conversation.",
  },
  {
    name: "create_lead",
    title: "Create lead",
    scope: "write",
    description: "Create a lead in the workspace CRM.",
  },
  {
    name: "update_lead",
    title: "Update lead",
    scope: "write",
    description: "Update lead contact details, status, urgency, tags, or custom fields.",
  },
] as const satisfies ReadonlyArray<{
  name: string;
  title: string;
  scope: McpScope;
  description: string;
}>;

export type McpToolName = (typeof MCP_TOOL_CATALOG)[number]["name"];

export function getMcpToolCatalogEntry(name: string) {
  return MCP_TOOL_CATALOG.find((entry) => entry.name === name) ?? null;
}

export function normalizeMcpScopes(input: readonly McpScope[]): McpScope[] {
  const scopes = new Set<McpScope>(["read"]);
  for (const scope of input) {
    if (scope === "write") scopes.add("write");
  }
  return MCP_SCOPES.filter((scope) => scopes.has(scope));
}

export function parseMcpScopes(raw: string): McpScope[] {
  try {
    const parsed: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return ["read"];
    const scopes = parsed.filter(
      (entry): entry is McpScope =>
        typeof entry === "string" && (MCP_SCOPES as readonly string[]).includes(entry),
    );
    return normalizeMcpScopes(scopes);
  } catch {
    return ["read"];
  }
}
