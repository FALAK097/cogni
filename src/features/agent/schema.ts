import { z } from "zod";

import {
  normalizeHostname,
  normalizeLogoUrl,
  type VisitorCustomField,
} from "@/features/widget/domain";

export const AGENT_HEX_COLOR_REGEX = /^#[0-9a-f]{6}$/i;

const hexColorSchema = z
  .string()
  .trim()
  .regex(AGENT_HEX_COLOR_REGEX, "Enter a 6-digit hex color like #2f4bff.")
  .transform((value) => value.toLowerCase());

const visitorFieldRuleSchema = z.object({
  enabled: z.boolean(),
  required: z.boolean(),
});

const promptListSchema = z
  .array(z.string().trim().max(120, "Starter prompts must be 120 characters or fewer."))
  .max(8)
  .transform((items) =>
    items
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
      .slice(0, 8),
  );

export const visitorCaptureConfigInputSchema = z.object({
  triggerMode: z.enum(["ON_FIRST_CONVO", "AFTER_N_MESSAGES", "ON_INTENT"]),
  messageThreshold: z.number().int().min(1).max(10),
  intentKeywords: z
    .array(z.string().trim().max(40))
    .max(20)
    .transform((items) =>
      items
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
        .slice(0, 20),
    ),
  fields: z
    .object({
      name: visitorFieldRuleSchema,
      email: visitorFieldRuleSchema,
      phone: visitorFieldRuleSchema,
      address: visitorFieldRuleSchema,
      zipCode: visitorFieldRuleSchema,
    })
    .transform((fields) => ({
      name: {
        enabled: fields.name.enabled,
        required: fields.name.enabled ? fields.name.required : false,
      },
      email: {
        enabled: fields.email.enabled,
        required: fields.email.enabled ? fields.email.required : false,
      },
      phone: {
        enabled: fields.phone.enabled,
        required: fields.phone.enabled ? fields.phone.required : false,
      },
      address: {
        enabled: fields.address.enabled,
        required: fields.address.enabled ? fields.address.required : false,
      },
      zipCode: {
        enabled: fields.zipCode.enabled,
        required: fields.zipCode.enabled ? fields.zipCode.required : false,
      },
    })),
  customFields: z
    .array(
      z.object({
        key: z.string().trim().min(1, "Custom field key is required.").max(60),
        label: z.string().trim().min(1, "Custom field label is required.").max(80),
        type: z.enum(["text", "email", "phone", "select", "textarea"]),
        required: z.boolean(),
        placeholder: z.string().trim().max(120).optional(),
        options: z.array(z.string().trim().max(80)).max(12).optional(),
      }),
    )
    .max(12)
    .transform((fields): VisitorCustomField[] =>
      fields.map((field) => {
        const placeholder = field.placeholder?.trim();
        if (field.type === "select") {
          const options = (field.options ?? [])
            .map((option) => option.trim())
            .filter((option) => option.length > 0)
            .slice(0, 12);
          return {
            key: field.key.trim(),
            label: field.label.trim(),
            type: field.type,
            required: field.required,
            ...(placeholder ? { placeholder } : {}),
            options,
          };
        }
        return {
          key: field.key.trim(),
          label: field.label.trim(),
          type: field.type,
          required: field.required,
          ...(placeholder ? { placeholder } : {}),
        };
      }),
    ),
});

export const agentSettingsInputSchema = z.object({
  displayName: z.string().trim().min(1, "Agent name is required.").max(60),
  welcomeMessage: z.string().trim().min(1, "Welcome message is required.").max(240),
  inputPlaceholder: z.string().trim().min(1, "Input placeholder is required.").max(80),
  instructions: z.string().trim().min(1, "Instructions are required.").max(4000),
  escalationKeywords: z.string().trim().min(1, "Escalation keywords are required.").max(500),
  emergencyPhone: z.union([z.string(), z.null()]).transform((value, ctx) => {
    if (value === null) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (!/^[+()\d\s.-]{3,40}$/.test(trimmed)) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid phone number.",
      });
      return z.NEVER;
    }
    return trimmed;
  }),
  defaultCountryCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, "Use a 2-letter country code like US.")
    .transform((value) => value.toUpperCase()),
  starterPrompts: promptListSchema,
  suggestions: promptListSchema.optional(),
  primaryColor: hexColorSchema,
  backgroundColor: hexColorSchema,
  textColor: hexColorSchema,
  userBubbleColor: hexColorSchema,
  userBubbleTextColor: hexColorSchema,
  botBubbleColor: hexColorSchema,
  botBubbleTextColor: hexColorSchema,
  logoUrl: z.union([z.string(), z.null()]).transform((value, ctx) => {
    if (value === null) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    const normalized = normalizeLogoUrl(trimmed);
    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid http or https logo URL.",
      });
      return z.NEVER;
    }
    return normalized;
  }),
  avatarStyle: z.enum(["WINKFOLD", "LOGO"]),
  avatarVariant: z.string().trim().min(1).max(40),
  position: z.enum(["bottom-left", "bottom-right"]),
  openUiEnabled: z.boolean(),
  enableLeadCapture: z.boolean(),
  visitorCaptureConfig: visitorCaptureConfigInputSchema,
  authorizedDomains: z
    .array(
      z
        .string()
        .trim()
        .max(255)
        .refine((value) => !!normalizeHostname(value), "Enter a valid domain."),
    )
    .max(50)
    .transform((values) => {
      const unique = new Set<string>();
      for (const value of values) {
        if (!value) continue;
        const normalized = normalizeHostname(value);
        if (normalized) unique.add(normalized);
      }
      return [...unique];
    }),
  modelProvider: z.enum(["OPENAI", "OPENROUTER"]).optional(),
  modelName: z.string().trim().min(1).max(80).optional(),
});

export type AgentSettingsInput = z.infer<typeof agentSettingsInputSchema>;
