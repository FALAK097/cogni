import { and, eq, sql } from "drizzle-orm";

import type { Db } from "@/lib/db/client";
import {
  document as documentTable,
  widget as widgetTable,
  workspace as workspaceTable,
} from "@/lib/db/schema";
import { BRAND_COLOR } from "@/lib/widget-accent";

export type PublicDemoPayload = {
  workspace: {
    id: string;
    name: string;
    demoSlug: string;
    avatarSeed: string;
    logo: string | null;
    tradeVertical: string;
    phone: string | null;
    websiteUrl: string | null;
    status: string;
  };
  widget: {
    displayName: string;
    welcomeMessage: string;
    inputPlaceholder: string;
    primaryColor: string;
    starterPrompts: string[];
    modelProvider: string;
    modelName: string;
    instructions: string;
    escalationKeywords: string;
    emergencyPhone: string | null;
    openUiEnabled: boolean;
  };
  readySourceCount: number;
};

function parseStarterPrompts(raw: string, fallback: string): string[] {
  const tryParse = (value: string) => {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is string => typeof item === "string" && item.trim().length > 0,
        );
      }
      return [];
    } catch {
      return [];
    }
  };

  const primary = tryParse(raw);
  if (primary.length > 0) return primary.slice(0, 4);
  const secondary = tryParse(fallback);
  if (secondary.length > 0) return secondary.slice(0, 4);
  return [
    "What services do you offer?",
    "How can I request a quote or estimate?",
    "What areas do you serve?",
    "How can I contact your team?",
  ];
}

export async function getPublicDemoRecord(db: Db, slug: string): Promise<PublicDemoPayload | null> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized || normalized.length > 120) return null;

  const [ws] = await db
    .select()
    .from(workspaceTable)
    .where(sql`lower(${workspaceTable.demoSlug}) = ${normalized}`)
    .limit(1);

  if (!ws || ws.status === "PAUSED") return null;

  const [wsWidget] = await db
    .select()
    .from(widgetTable)
    .where(eq(widgetTable.workspaceId, ws.id))
    .limit(1);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(documentTable)
    .where(and(eq(documentTable.workspaceId, ws.id), eq(documentTable.status, "READY")));

  return {
    workspace: {
      id: ws.id,
      name: ws.name,
      demoSlug: ws.demoSlug ?? normalized,
      avatarSeed: ws.avatarSeed || ws.slug,
      logo: ws.logo,
      tradeVertical: ws.tradeVertical,
      phone: ws.phone,
      websiteUrl: ws.websiteUrl,
      status: ws.status,
    },
    widget: {
      displayName: wsWidget?.displayName || `${ws.name} Assistant`,
      welcomeMessage:
        wsWidget?.welcomeMessage || `Hi! Welcome to ${ws.name}. How can we help today?`,
      inputPlaceholder: wsWidget?.inputPlaceholder || "Ask a question…",
      primaryColor: wsWidget?.primaryColor || ws.brandColor || BRAND_COLOR,
      starterPrompts: parseStarterPrompts(
        wsWidget?.starterPrompts ?? "[]",
        wsWidget?.suggestions ?? "[]",
      ),
      modelProvider: wsWidget?.modelProvider || "OPENAI",
      modelName: wsWidget?.modelName || "gpt-6-luna",
      instructions: wsWidget?.instructions || "",
      escalationKeywords: wsWidget?.escalationKeywords || "",
      emergencyPhone: wsWidget?.emergencyPhone ?? ws.phone,
      openUiEnabled: wsWidget?.openUiEnabled ?? true,
    },
    readySourceCount: Number(countRow?.count ?? 0),
  };
}

export function sanitizePublicDemoPayload(record: PublicDemoPayload) {
  return {
    workspace: {
      name: record.workspace.name,
      demoSlug: record.workspace.demoSlug,
      avatarSeed: record.workspace.avatarSeed,
      logo: record.workspace.logo,
      tradeVertical: record.workspace.tradeVertical,
      phone: record.workspace.phone,
      websiteUrl: record.workspace.websiteUrl,
    },
    widget: {
      displayName: record.widget.displayName,
      welcomeMessage: record.widget.welcomeMessage,
      inputPlaceholder: record.widget.inputPlaceholder,
      primaryColor: record.widget.primaryColor,
      starterPrompts: record.widget.starterPrompts,
      openUiEnabled: record.widget.openUiEnabled,
      emergencyPhone: record.widget.emergencyPhone,
    },
    readySourceCount: record.readySourceCount,
  };
}
