import { Composio, type AuthSchemeType } from "@composio/core";
import { z } from "zod";

import { env } from "@/lib/env/server";

export const COMPOSIO_TOOLKITS = {
  GMAIL: "gmail",
  GOOGLE_CALENDAR: "googlecalendar",
  GOOGLE_SHEETS: "googlesheets",
  SLACK: "slack",
  DISCORD: "discordbot",
  GCHAT: "google_chat",
  WHATSAPP: "whatsapp",
  TEAMS: "microsoft_teams",
  HUBSPOT: "hubspot",
  NOTION: "notion",
  AIRTABLE: "airtable",
  LINEAR: "linear",
  RESEND: "resend",
  TYPEFORM: "typeform",
  CAL: "cal",
} as const;

export type ComposioProvider = keyof typeof COMPOSIO_TOOLKITS;

export const COMPOSIO_PROVIDER_SLUGS: Record<ComposioProvider, string> = {
  GMAIL: "gmail",
  GOOGLE_CALENDAR: "google-calendar",
  GOOGLE_SHEETS: "google-sheets",
  SLACK: "slack",
  DISCORD: "discord",
  GCHAT: "google-chat",
  WHATSAPP: "whatsapp",
  TEAMS: "microsoft-teams",
  HUBSPOT: "hubspot",
  NOTION: "notion",
  AIRTABLE: "airtable",
  LINEAR: "linear",
  RESEND: "resend",
  TYPEFORM: "typeform",
  CAL: "cal",
};

export const COMPOSIO_PROVIDER_PREFIX = "COMPOSIO:";
export const COMPOSIO_CATALOG_SLUG_PREFIX = "composio:";

const COMPOSIO_TOOLKIT_SLUG_PATTERN = /^[a-z0-9_][a-z0-9._-]{0,99}$/;

export const composioIntegrationConfigSchema = z
  .object({
    toolkit: z.string().optional(),
    authConfigId: z.string().optional(),
    authMode: z.enum(["managed", "custom"]).optional(),
    authScheme: z.string().optional(),
    workspaceManagedAuthConfig: z.boolean().optional(),
    previousAuthConfigId: z.string().optional(),
    previousWorkspaceManagedAuthConfig: z.boolean().optional(),
    pendingAuthConfigCleanupIds: z.array(z.string()).optional(),
    webhookToken: z.string().optional(),
    authCallbackToken: z.string().optional(),
    disconnectToken: z.string().optional(),
  })
  .passthrough();
export type ComposioIntegrationConfig = z.infer<typeof composioIntegrationConfigSchema>;

export function parseComposioIntegrationConfig(value: string): ComposioIntegrationConfig {
  try {
    const parsed: unknown = JSON.parse(value);
    const result = composioIntegrationConfigSchema.safeParse(parsed);
    return result.success ? result.data : {};
  } catch {
    return {};
  }
}

export function getComposioProviderBySlug(slug: string): ComposioProvider | null {
  if (slug.startsWith(COMPOSIO_CATALOG_SLUG_PREFIX)) {
    const toolkitSlug = slug.slice(COMPOSIO_CATALOG_SLUG_PREFIX.length);
    const byToolkit = Object.entries(COMPOSIO_TOOLKITS).find(([, value]) => value === toolkitSlug);
    return (byToolkit?.[0] as ComposioProvider | undefined) ?? null;
  }
  const bySlug = Object.entries(COMPOSIO_PROVIDER_SLUGS).find(([, value]) => value === slug);
  if (bySlug) return bySlug[0] as ComposioProvider;
  // Composio's own toolkit slugs (for example `googlecalendar`) also resolve to
  // their curated Cogni provider so one toolkit never gets two connection rows.
  const byToolkit = Object.entries(COMPOSIO_TOOLKITS).find(([, value]) => value === slug);
  return (byToolkit?.[0] as ComposioProvider | undefined) ?? null;
}

export function getComposioProviderKeyBySlug(slug: string): string | null {
  const toolkitSlug = slug.startsWith(COMPOSIO_CATALOG_SLUG_PREFIX)
    ? slug.slice(COMPOSIO_CATALOG_SLUG_PREFIX.length)
    : slug;
  if (!COMPOSIO_TOOLKIT_SLUG_PATTERN.test(toolkitSlug)) return null;
  return getComposioProviderBySlug(slug) ?? `${COMPOSIO_PROVIDER_PREFIX}${toolkitSlug}`;
}

export function getComposioToolkitSlug(provider: string): string | null {
  if (Object.hasOwn(COMPOSIO_TOOLKITS, provider)) {
    return COMPOSIO_TOOLKITS[provider as ComposioProvider];
  }

  if (!provider.startsWith(COMPOSIO_PROVIDER_PREFIX)) return null;
  const slug = provider.slice(COMPOSIO_PROVIDER_PREFIX.length);
  return COMPOSIO_TOOLKIT_SLUG_PATTERN.test(slug) ? slug : null;
}

export function getComposioIntegrationSlug(provider: string): string | null {
  const knownProvider = Object.keys(COMPOSIO_PROVIDER_SLUGS).find((key) => key === provider) as
    | ComposioProvider
    | undefined;
  if (knownProvider) return COMPOSIO_PROVIDER_SLUGS[knownProvider];
  const toolkitSlug = getComposioToolkitSlug(provider);
  return toolkitSlug ? `${COMPOSIO_CATALOG_SLUG_PREFIX}${toolkitSlug}` : null;
}

/**
 * Older rows stored generic toolkits as `COMPOSIO:<toolkit>`. Lookups include
 * both keys so existing connections keep resolving after a provider becomes
 * a first-class curated integration.
 */
export function getIntegrationProviderCandidates(provider: string): string[] {
  const toolkit = getComposioToolkitSlug(provider);
  if (!toolkit) return [provider];
  const legacy = `${COMPOSIO_PROVIDER_PREFIX}${toolkit}`;
  return legacy === provider ? [provider] : [provider, legacy];
}

export function createComposioClient() {
  if (!env.COMPOSIO_API_KEY) {
    throw new Error("Composio is not configured. Add COMPOSIO_API_KEY to the server environment.");
  }
  return new Composio({ apiKey: env.COMPOSIO_API_KEY });
}

export async function getOrCreateAuthConfig(composio: Composio, toolkit: string) {
  const usesCustomGoogleAuth = toolkit === COMPOSIO_TOOLKITS.GCHAT;
  const existing = await composio.authConfigs.list({
    toolkit,
    isComposioManaged: !usesCustomGoogleAuth,
    showDisabled: false,
    limit: 1,
  });
  const authConfig = existing.items[0];
  if (authConfig) return authConfig.id;

  if (usesCustomGoogleAuth) {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      throw new Error("Google Chat connection requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.");
    }
    const created = await composio.authConfigs.create(toolkit, {
      type: "use_custom_auth",
      authScheme: "OAUTH2",
      name: "Cogni Google Chat connection",
      credentials: {
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
      },
    });
    return created.id;
  }

  const created = await composio.authConfigs.create(toolkit, {
    type: "use_composio_managed_auth",
    name: `Cogni ${toolkit} connection`,
  });
  return created.id;
}

export async function getOrCreateManagedAuthConfig(
  composio: Composio,
  toolkit: string,
  authScheme: AuthSchemeType,
) {
  const existing = await composio.authConfigs.list({
    toolkit,
    isComposioManaged: true,
    showDisabled: false,
    limit: 20,
  });
  const authConfig = existing.items.find((item) => item.authScheme === authScheme);
  if (authConfig) return authConfig.id;

  const created = await composio.authConfigs.create(toolkit, {
    type: "use_composio_managed_auth",
    name: `Cogni ${toolkit} ${authScheme} connection`,
  });
  if (created.authScheme !== authScheme) {
    await composio.authConfigs.delete(created.id).catch(() => undefined);
    throw new Error("Composio created a managed auth config with a different scheme.");
  }
  return created.id;
}

export async function createWorkspaceAuthConfig({
  composio,
  toolkit,
  authScheme,
  credentials,
  workspaceName,
}: {
  composio: Composio;
  toolkit: string;
  authScheme: AuthSchemeType;
  credentials: Record<string, string>;
  workspaceName: string;
}) {
  const workspaceAlias = workspaceName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const created = await composio.authConfigs.create(toolkit, {
    type: "use_custom_auth",
    authScheme,
    name: `Cogni ${workspaceAlias || "workspace"} ${toolkit} connection`,
    credentials,
  });
  return created.id;
}
