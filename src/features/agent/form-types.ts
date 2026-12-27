import {
  normalizeHostname,
  normalizeLogoUrl,
  type VisitorCaptureConfig,
  type VisitorCaptureTriggerMode,
  type VisitorCustomField,
  type VisitorCustomFieldType,
  type VisitorFieldKey,
  type VisitorFieldRule,
  type WidgetModelProvider,
  type WidgetPosition,
  type WidgetWidgetConfig,
} from "@/features/widget/domain";
import type { AgentSettingsInput } from "@/features/agent/schema";

export type CustomFieldDraft = {
  key: string;
  label: string;
  type: VisitorCustomFieldType;
  required: boolean;
  optionsText: string;
};

export type VisitorCaptureDraft = {
  triggerMode: VisitorCaptureTriggerMode;
  messageThreshold: number;
  intentKeywordsText: string;
  fields: Record<VisitorFieldKey, VisitorFieldRule>;
  customFields: CustomFieldDraft[];
};

export type AgentFormState = {
  displayName: string;
  welcomeMessage: string;
  inputPlaceholder: string;
  instructions: string;
  escalationKeywords: string;
  emergencyPhone: string;
  defaultCountryCode: string;
  starterPrompts: string[];
  primaryColor: string;
  backgroundColor: string;
  textColor: string;
  userBubbleColor: string;
  userBubbleTextColor: string;
  botBubbleColor: string;
  botBubbleTextColor: string;
  avatarStyle: "WINKFOLD" | "LOGO";
  avatarVariant: string;
  logoUrl: string;
  position: WidgetPosition;
  openUiEnabled: boolean;
  enableLeadCapture: boolean;
  modelProvider: WidgetModelProvider;
  modelName: string;
  visitorCapture: VisitorCaptureDraft;
  authorizedDomains: string[];
};

export const AGENT_STARTER_SLOT_COUNT = 4;
export const AGENT_MAX_CUSTOM_FIELDS = 12;

export const AGENT_HEX_FIELDS: { key: ColorFieldKey; label: string }[] = [
  { key: "primaryColor", label: "Primary" },
  { key: "backgroundColor", label: "Background" },
  { key: "textColor", label: "Text" },
  { key: "userBubbleColor", label: "User bubble" },
  { key: "userBubbleTextColor", label: "User text" },
  { key: "botBubbleColor", label: "Bot bubble" },
  { key: "botBubbleTextColor", label: "Bot text" },
];

export type ColorFieldKey =
  | "primaryColor"
  | "backgroundColor"
  | "textColor"
  | "userBubbleColor"
  | "userBubbleTextColor"
  | "botBubbleColor"
  | "botBubbleTextColor";

export const VISITOR_FIELD_KEYS: VisitorFieldKey[] = [
  "name",
  "email",
  "phone",
  "address",
  "zipCode",
];

export const VISITOR_FIELD_LABELS: Record<VisitorFieldKey, string> = {
  name: "Name",
  email: "Email",
  phone: "Phone",
  address: "Address",
  zipCode: "Zip code",
};

export const CUSTOM_FIELD_TYPE_OPTIONS: { value: VisitorCustomFieldType; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "select", label: "Select" },
  { value: "textarea", label: "Textarea" },
];

function splitCommaList(raw: string, maxItems: number, maxLength: number): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .map((item) => item.slice(0, maxLength))
    .slice(0, maxItems);
}

function clampThreshold(value: number): number {
  if (!Number.isFinite(value)) return 2;
  return Math.min(10, Math.max(1, Math.round(value)));
}

function normalizeRule(rule: VisitorFieldRule): VisitorFieldRule {
  return {
    enabled: rule.enabled,
    required: rule.enabled ? rule.required : false,
  };
}

function emptyCustomField(): CustomFieldDraft {
  return { key: "", label: "", type: "text", required: false, optionsText: "" };
}

export { emptyCustomField };

export function formFromWidget(
  widget: WidgetWidgetConfig,
  workspace: { websiteUrl: string | null },
): AgentFormState {
  const starterPrompts = [...widget.starterPrompts];
  while (starterPrompts.length < AGENT_STARTER_SLOT_COUNT) {
    starterPrompts.push("");
  }

  const authorizedDomains = [...widget.authorizedDomains];
  if (authorizedDomains.length === 0 && workspace.websiteUrl) {
    const hostname = normalizeHostname(workspace.websiteUrl);
    if (hostname && !authorizedDomains.includes(hostname)) {
      authorizedDomains.push(hostname);
    }
  }

  const capture = widget.visitorCaptureConfig;

  return {
    displayName: widget.displayName,
    welcomeMessage: widget.welcomeMessage,
    inputPlaceholder: widget.inputPlaceholder,
    instructions: widget.instructions,
    escalationKeywords: widget.escalationKeywords,
    emergencyPhone: widget.emergencyPhone ?? "",
    defaultCountryCode: widget.defaultCountryCode || "US",
    starterPrompts: starterPrompts.slice(0, 8),
    primaryColor: widget.primaryColor,
    backgroundColor: widget.backgroundColor,
    textColor: widget.textColor,
    userBubbleColor: widget.userBubbleColor,
    userBubbleTextColor: widget.userBubbleTextColor,
    botBubbleColor: widget.botBubbleColor,
    botBubbleTextColor: widget.botBubbleTextColor,
    avatarStyle: widget.avatarStyle === "LOGO" ? "LOGO" : "WINKFOLD",
    avatarVariant: widget.avatarVariant || "bauhaus",
    logoUrl: widget.logoUrl ?? "",
    position: widget.position,
    openUiEnabled: widget.openUiEnabled,
    enableLeadCapture: widget.enableLeadCapture,
    modelProvider: widget.modelProvider,
    modelName: widget.modelName,
    authorizedDomains,
    visitorCapture: {
      triggerMode: capture.triggerMode,
      messageThreshold: clampThreshold(capture.messageThreshold),
      intentKeywordsText: capture.intentKeywords.join(", "),
      fields: {
        name: { ...capture.fields.name },
        email: { ...capture.fields.email },
        phone: { ...capture.fields.phone },
        address: { ...capture.fields.address },
        zipCode: { ...capture.fields.zipCode },
      },
      customFields: capture.customFields.map((field) => ({
        key: field.key,
        label: field.label,
        type: field.type,
        required: field.required,
        optionsText: (field.options ?? []).join(", "),
      })),
    },
  };
}

export function buildAgentSettingsPayload(
  form: AgentFormState,
  overrides?: { authorizedDomains?: string[] },
): AgentSettingsInput {
  const starterPrompts = form.starterPrompts
    .map((prompt) => prompt.trim())
    .filter((prompt) => prompt.length > 0)
    .slice(0, 8);

  const customFields: VisitorCustomField[] = form.visitorCapture.customFields
    .map((field) => {
      const key = field.key.trim();
      const label = field.label.trim();
      const base: VisitorCustomField = {
        key,
        label,
        type: field.type,
        required: field.required,
      };
      if (field.type === "select") {
        return {
          ...base,
          options: splitCommaList(field.optionsText, 12, 80),
        };
      }
      return base;
    })
    .filter((field) => field.key.length > 0 || field.label.length > 0)
    .slice(0, AGENT_MAX_CUSTOM_FIELDS);

  const visitorCaptureConfig: VisitorCaptureConfig = {
    triggerMode: form.visitorCapture.triggerMode,
    messageThreshold: clampThreshold(form.visitorCapture.messageThreshold),
    intentKeywords: splitCommaList(form.visitorCapture.intentKeywordsText, 20, 40),
    fields: {
      name: normalizeRule(form.visitorCapture.fields.name),
      email: normalizeRule(form.visitorCapture.fields.email),
      phone: normalizeRule(form.visitorCapture.fields.phone),
      address: normalizeRule(form.visitorCapture.fields.address),
      zipCode: normalizeRule(form.visitorCapture.fields.zipCode),
    },
    customFields,
  };

  return {
    displayName: form.displayName.trim(),
    welcomeMessage: form.welcomeMessage.trim(),
    inputPlaceholder: form.inputPlaceholder.trim(),
    instructions: form.instructions.trim(),
    escalationKeywords: form.escalationKeywords.trim(),
    emergencyPhone: form.emergencyPhone.trim() ? form.emergencyPhone.trim() : null,
    defaultCountryCode: form.defaultCountryCode.trim().toUpperCase(),
    starterPrompts,
    primaryColor: form.primaryColor.trim().toLowerCase(),
    backgroundColor: form.backgroundColor.trim().toLowerCase(),
    textColor: form.textColor.trim().toLowerCase(),
    userBubbleColor: form.userBubbleColor.trim().toLowerCase(),
    userBubbleTextColor: form.userBubbleTextColor.trim().toLowerCase(),
    botBubbleColor: form.botBubbleColor.trim().toLowerCase(),
    botBubbleTextColor: form.botBubbleTextColor.trim().toLowerCase(),
    logoUrl: form.logoUrl.trim() || null,
    avatarStyle: form.avatarStyle,
    avatarVariant: form.avatarVariant.trim() || "bauhaus",
    position: form.position,
    openUiEnabled: form.openUiEnabled,
    enableLeadCapture: form.enableLeadCapture,
    visitorCaptureConfig,
    authorizedDomains: overrides?.authorizedDomains ?? form.authorizedDomains,
    modelProvider: form.modelProvider,
    modelName: form.modelName,
  };
}

export function validateAgentForm(form: AgentFormState): string | null {
  const requiredText: { value: string; label: string }[] = [
    { value: form.displayName, label: "Display name" },
    { value: form.welcomeMessage, label: "Welcome message" },
    { value: form.inputPlaceholder, label: "Input placeholder" },
    { value: form.instructions, label: "Instructions" },
    { value: form.escalationKeywords, label: "Escalation keywords" },
  ];
  for (const item of requiredText) {
    if (!item.value.trim()) {
      return `${item.label} is required.`;
    }
  }

  if (!/^[A-Za-z]{2}$/.test(form.defaultCountryCode.trim())) {
    return "Use a 2-letter country code like US.";
  }

  const phone = form.emergencyPhone.trim();
  if (phone && !/^[+()\d\s.-]{3,40}$/.test(phone)) {
    return "Enter a valid emergency phone number.";
  }

  const logoUrl = form.logoUrl.trim();
  if (logoUrl && !normalizeLogoUrl(logoUrl)) {
    return "Enter a valid http or https logo URL.";
  }

  for (const field of AGENT_HEX_FIELDS) {
    if (!/^#[0-9a-f]{6}$/i.test(form[field.key].trim())) {
      return `${field.label} must be a 6-digit hex color like #14533c.`;
    }
  }

  const threshold = form.visitorCapture.messageThreshold;
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 10) {
    return "Message threshold must be between 1 and 10.";
  }

  for (const [index, field] of form.visitorCapture.customFields.entries()) {
    const hasKey = field.key.trim().length > 0;
    const hasLabel = field.label.trim().length > 0;
    if (!hasKey && !hasLabel) continue;
    if (!hasKey) {
      return `Custom field ${index + 1} key is required.`;
    }
    if (!hasLabel) {
      return `Custom field ${index + 1} label is required.`;
    }
  }

  return null;
}

export function areAgentFormsEqual(a: AgentFormState, b: AgentFormState): boolean {
  return (
    JSON.stringify(buildAgentSettingsPayload(a)) === JSON.stringify(buildAgentSettingsPayload(b))
  );
}
