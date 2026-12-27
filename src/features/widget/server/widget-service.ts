import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { user as userTable, widget as widgetTable, widgetPublication } from "@/lib/db/schema";
import { DEFAULT_OPENAI_MODEL } from "@/lib/ai/providers";
import { env } from "@/lib/env/server";
import { BRAND_BUBBLE_COLOR, BRAND_COLOR } from "@/lib/widget-accent";
import { bookingSettingsReadSchema } from "@/features/integrations/server/booking";
import {
  createWidgetPublicationSnapshot,
  mergeWidgetPublication,
  parseWidgetPublicationSnapshot,
} from "@/features/widget/publication";
import {
  hostnameMatches,
  normalizeFontFamily,
  normalizeFontSize,
  normalizeLauncherSize,
  normalizeLogoUrl,
  normalizePosition,
  parseJsonArray,
  parseVisitorCaptureConfig,
  type WidgetPublicConfig,
  type WidgetWidgetConfig,
  type WidgetBorderRadiusStyle,
  type WidgetModelProvider,
  type WidgetSettings,
  type WidgetPublicationStatus,
  type WidgetPublishedConfig,
  type WidgetShadowSize,
  type WidgetTheme,
} from "@/features/widget/domain";

type WidgetRecord = Awaited<ReturnType<typeof ensureWorkspaceWidget>>;

export async function ensureWorkspaceWidget(db: Db, workspaceId: string) {
  const existing = await db.query.widget.findFirst({
    where: (fields, { eq }) => eq(fields.workspaceId, workspaceId),
  });
  if (existing) return existing;

  const [created] = await db
    .insert(widgetTable)
    .values({
      id: randomUUID(),
      publicKey: randomUUID().replace(/-/g, ""),
      workspaceId,
      modelProvider: "OPENAI",
      modelName: DEFAULT_OPENAI_MODEL,
      primaryColor: BRAND_COLOR,
      userBubbleColor: BRAND_COLOR,
      headerGradientFrom: BRAND_COLOR,
      headerGradientTo: BRAND_COLOR,
      botBubbleColor: BRAND_BUBBLE_COLOR,
      updatedAt: new Date().toISOString(),
    })
    .returning();

  return created;
}

export function toWidgetSettings(widget: WidgetRecord): WidgetSettings & {
  booking: ReturnType<typeof toWidgetBookingConfig>;
} {
  return { ...toWidgetWidgetConfig(widget), booking: toWidgetBookingConfig(widget) };
}

export function toWidgetPublishedConfig(widget: WidgetRecord): WidgetPublishedConfig {
  return createWidgetPublicationSnapshot(
    toWidgetWidgetConfig(widget),
    toWidgetBookingConfig(widget),
  ).config;
}

export function toWidgetBookingConfig(widget: WidgetRecord) {
  let parsedWorkingHours: Record<string, unknown> = {};
  try {
    parsedWorkingHours = JSON.parse(widget.bookingWorkingHours) as Record<string, unknown>;
  } catch {
    parsedWorkingHours = { start: "09:00", end: "17:00", weekdays: [1, 2, 3, 4, 5] };
  }
  return bookingSettingsReadSchema.parse({
    enabled: widget.bookingEnabled,
    timezone: widget.bookingTimezone,
    durationMinutes: widget.bookingDurationMinutes,
    minimumNoticeMinutes: widget.bookingMinimumNoticeMinutes,
    bufferMinutes:
      typeof parsedWorkingHours.bufferMinutes === "number" ? parsedWorkingHours.bufferMinutes : 15,
    allowedDays: Array.isArray(parsedWorkingHours.allowedDays)
      ? parsedWorkingHours.allowedDays
      : Array.isArray(parsedWorkingHours.weekdays)
        ? parsedWorkingHours.weekdays
        : undefined,
    handoffFallback:
      typeof parsedWorkingHours.handoffFallback === "string"
        ? parsedWorkingHours.handoffFallback
        : undefined,
    notificationChannel: "INBOX",
    workingHours: parsedWorkingHours,
  });
}

export function toWidgetWidgetConfig(widget: WidgetRecord): WidgetWidgetConfig {
  return {
    publicKey: widget.publicKey,
    workspaceId: widget.workspaceId,
    displayName: widget.displayName,
    welcomeMessage: widget.welcomeMessage,
    inputPlaceholder: widget.inputPlaceholder,
    primaryColor: widget.primaryColor,
    backgroundColor: widget.backgroundColor,
    textColor: widget.textColor,
    borderColor: widget.borderColor ?? "#EAECF0",
    fontFamily: normalizeFontFamily(widget.fontFamily ?? "Inter"),
    fontSize: normalizeFontSize(widget.fontSize ?? "14px"),
    position: normalizePosition(widget.position),
    launcherSize: normalizeLauncherSize(widget.launcherSize),
    panelWidth: widget.panelWidth,
    panelHeight: widget.panelHeight,
    borderRadius: widget.borderRadius,
    borderRadiusStyle: widget.borderRadiusStyle as WidgetBorderRadiusStyle,
    logoUrl: normalizeLogoUrl(widget.logoUrl),
    instructions: widget.instructions,
    escalationKeywords: widget.escalationKeywords,
    modelProvider: widget.modelProvider as WidgetModelProvider,
    modelName: widget.modelName,
    isEnabled: widget.isEnabled,
    authorizedDomains: JSON.parse(widget.authorizedDomains || "[]") as string[],
    theme: widget.theme as WidgetTheme,
    userBubbleColor: widget.userBubbleColor,
    userBubbleTextColor: widget.userBubbleTextColor,
    botBubbleColor: widget.botBubbleColor,
    botBubbleTextColor: widget.botBubbleTextColor,
    headerGradientFrom: widget.headerGradientFrom,
    headerGradientTo: widget.headerGradientTo,
    shadowSize: widget.shadowSize as WidgetShadowSize,
    suggestions: parseJsonArray(widget.suggestions),
    hideSuggestionsOnInteract: widget.hideSuggestionsOnInteract,
    previewMessages: parseJsonArray(widget.previewMessages),
    autoShowPreviewDelay: widget.autoShowPreviewDelay,
    showBranding: widget.showBranding,
    privacyPolicyUrl: widget.privacyPolicyUrl,
    enableLeadCapture: widget.enableLeadCapture,
    leadCaptureKeywords: parseJsonArray(widget.leadCaptureKeywords),
    leadCaptureMinutesThreshold: widget.leadCaptureMinutesThreshold,
    leadCaptureMessageThreshold: widget.leadCaptureMessageThreshold,
    enableBrochure: widget.enableBrochure,
    brochureSuggestionText: widget.brochureSuggestionText,
    openUiEnabled: widget.openUiEnabled,
    avatarStyle: widget.avatarStyle === "LOGO" ? "LOGO" : "WINKFOLD",
    avatarVariant: widget.avatarVariant || "bauhaus",
    defaultCountryCode: widget.defaultCountryCode || "US",
    emergencyPhone: widget.emergencyPhone ?? null,
    starterPrompts: parseJsonArray(widget.starterPrompts),
    visitorCaptureConfig: parseVisitorCaptureConfig(widget.visitorCaptureConfig),
  };
}

export function toWidgetPublicConfig(settings: WidgetWidgetConfig): WidgetPublicConfig {
  return {
    workspaceId: settings.workspaceId,
    publicKey: settings.publicKey,
    position: settings.position,
    theme: settings.theme,
    agentName: settings.displayName,
    welcomeMessage: settings.welcomeMessage,
    logoUrl: settings.logoUrl,
    primaryColor: settings.primaryColor,
    userBubbleColor: settings.userBubbleColor,
    userBubbleTextColor: settings.userBubbleTextColor,
    botBubbleColor: settings.botBubbleColor,
    botBubbleTextColor: settings.botBubbleTextColor,
    headerGradientFrom: settings.headerGradientFrom,
    headerGradientTo: settings.headerGradientTo,
    backgroundColor: settings.backgroundColor,
    textColor: settings.textColor,
    borderColor: settings.borderColor,
    fontFamily: settings.fontFamily,
    fontSize: settings.fontSize,
    launcherSize: settings.launcherSize,
    borderRadius: settings.borderRadiusStyle,
    shadowSize: settings.shadowSize,
    inputPlaceholder: settings.inputPlaceholder,
    suggestions: settings.suggestions,
    hideSuggestionsOnInteract: settings.hideSuggestionsOnInteract,
    previewMessages: settings.previewMessages,
    autoShowPreviewDelay: settings.autoShowPreviewDelay,
    showBranding: settings.showBranding,
    privacyPolicyUrl: settings.privacyPolicyUrl,
    enableLeadCapture: settings.enableLeadCapture,
    leadCaptureKeywords: settings.leadCaptureKeywords,
    leadCaptureMinutesThreshold: settings.leadCaptureMinutesThreshold,
    leadCaptureMessageThreshold: settings.leadCaptureMessageThreshold,
    enableBrochure: settings.enableBrochure,
    brochureSuggestionText: settings.brochureSuggestionText,
    allowedDomains: settings.authorizedDomains,
    openUiEnabled: settings.openUiEnabled,
    avatarStyle: settings.avatarStyle,
    avatarVariant: settings.avatarVariant,
    defaultCountryCode: settings.defaultCountryCode,
    emergencyPhone: settings.emergencyPhone,
    starterPrompts: settings.starterPrompts,
    visitorCaptureConfig: settings.visitorCaptureConfig,
  };
}

export async function getPublishedWidgetConfig(db: Db, widget: WidgetRecord) {
  if (widget.publishedVersion < 1) return null;
  const [publication] = await db
    .select({ config: widgetPublication.config })
    .from(widgetPublication)
    .where(
      and(
        eq(widgetPublication.widgetId, widget.id),
        eq(widgetPublication.version, widget.publishedVersion),
      ),
    )
    .limit(1);
  return parseWidgetPublicationSnapshot(publication?.config)?.config ?? null;
}

export async function getWidgetPublicationStatus(
  db: Db,
  widget: WidgetRecord,
): Promise<WidgetPublicationStatus> {
  const versions = await db
    .select({
      version: widgetPublication.version,
      publishedAt: widgetPublication.publishedAt,
      authorName: userTable.name,
    })
    .from(widgetPublication)
    .leftJoin(userTable, eq(widgetPublication.createdByUserId, userTable.id))
    .where(eq(widgetPublication.widgetId, widget.id))
    .orderBy(desc(widgetPublication.version))
    .limit(5);
  const current = versions.find((version) => version.version === widget.publishedVersion) ?? null;
  const publishedConfig = await getPublishedWidgetConfig(db, widget);
  let hasUnpublishedChanges = publishedConfig === null;
  if (publishedConfig) {
    try {
      hasUnpublishedChanges =
        JSON.stringify(publishedConfig) !== JSON.stringify(toWidgetPublishedConfig(widget));
    } catch {
      hasUnpublishedChanges = true;
    }
  }
  return { current, versions, hasUnpublishedChanges };
}

export function settingsFromPublishedConfig(
  widget: WidgetRecord,
  publishedConfig: WidgetPublishedConfig,
): WidgetWidgetConfig {
  const draft = toWidgetWidgetConfig(widget);
  return mergeWidgetPublication(publishedConfig, {
    workspaceId: draft.workspaceId,
    publicKey: draft.publicKey,
    isEnabled: draft.isEnabled,
    authorizedDomains: draft.authorizedDomains,
  });
}

export async function getPublicWidget(db: Db, publicKey: string) {
  return db.query.widget.findFirst({
    where: (fields, { eq }) => eq(fields.publicKey, publicKey),
    with: {
      workspace: {
        columns: {
          id: true,
          name: true,
        },
      },
    },
  });
}

export function validateEmbedOrigin(origin: string | null, allowedDomains: string[]) {
  if (!origin) return false;

  try {
    const hostname = new URL(origin).hostname.toLowerCase();
    return validateEmbedHostname(hostname, allowedDomains);
  } catch {
    return false;
  }
}

export function validateEmbedHostname(
  hostname: string | null | undefined,
  allowedDomains: string[],
) {
  if (!hostname) return false;
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!normalized || normalized.length > 253 || /[/:?#@\s]/.test(normalized)) return false;

  const effectiveDomains =
    allowedDomains.length > 0
      ? allowedDomains
      : env.ENV === "development" || process.env.NODE_ENV === "development"
        ? ["localhost", "127.0.0.1"]
        : [];

  if (effectiveDomains.length === 0) return false;
  return effectiveDomains.some((allowed) => hostnameMatches(normalized, allowed));
}
