import type { ContactTopic } from "@/features/contact/topics";
import { env } from "@/lib/env/server";
import { logError, logInfo } from "@/lib/logging/logger";

export const WAITLYZE_CONTACT_FORM_ID = "cmy647qjp0000psp7gee5rr2n";
const COMPOSIO_MCP_URL = "https://connect.composio.dev/mcp";
const CAIRN_LEAD_LIST = "cogni-inbound";

export function normalizeWebsite(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}

type WaitlyzeSignUpResponse = {
  message?: string;
  signUp?: {
    id?: string;
    outcome?: string;
    message?: string;
  };
};

export async function submitToWaitlyze(input: {
  name: string;
  email: string;
  company: string;
  website: string | null;
  topic: ContactTopic;
  message: string;
}): Promise<{ ok: true; signUpId: string | null } | { ok: false; error: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch("https://waitlyze.com/api/v1/sign_up", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://cogni.morrowoodstudio.dev",
      },
      body: JSON.stringify({
        waitListId: WAITLYZE_CONTACT_FORM_ID,
        hypeSession: crypto.randomUUID(),
        visitId: crypto.randomUUID(),
        email: input.email,
        marketingConsent: false,
        customFields: [
          { id: "name", value: input.name },
          ...(input.company ? [{ id: "company", value: input.company }] : []),
          ...(input.website ? [{ id: "website", value: input.website }] : []),
          { id: "topic", value: input.topic },
          { id: "message", value: input.message },
        ],
        hiddenFields: {
          utm_source: "cogni-landing",
          utm_medium: "contact-form",
          utm_campaign: input.topic.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        },
      }),
      signal: controller.signal,
    });

    const payload = (await response.json().catch(() => null)) as WaitlyzeSignUpResponse | null;
    if (!response.ok) {
      return {
        ok: false,
        error: payload?.message ?? `Waitlyze responded with ${response.status}.`,
      };
    }
    return { ok: true, signUpId: payload?.signUp?.id ?? null };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Waitlyze request failed.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

type McpRpcResponse = {
  jsonrpc?: string;
  id?: number;
  result?: {
    content?: Array<{ type?: string; text?: string }>;
    isError?: boolean;
  };
  error?: { message?: string };
};

function parseMcpSseResponse(text: string): McpRpcResponse | null {
  const dataLines = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim())
    .filter(Boolean);
  if (dataLines.length === 0) {
    try {
      return JSON.parse(text) as McpRpcResponse;
    } catch {
      return null;
    }
  }
  for (let index = dataLines.length - 1; index >= 0; index -= 1) {
    try {
      return JSON.parse(dataLines[index]) as McpRpcResponse;
    } catch {
      continue;
    }
  }
  return null;
}

async function callComposioTool(
  consumerKey: string,
  toolName: string,
  args: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<McpRpcResponse> {
  const headers = {
    "x-consumer-api-key": consumerKey,
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };

  const initResponse = await fetch(COMPOSIO_MCP_URL, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "cogni-contact", version: "1.0.0" },
      },
    }),
  });
  if (!initResponse.ok) {
    throw new Error(`Composio MCP initialize failed with ${initResponse.status}.`);
  }
  await initResponse.text().catch(() => "");

  const callResponse = await fetch(COMPOSIO_MCP_URL, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: toolName, arguments: args },
    }),
  });
  if (!callResponse.ok) {
    throw new Error(`Composio MCP tool call failed with ${callResponse.status}.`);
  }
  const parsed = parseMcpSseResponse(await callResponse.text());
  if (!parsed) throw new Error("Composio MCP returned an unreadable response.");
  if (parsed.error) throw new Error(parsed.error.message ?? "Composio MCP returned an error.");
  return parsed;
}

export async function syncToCairn(input: {
  name: string;
  email: string;
  company: string;
  website: string | null;
  topic: ContactTopic;
  message: string;
  waitlyzeSignUpId: string | null;
}): Promise<{ ok: true; leadSynced: boolean } | { ok: false; error: string }> {
  const consumerKey = env.COMPOSIO_CONSUMER_API_KEY;
  if (!consumerKey) {
    return { ok: false, error: "COMPOSIO_CONSUMER_API_KEY is not configured." };
  }

  let domain: string | null = null;
  if (input.website) {
    try {
      domain = new URL(input.website).hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      domain = null;
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const mcpResponse = await callComposioTool(
      consumerKey,
      "COMPOSIO_MULTI_EXECUTE_TOOL",
      {
        tools: [
          {
            tool_slug: "CUSTOM_CAIRN_CRM_CRM_UPSERT_LEAD",
            arguments: {
              list: CAIRN_LEAD_LIST,
              matchBy: "primaryEmail",
              name: input.name,
              primaryEmail: input.email,
              primaryDomain: domain,
              externalId: input.waitlyzeSignUpId
                ? `waitlyze:${input.waitlyzeSignUpId}`
                : `contact:${input.email}`,
              values: {
                business_name: input.company || null,
                topic: input.topic,
                message: input.message,
                source: "Cogni landing contact",
              },
            },
          },
        ],
        thought: "Create or update a Cogni inbound lead from a website contact form.",
        sync_response_to_workbench: false,
        current_step: "UPSERT_CONTACT",
        session_id: "cogni-contact",
      },
      controller.signal,
    );

    const text = mcpResponse.result?.content?.find((entry) => entry.type === "text")?.text ?? "";
    if (mcpResponse.result?.isError) {
      return { ok: false, error: text.slice(0, 300) || "Cairn MCP tool returned an error." };
    }
    let parsed: { successful?: boolean; error?: unknown; data?: unknown } | null = null;
    try {
      parsed = JSON.parse(text) as { successful?: boolean; error?: unknown; data?: unknown };
    } catch {
      parsed = null;
    }
    if (parsed && parsed.successful === false) {
      return {
        ok: false,
        error: JSON.stringify(parsed.error ?? "Cairn MCP failed.").slice(0, 300),
      };
    }
    const inner = parsed?.data as
      | {
          successful?: boolean;
          error?: unknown;
          data?: { results?: Array<{ response?: { successful?: boolean; error?: unknown } }> };
        }
      | undefined;
    const toolResult = inner?.data?.results?.[0]?.response;
    if (inner?.successful === false || toolResult?.successful === false) {
      return {
        ok: false,
        error: JSON.stringify(toolResult?.error ?? inner?.error ?? "Cairn lead sync failed.").slice(
          0,
          300,
        ),
      };
    }
    logInfo("contact.cairn.synced", { topic: input.topic });
    return { ok: true, leadSynced: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Cairn MCP request failed.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export type InquiryDeliveryInput = {
  name: string;
  email: string;
  company: string;
  website: string | null;
  topic: ContactTopic;
  message: string;
};

export type InquiryDeliveryResult = {
  waitlyzeOk: boolean;
  waitlyzeError: string | null;
  cairnOk: boolean;
  cairnError: string | null;
  waitlyzeSignUpId: string | null;
};

export async function deliverInquiry(input: InquiryDeliveryInput): Promise<InquiryDeliveryResult> {
  const waitlyze = await submitToWaitlyze(input);
  if (!waitlyze.ok) logError("contact.waitlyze.failed", { error: waitlyze.error });

  const cairn = await syncToCairn({
    ...input,
    waitlyzeSignUpId: waitlyze.ok ? waitlyze.signUpId : null,
  });
  if (!cairn.ok) logError("contact.cairn.failed", { error: cairn.error });

  return {
    waitlyzeOk: waitlyze.ok,
    waitlyzeError: waitlyze.ok ? null : waitlyze.error,
    cairnOk: cairn.ok,
    cairnError: cairn.ok ? null : cairn.error,
    waitlyzeSignUpId: waitlyze.ok ? waitlyze.signUpId : null,
  };
}
