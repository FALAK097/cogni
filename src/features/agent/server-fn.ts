import { createServerFn } from "@tanstack/react-start";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { agentSettingsInputSchema } from "@/features/agent/schema";
import type { AgentSettingsFieldKey } from "@/features/agent/settings-fields";
import { canManageWorkspace } from "@/lib/auth/permissions";
import { PAID_PLAN_REQUIRED_MESSAGE } from "@/lib/billing/access";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { readWorkerEnv } from "@/lib/cloudflare/bindings";
import {
  document as documentTable,
  widget as widgetTable,
  widgetPublication,
  domainEvent,
  visitorSession,
} from "@/lib/db/schema";
import { emitDomainEvent } from "@/lib/events/domain-events";
import {
  normalizeHostname,
  normalizeHostnameForMatch,
  parseJsonArray,
  type WidgetPublicationStatus,
  type WidgetWidgetConfig,
} from "@/features/widget/domain";
import { publishWidgetDraft } from "@/features/widget/server/widget-publication-service";
import {
  ensureWorkspaceWidget,
  validateEmbedHostname,
  getWidgetPublicationStatus,
  toWidgetWidgetConfig,
} from "@/features/widget/server/widget-service";

export type AgentWorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  brandColor: string;
  demoSlug: string | null;
  status: string;
  websiteUrl: string | null;
  tradeVertical: string;
};

export type AgentStudioData = {
  widget: WidgetWidgetConfig;
  publication: WidgetPublicationStatus;
  workspace: AgentWorkspaceSummary;
  publicKey: string;
  appHost: string;
  canManage: boolean;
  isAdmin: boolean;
  readySourceCount: number;
  hasEmbedDomain: boolean;
  published: boolean;
  isLive: boolean;
};

export type SaveAgentSettingsResult = {
  widget: WidgetWidgetConfig;
  publication: WidgetPublicationStatus;
};

export type PublishAgentResult = {
  ok: true;
  version: number;
  widget: WidgetWidgetConfig;
  publication: WidgetPublicationStatus;
};

async function requireAgentOwner(options: { allowOnboardingDraft?: boolean } = {}) {
  const ctx = await requireDashboardContext(
    options.allowOnboardingDraft ? { allowInactive: true } : {},
  );
  if (options.allowOnboardingDraft && !ctx.entitlement.active && ctx.workspace.status !== "DEMO") {
    throw new Error(PAID_PLAN_REQUIRED_MESSAGE);
  }
  if (!canManageWorkspace(ctx.membership.role)) {
    throw new Error("Only workspace owners can edit the agent.");
  }
  return ctx;
}

function resolveAppHost(): string {
  const workerEnv = readWorkerEnv() as { APP_ROOT_DOMAIN?: unknown } | undefined;
  const raw = workerEnv?.APP_ROOT_DOMAIN;
  const host = typeof raw === "string" && raw.trim() ? raw.trim() : "cogni.morrowoodstudio.dev";
  return host.toLowerCase();
}

export const getAgentStudioData = createServerFn({ method: "GET" }).handler(
  async (): Promise<AgentStudioData> => {
    const ctx = await requireDashboardContext({ allowInactive: true });
    if (!ctx.entitlement.active && ctx.workspace.status !== "DEMO") {
      throw new Error(PAID_PLAN_REQUIRED_MESSAGE);
    }
    const { db, workspace } = ctx;

    const saved = await ensureWorkspaceWidget(db, workspace.id);
    const widget = toWidgetWidgetConfig(saved);
    const publication = await getWidgetPublicationStatus(db, saved);
    const [sourceCountRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(documentTable)
      .where(and(eq(documentTable.workspaceId, workspace.id), eq(documentTable.status, "READY")));

    return {
      widget,
      publication,
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        logo: workspace.logo ?? null,
        brandColor: workspace.brandColor,
        demoSlug: workspace.demoSlug ?? null,
        status: workspace.status,
        websiteUrl: workspace.websiteUrl ?? null,
        tradeVertical: workspace.tradeVertical,
      },
      publicKey: saved.publicKey,
      appHost: resolveAppHost(),
      canManage: canManageWorkspace(ctx.membership.role),
      isAdmin: ctx.isAdmin,
      readySourceCount: Number(sourceCountRow?.count ?? 0),
      hasEmbedDomain: widget.authorizedDomains.length > 0,
      published: publication.current !== null,
      isLive: workspace.status === "LIVE",
    };
  },
);

export const saveAgentSettings = createServerFn({ method: "POST" })
  .validator(z.unknown())
  .handler(async ({ data }): Promise<SaveAgentSettingsResult> => {
    const parsed = agentSettingsInputSchema.safeParse(data);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Invalid agent settings.");
    }

    const ctx = await requireAgentOwner({ allowOnboardingDraft: true });
    const { db, workspace } = ctx;
    const saved = await ensureWorkspaceWidget(db, workspace.id);
    const input = parsed.data;

    const existingDomains = new Set(parseJsonArray(saved.authorizedDomains));
    const normalizedDomains: string[] = [];
    for (const rawValue of input.authorizedDomains) {
      const trimmed = rawValue.trim();
      if (!trimmed) continue;
      const normalized = normalizeHostname(trimmed);
      if (normalized) {
        normalizedDomains.push(normalized);
        continue;
      }
      if (existingDomains.has(trimmed)) {
        normalizedDomains.push(trimmed);
        continue;
      }
      throw new Error(`Enter a valid domain. "${trimmed}" is not supported.`);
    }
    const authorizedDomains = [...new Set(normalizedDomains)];
    const starterPrompts = input.starterPrompts;
    const suggestions = input.suggestions ?? starterPrompts;
    const previous = toWidgetWidgetConfig(saved);
    const selectedFields = input.changedFields ? new Set(input.changedFields) : null;
    const shouldUpdate = (field: AgentSettingsFieldKey) =>
      selectedFields === null || selectedFields.has(field);
    const applyStarterPrompts = shouldUpdate("starterPrompts");
    const applySuggestions = shouldUpdate("suggestions") || applyStarterPrompts;
    const changedFields: string[] = [];
    const markChanged = (field: string, changed: boolean, applied = true) => {
      if (applied && changed) changedFields.push(field);
    };
    markChanged(
      "displayName",
      input.displayName !== previous.displayName,
      shouldUpdate("displayName"),
    );
    markChanged(
      "welcomeMessage",
      input.welcomeMessage !== previous.welcomeMessage,
      shouldUpdate("welcomeMessage"),
    );
    markChanged(
      "instructions",
      input.instructions !== previous.instructions,
      shouldUpdate("instructions"),
    );
    markChanged(
      "escalationKeywords",
      input.escalationKeywords !== previous.escalationKeywords,
      shouldUpdate("escalationKeywords"),
    );
    markChanged(
      "emergencyPhone",
      (input.emergencyPhone ?? null) !== (previous.emergencyPhone ?? null),
      shouldUpdate("emergencyPhone"),
    );
    markChanged(
      "primaryColor",
      input.primaryColor !== previous.primaryColor,
      shouldUpdate("primaryColor"),
    );
    markChanged(
      "userBubbleColor",
      input.userBubbleColor !== previous.userBubbleColor,
      shouldUpdate("userBubbleColor"),
    );
    markChanged(
      "logoUrl",
      (input.logoUrl ?? null) !== (previous.logoUrl ?? null),
      shouldUpdate("logoUrl"),
    );
    if (input.modelProvider) {
      markChanged(
        "modelProvider",
        input.modelProvider !== previous.modelProvider,
        shouldUpdate("modelProvider"),
      );
    }
    if (input.modelName) {
      markChanged("modelName", input.modelName !== previous.modelName, shouldUpdate("modelName"));
    }
    const previousPrompts =
      previous.starterPrompts.length > 0 ? previous.starterPrompts : previous.suggestions;
    const promptsChanged = JSON.stringify(input.starterPrompts) !== JSON.stringify(previousPrompts);
    if (promptsChanged && (applyStarterPrompts || applySuggestions)) {
      changedFields.push("starterPrompts", "suggestions");
    }
    const nowIso = new Date().toISOString();
    const widgetUpdate: Partial<typeof widgetTable.$inferInsert> = { updatedAt: nowIso };
    if (shouldUpdate("displayName")) widgetUpdate.displayName = input.displayName;
    if (shouldUpdate("welcomeMessage")) widgetUpdate.welcomeMessage = input.welcomeMessage;
    if (shouldUpdate("inputPlaceholder")) widgetUpdate.inputPlaceholder = input.inputPlaceholder;
    if (shouldUpdate("primaryColor")) widgetUpdate.primaryColor = input.primaryColor;
    if (shouldUpdate("backgroundColor")) widgetUpdate.backgroundColor = input.backgroundColor;
    if (shouldUpdate("textColor")) widgetUpdate.textColor = input.textColor;
    if (shouldUpdate("userBubbleColor")) widgetUpdate.userBubbleColor = input.userBubbleColor;
    if (shouldUpdate("userBubbleTextColor")) {
      widgetUpdate.userBubbleTextColor = input.userBubbleTextColor;
    }
    if (shouldUpdate("botBubbleColor")) widgetUpdate.botBubbleColor = input.botBubbleColor;
    if (shouldUpdate("botBubbleTextColor"))
      widgetUpdate.botBubbleTextColor = input.botBubbleTextColor;
    if (shouldUpdate("logoUrl")) widgetUpdate.logoUrl = input.logoUrl;
    if (shouldUpdate("instructions")) widgetUpdate.instructions = input.instructions;
    if (shouldUpdate("escalationKeywords")) {
      widgetUpdate.escalationKeywords = input.escalationKeywords;
    }
    if (shouldUpdate("openUiEnabled")) widgetUpdate.openUiEnabled = input.openUiEnabled;
    if (shouldUpdate("avatarStyle")) widgetUpdate.avatarStyle = input.avatarStyle;
    if (shouldUpdate("avatarVariant")) widgetUpdate.avatarVariant = input.avatarVariant;
    if (shouldUpdate("position")) widgetUpdate.position = input.position;
    if (shouldUpdate("defaultCountryCode")) {
      widgetUpdate.defaultCountryCode = input.defaultCountryCode;
    }
    if (shouldUpdate("emergencyPhone")) widgetUpdate.emergencyPhone = input.emergencyPhone;
    if (shouldUpdate("enableLeadCapture")) {
      widgetUpdate.enableLeadCapture = input.enableLeadCapture;
    }
    if (applyStarterPrompts) widgetUpdate.starterPrompts = JSON.stringify(starterPrompts);
    if (applySuggestions) widgetUpdate.suggestions = JSON.stringify(suggestions);
    if (shouldUpdate("visitorCaptureConfig")) {
      widgetUpdate.visitorCaptureConfig = JSON.stringify(input.visitorCaptureConfig);
    }
    if (shouldUpdate("authorizedDomains")) {
      widgetUpdate.authorizedDomains = JSON.stringify(authorizedDomains);
    }
    if (shouldUpdate("modelProvider") && input.modelProvider) {
      widgetUpdate.modelProvider = input.modelProvider;
    }
    if (shouldUpdate("modelName") && input.modelName) {
      widgetUpdate.modelName = input.modelName;
    }

    await db
      .update(widgetTable)
      .set(widgetUpdate)
      .where(and(eq(widgetTable.id, saved.id), eq(widgetTable.workspaceId, workspace.id)));

    await emitDomainEvent({
      db,
      workspaceId: workspace.id,
      type: "widget.settings_saved",
      entityId: saved.id,
      payload: { fields: changedFields },
    });

    const updated = await ensureWorkspaceWidget(db, workspace.id);
    return {
      widget: toWidgetWidgetConfig(updated),
      publication: await getWidgetPublicationStatus(db, updated),
    };
  });

export const publishAgent = createServerFn({ method: "POST" }).handler(
  async (): Promise<PublishAgentResult> => {
    const ctx = await requireAgentOwner();
    const { db, workspace } = ctx;

    const result = await publishWidgetDraft(db, workspace.id, ctx.session.user.id);
    if (!result.ok) {
      throw new Error(result.error);
    }

    return {
      ok: true,
      version: result.widget.publishedVersion,
      widget: toWidgetWidgetConfig(result.widget),
      publication: await getWidgetPublicationStatus(db, result.widget),
    };
  },
);

export const setAgentEnabled = createServerFn({ method: "POST" })
  .validator(z.object({ enabled: z.boolean() }))
  .handler(async ({ data }) => {
    const ctx = await requireAgentOwner();
    const { db, workspace } = ctx;
    const saved = await ensureWorkspaceWidget(db, workspace.id);

    await db
      .update(widgetTable)
      .set({ isEnabled: data.enabled, updatedAt: new Date().toISOString() })
      .where(and(eq(widgetTable.id, saved.id), eq(widgetTable.workspaceId, workspace.id)));

    return { ok: true as const, enabled: data.enabled };
  });

export const checkInstallation = createServerFn({ method: "GET" }).handler(async () => {
  const { db, workspace } = await requireDashboardContext();
  const widget = await ensureWorkspaceWidget(db, workspace.id);
  const domains = toWidgetWidgetConfig(widget).authorizedDomains;
  if (!widget.isEnabled || !widget.publishedVersion || !domains.length) return null;

  const [currentPublication] = await db
    .select({ publishedAt: widgetPublication.publishedAt })
    .from(widgetPublication)
    .where(
      and(
        eq(widgetPublication.widgetId, widget.id),
        eq(widgetPublication.version, widget.publishedVersion),
      ),
    )
    .limit(1);

  // Mount events are recorded with the publication version the loader actually fetched.
  const site = sql<string>`json_extract(${domainEvent.payload}, '$.hostname')`;
  const mountRows = await db
    .select({
      hostname: site,
      firstSeen: sql<string>`min(${domainEvent.createdAt})`,
      lastSeen: sql<string>`max(${domainEvent.createdAt})`,
    })
    .from(domainEvent)
    .where(
      and(
        eq(domainEvent.workspaceId, workspace.id),
        eq(domainEvent.entityId, widget.id),
        eq(domainEvent.type, "widget.installed"),
        sql`json_extract(${domainEvent.payload}, '$.version') = ${widget.publishedVersion}`,
      ),
    )
    .groupBy(site);

  // Conversation evidence is kept separate from mount timing so a suppressed mount signal
  // cannot hide a real embedded exchange. Hosted chat links have no pageUrl and are excluded.
  const conversationRows = await db
    .select({
      hostname: visitorSession.hostname,
      lastConversationAt: sql<string>`max(${visitorSession.lastSeenAt})`,
    })
    .from(visitorSession)
    .where(
      and(
        eq(visitorSession.widgetId, widget.id),
        sql`${visitorSession.messageCount} > 0`,
        sql`${visitorSession.pageUrl} is not null and trim(${visitorSession.pageUrl}) <> ''`,
        ...(currentPublication
          ? [sql`${visitorSession.lastSeenAt} >= ${currentPublication.publishedAt}`]
          : []),
      ),
    )
    .groupBy(visitorSession.hostname);

  type SiteEvidence = {
    hostname: string;
    firstSeen: string | null;
    lastSeen: string | null;
    conversationAt: string | null;
  };
  const byHostname = new Map<string, SiteEvidence>();
  const ensureSite = (rawHostname: string) => {
    const hostname = normalizeHostnameForMatch(rawHostname);
    if (!hostname) return null;
    let entry = byHostname.get(hostname);
    if (!entry) {
      entry = { hostname, firstSeen: null, lastSeen: null, conversationAt: null };
      byHostname.set(hostname, entry);
    }
    return entry;
  };
  for (const row of mountRows) {
    const entry = ensureSite(row.hostname);
    if (!entry) continue;
    if (!entry.firstSeen || row.firstSeen < entry.firstSeen) entry.firstSeen = row.firstSeen;
    if (!entry.lastSeen || row.lastSeen > entry.lastSeen) entry.lastSeen = row.lastSeen;
  }
  for (const row of conversationRows) {
    const entry = ensureSite(row.hostname);
    if (!entry) continue;
    if (!entry.conversationAt || row.lastConversationAt > entry.conversationAt) {
      entry.conversationAt = row.lastConversationAt;
    }
  }

  const sites = [...byHostname.values()].filter((row) =>
    validateEmbedHostname(row.hostname, domains),
  );
  if (sites.length === 0) return null;
  sites.sort((a, b) => {
    const aTime = a.conversationAt ?? a.lastSeen ?? a.firstSeen ?? "";
    const bTime = b.conversationAt ?? b.lastSeen ?? b.firstSeen ?? "";
    return bTime.localeCompare(aTime);
  });
  const found = sites[0]!;
  const detectedAt =
    found.conversationAt ?? found.lastSeen ?? found.firstSeen ?? new Date().toISOString();
  return {
    hostname: found.hostname,
    detectedAt,
    conversation: !!found.conversationAt,
  };
});
