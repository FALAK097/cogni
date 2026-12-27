import { createServerFn } from "@tanstack/react-start";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { agentSettingsInputSchema } from "@/features/agent/schema";
import { canManageWorkspace } from "@/lib/auth/permissions";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";
import { readWorkerEnv } from "@/lib/cloudflare/bindings";
import { document as documentTable, widget as widgetTable } from "@/lib/db/schema";
import {
  normalizeHostname,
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

async function requireAgentOwner() {
  const ctx = await requireDashboardContext();
  if (!canManageWorkspace(ctx.membership.role)) {
    throw new Error("Only workspace owners can edit the agent.");
  }
  return ctx;
}

function resolveAppHost(): string {
  const workerEnv = readWorkerEnv() as { APP_ROOT_DOMAIN?: unknown } | undefined;
  const raw = workerEnv?.APP_ROOT_DOMAIN;
  const host = typeof raw === "string" && raw.trim() ? raw.trim() : "cogni.falakgala.dev";
  return host.toLowerCase();
}

export const getAgentStudioData = createServerFn({ method: "GET" }).handler(
  async (): Promise<AgentStudioData> => {
    const ctx = await requireDashboardContext();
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

    const ctx = await requireAgentOwner();
    const { db, workspace } = ctx;
    const saved = await ensureWorkspaceWidget(db, workspace.id);
    const input = parsed.data;

    let authorizedDomains = input.authorizedDomains;
    if (authorizedDomains.length === 0 && workspace.websiteUrl) {
      const hostname = normalizeHostname(workspace.websiteUrl);
      if (hostname) authorizedDomains = [hostname];
    }

    const starterPrompts = input.starterPrompts;
    const suggestions = input.suggestions ?? starterPrompts;
    const nowIso = new Date().toISOString();

    await db
      .update(widgetTable)
      .set({
        displayName: input.displayName,
        welcomeMessage: input.welcomeMessage,
        inputPlaceholder: input.inputPlaceholder,
        primaryColor: input.primaryColor,
        backgroundColor: input.backgroundColor,
        textColor: input.textColor,
        userBubbleColor: input.userBubbleColor,
        userBubbleTextColor: input.userBubbleTextColor,
        botBubbleColor: input.botBubbleColor,
        botBubbleTextColor: input.botBubbleTextColor,
        logoUrl: input.logoUrl,
        instructions: input.instructions,
        escalationKeywords: input.escalationKeywords,
        openUiEnabled: input.openUiEnabled,
        avatarStyle: input.avatarStyle,
        avatarVariant: input.avatarVariant,
        position: input.position,
        defaultCountryCode: input.defaultCountryCode,
        emergencyPhone: input.emergencyPhone,
        enableLeadCapture: input.enableLeadCapture,
        starterPrompts: JSON.stringify(starterPrompts),
        suggestions: JSON.stringify(suggestions),
        visitorCaptureConfig: JSON.stringify(input.visitorCaptureConfig),
        authorizedDomains: JSON.stringify(authorizedDomains),
        ...(input.modelProvider ? { modelProvider: input.modelProvider } : {}),
        ...(input.modelName ? { modelName: input.modelName } : {}),
        updatedAt: nowIso,
      })
      .where(and(eq(widgetTable.id, saved.id), eq(widgetTable.workspaceId, workspace.id)));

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
  const events = await db.query.domainEvent.findMany({
    where: (event, { and, eq }) =>
      and(
        eq(event.workspaceId, workspace.id),
        eq(event.entityId, widget.id),
        eq(event.type, "widget.installed"),
      ),
    orderBy: (event, { desc }) => [desc(event.createdAt)],
    limit: 100,
    columns: { payload: true, createdAt: true },
  });
  for (const event of events) {
    const signal = z
      .object({ version: z.number(), hostname: z.string() })
      .safeParse(JSON.parse(event.payload));
    if (
      !signal.success ||
      signal.data.version !== widget.publishedVersion ||
      !validateEmbedHostname(signal.data.hostname, domains)
    )
      continue;
    const { hostname } = signal.data;
    const session = await db.query.visitorSession.findFirst({
      where: (v, { and, eq, gt, gte }) =>
        and(
          eq(v.widgetId, widget.id),
          eq(v.hostname, hostname),
          gt(v.messageCount, 0),
          gte(v.createdAt, event.createdAt),
        ),
      columns: { id: true },
    });
    return { hostname, detectedAt: event.createdAt, conversation: !!session };
  }
  return null;
});
