export type WidgetPosition = "bottom-left" | "bottom-right";
export type WidgetLauncherSize = "sm" | "md" | "lg";
export type WidgetModelProvider = "OPENAI" | "OPENROUTER";
export type WidgetTheme = "light" | "dark";
export type WidgetBorderRadiusStyle = "none" | "default" | "full";
export type WidgetShadowSize = "none" | "md" | "lg";

export const WIDGET_FONT_FAMILIES = ["Inter", "Geist", "System UI", "Roboto", "Open Sans"] as const;
export type WidgetFontFamily = (typeof WIDGET_FONT_FAMILIES)[number];

export const WIDGET_FONT_SIZES = ["12px", "13px", "14px", "15px", "16px"] as const;
export type WidgetFontSize = (typeof WIDGET_FONT_SIZES)[number];

export type VisitorFieldKey = "name" | "email" | "phone" | "address" | "zipCode";

export type VisitorCaptureTriggerMode = "ON_FIRST_CONVO" | "AFTER_N_MESSAGES" | "ON_INTENT";

export type VisitorCustomFieldType = "text" | "email" | "phone" | "select" | "textarea";

export type VisitorCustomField = {
  key: string;
  label: string;
  type: VisitorCustomFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
};

export type VisitorFieldRule = {
  enabled: boolean;
  required: boolean;
};

export type VisitorCaptureConfig = {
  triggerMode: VisitorCaptureTriggerMode;
  messageThreshold: number;
  intentKeywords: string[];
  fields: Record<VisitorFieldKey, VisitorFieldRule>;
  customFields: VisitorCustomField[];
};

export const DEFAULT_VISITOR_CAPTURE_CONFIG: VisitorCaptureConfig = {
  triggerMode: "ON_FIRST_CONVO",
  messageThreshold: 2,
  intentKeywords: ["quote", "estimate", "book", "schedule", "emergency", "callback"],
  fields: {
    name: { enabled: true, required: true },
    email: { enabled: true, required: true },
    phone: { enabled: true, required: false },
    address: { enabled: false, required: false },
    zipCode: { enabled: false, required: false },
  },
  customFields: [],
};

const visitorFieldKeys: VisitorFieldKey[] = ["name", "email", "phone", "address", "zipCode"];

function toBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function parseVisitorCaptureConfig(raw: string | null | undefined): VisitorCaptureConfig {
  if (!raw) {
    return structuredClone(DEFAULT_VISITOR_CAPTURE_CONFIG);
  }

  try {
    const parsed = JSON.parse(raw) as Partial<VisitorCaptureConfig> | null;
    if (!parsed || typeof parsed !== "object") {
      return structuredClone(DEFAULT_VISITOR_CAPTURE_CONFIG);
    }

    const triggerMode: VisitorCaptureTriggerMode =
      parsed.triggerMode === "AFTER_N_MESSAGES" || parsed.triggerMode === "ON_INTENT"
        ? parsed.triggerMode
        : "ON_FIRST_CONVO";

    const fields = { ...DEFAULT_VISITOR_CAPTURE_CONFIG.fields };
    if (parsed.fields && typeof parsed.fields === "object") {
      for (const key of visitorFieldKeys) {
        const rule = parsed.fields[key];
        if (rule && typeof rule === "object") {
          fields[key] = {
            enabled: toBoolean(rule.enabled, fields[key].enabled),
            required: toBoolean(rule.required, fields[key].required),
          };
        }
      }
    }

    const customFields = Array.isArray(parsed.customFields)
      ? parsed.customFields
          .filter((field): field is VisitorCustomField => {
            if (!field || typeof field !== "object") return false;
            const candidate = field as Partial<VisitorCustomField>;
            return (
              typeof candidate.key === "string" &&
              candidate.key.trim().length > 0 &&
              typeof candidate.label === "string" &&
              candidate.label.trim().length > 0 &&
              ["text", "email", "phone", "select", "textarea"].includes(candidate.type ?? "")
            );
          })
          .map((field) => ({
            key: field.key.trim().slice(0, 60),
            label: field.label.trim().slice(0, 80),
            type: field.type,
            required: Boolean(field.required),
            placeholder:
              typeof field.placeholder === "string" ? field.placeholder.slice(0, 120) : undefined,
            options: Array.isArray(field.options)
              ? field.options
                  .filter((option): option is string => typeof option === "string")
                  .slice(0, 12)
              : undefined,
          }))
          .slice(0, 12)
      : [];

    return {
      triggerMode,
      messageThreshold:
        typeof parsed.messageThreshold === "number" && Number.isFinite(parsed.messageThreshold)
          ? Math.min(10, Math.max(1, Math.round(parsed.messageThreshold)))
          : DEFAULT_VISITOR_CAPTURE_CONFIG.messageThreshold,
      intentKeywords: Array.isArray(parsed.intentKeywords)
        ? parsed.intentKeywords
            .filter(
              (keyword): keyword is string =>
                typeof keyword === "string" && keyword.trim().length > 0,
            )
            .map((keyword) => keyword.trim().slice(0, 40))
            .slice(0, 20)
        : [...DEFAULT_VISITOR_CAPTURE_CONFIG.intentKeywords],
      fields,
      customFields,
    };
  } catch {
    return structuredClone(DEFAULT_VISITOR_CAPTURE_CONFIG);
  }
}

export function defaultVisitorCaptureConfigJson(): string {
  return JSON.stringify(DEFAULT_VISITOR_CAPTURE_CONFIG);
}

export type WidgetWidgetConfig = {
  publicKey: string;
  workspaceId: string;
  displayName: string;
  welcomeMessage: string;
  inputPlaceholder: string;
  primaryColor: string;
  backgroundColor: string;
  textColor: string;
  borderColor: string;
  fontFamily: string;
  fontSize: string;
  position: WidgetPosition;
  launcherSize: WidgetLauncherSize;
  panelWidth: number;
  panelHeight: number;
  borderRadius: number;
  borderRadiusStyle: WidgetBorderRadiusStyle;
  logoUrl: string | null;
  instructions: string;
  escalationKeywords: string;
  modelProvider: WidgetModelProvider;
  modelName: string;
  isEnabled: boolean;
  authorizedDomains: string[];
  theme: WidgetTheme;
  userBubbleColor: string;
  userBubbleTextColor: string;
  botBubbleColor: string;
  botBubbleTextColor: string;
  headerGradientFrom: string;
  headerGradientTo: string;
  shadowSize: WidgetShadowSize;
  suggestions: string[];
  hideSuggestionsOnInteract: boolean;
  previewMessages: string[];
  autoShowPreviewDelay: number;
  showBranding: boolean;
  privacyPolicyUrl: string;
  enableLeadCapture: boolean;
  leadCaptureKeywords: string[];
  leadCaptureMinutesThreshold: number;
  leadCaptureMessageThreshold: number;
  enableBrochure: boolean;
  brochureSuggestionText: string;
  openUiEnabled: boolean;
  avatarStyle: "WINKFOLD" | "LOGO";
  avatarVariant: string;
  defaultCountryCode: string;
  emergencyPhone: string | null;
  starterPrompts: string[];
  visitorCaptureConfig: VisitorCaptureConfig;
};

export type WidgetSettings = WidgetWidgetConfig;

export type WidgetBookingConfig = {
  enabled: boolean;
  timezone: string;
  durationMinutes: number;
  minimumNoticeMinutes: number;
  bufferMinutes?: number;
  allowedDays?: number[];
  handoffFallback?: string;
  notificationChannel?: "INBOX";
  workingHours: { start: string; end: string; weekdays: number[] };
};

export type WidgetPublishedConfig = Omit<
  WidgetWidgetConfig,
  "workspaceId" | "publicKey" | "isEnabled" | "authorizedDomains"
> & { booking: WidgetBookingConfig };

export type WidgetPublicationVersion = {
  version: number;
  publishedAt: string;
  authorName: string | null;
};

export type WidgetPublicationStatus = {
  current: WidgetPublicationVersion | null;
  versions: WidgetPublicationVersion[];
  hasUnpublishedChanges: boolean;
};

export type WidgetPublicConfig = {
  workspaceId: string;
  publicKey: string;
  position: WidgetPosition;
  theme: WidgetTheme;
  agentName: string;
  welcomeMessage: string;
  logoUrl: string | null;
  primaryColor: string;
  userBubbleColor: string;
  userBubbleTextColor: string;
  botBubbleColor: string;
  botBubbleTextColor: string;
  headerGradientFrom: string;
  headerGradientTo: string;
  backgroundColor: string;
  textColor: string;
  borderColor: string;
  fontFamily: string;
  fontSize: string;
  launcherSize: WidgetLauncherSize;
  borderRadius: WidgetBorderRadiusStyle;
  shadowSize: WidgetShadowSize;
  inputPlaceholder: string;
  suggestions: string[];
  hideSuggestionsOnInteract: boolean;
  previewMessages: string[];
  autoShowPreviewDelay: number;
  showBranding: boolean;
  privacyPolicyUrl: string;
  enableLeadCapture: boolean;
  leadCaptureKeywords: string[];
  leadCaptureMinutesThreshold: number;
  leadCaptureMessageThreshold: number;
  enableBrochure: boolean;
  brochureSuggestionText: string;
  allowedDomains: string[];
  openUiEnabled: boolean;
  avatarStyle: "WINKFOLD" | "LOGO";
  avatarVariant: string;
  defaultCountryCode: string;
  emergencyPhone: string | null;
  starterPrompts: string[];
  visitorCaptureConfig: VisitorCaptureConfig;
};

export const widgetModelOptions: Record<WidgetModelProvider, { label: string; value: string }[]> = {
  OPENAI: [
    { label: "GPT-6 Luna (Default)", value: "gpt-6-luna" },
    { label: "GPT-5.4 Nano", value: "gpt-5.4-nano" },
    { label: "GPT-5.4 Mini", value: "gpt-5.4-mini" },
  ],
  OPENROUTER: [{ label: "OpenRouter Free (Fallback)", value: "openrouter/free" }],
};

export function parseJsonArray(value: string, fallback: string[] = []) {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return fallback;
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return fallback;
  }
}

export function stringifyJsonArray(value: string[]) {
  return JSON.stringify(value);
}

export function normalizePosition(value: string): WidgetPosition {
  if (value === "LEFT" || value === "bottom-left") return "bottom-left";
  return "bottom-right";
}

export function normalizeLauncherSize(value: string): WidgetLauncherSize {
  const normalized = value.toLowerCase();
  if (normalized === "small" || normalized === "sm") return "sm";
  if (normalized === "large" || normalized === "lg") return "lg";
  return "md";
}

export function normalizeFontFamily(value: string): WidgetFontFamily {
  return WIDGET_FONT_FAMILIES.includes(value as WidgetFontFamily)
    ? (value as WidgetFontFamily)
    : "Inter";
}

export function normalizeFontSize(value: string): WidgetFontSize {
  return WIDGET_FONT_SIZES.includes(value as WidgetFontSize) ? (value as WidgetFontSize) : "14px";
}

export function normalizeLogoUrl(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:image/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizeHostname(value: string) {
  const trimmed = value.trim().toLowerCase();

  if (!trimmed) {
    return null;
  }

  const wildcard = trimmed.startsWith("*.");
  const candidate = wildcard ? trimmed.slice(2) : trimmed;

  try {
    const url = new URL(candidate.includes("://") ? candidate : `https://${candidate}`);
    const hostname = url.hostname.replace(/\.$/, "");

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      hostname.length > 253 ||
      hostname
        .split(".")
        .some((label) => !/^([a-z0-9]|[a-z0-9][a-z0-9-]{0,61}[a-z0-9])$/.test(label)) ||
      (wildcard && (!hostname.includes(".") || /^[0-9.]+$/.test(hostname)))
    ) {
      return null;
    }

    return wildcard ? `*.${hostname}` : hostname;
  } catch {
    return null;
  }
}

export function normalizeHostnameForMatch(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase().replace(/\.$/, "");
  return normalized || null;
}

export function hostnameMatches(hostname: string, allowedHostname: string) {
  if (allowedHostname.startsWith("*.")) {
    const root = allowedHostname.slice(2);
    return hostname !== root && hostname.endsWith(`.${root}`);
  }

  return hostname === allowedHostname;
}
