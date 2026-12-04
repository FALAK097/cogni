import "server-only";

import type { AuthSchemeType } from "@composio/core";
import { z } from "zod";

import { createComposioClient } from "@/features/integrations/server/composio-connections";
import { env } from "@/lib/env/server";

const toolkitSlugSchema = z.string().regex(/^[a-z0-9_][a-z0-9._-]{0,99}$/);
const catalogPageSchema = z.object({
  items: z.array(z.unknown()),
  next_cursor: z.string().nullable().optional(),
  total_items: z.number().int().nonnegative().optional(),
});

const catalogCategories = [
  { slug: "analytics", name: "Analytics" },
  { slug: "artificial-intelligence", name: "AI" },
  { slug: "communication", name: "Communication" },
  { slug: "crm", name: "CRM" },
  { slug: "customer-support", name: "Customer support" },
  { slug: "developer-tools", name: "Developer tools" },
  { slug: "ecommerce", name: "Ecommerce" },
  { slug: "email", name: "Email" },
  { slug: "marketing-automation", name: "Marketing" },
  { slug: "productivity", name: "Productivity" },
  { slug: "project-management", name: "Project management" },
  { slug: "scheduling-&-booking", name: "Scheduling" },
] as const;

const rawToolkitSchema = z.object({
  name: z.string().trim().min(1).max(160),
  slug: toolkitSlugSchema,
  is_local_toolkit: z.boolean(),
  auth_schemes: z.array(z.string()).optional().default([]),
  composio_managed_auth_schemes: z.array(z.string()).optional().default([]),
  no_auth: z.boolean().optional().default(false),
  meta: z
    .object({
      description: z.string().optional(),
      logo: z.string().optional(),
      tools_count: z.number().int().nonnegative().optional(),
      triggers_count: z.number().int().nonnegative().optional(),
      categories: z
        .array(
          z.object({
            id: z.string(),
            name: z.string(),
          }),
        )
        .optional(),
    })
    .optional()
    .default({}),
});

export type ComposioCatalogToolkit = {
  slug: string;
  name: string;
  description: string;
  logoUrl: string | null;
  categories: Array<{ slug: string; name: string }>;
  authSchemes: string[];
  managedAuthSchemes: string[];
  noAuth: boolean;
  toolsCount: number;
  triggersCount: number;
  isConnectable: boolean;
};

export type ComposioAuthField = {
  name: string;
  displayName: string;
  description: string;
  type: string;
  isSecret: boolean;
  required: boolean;
};

export type ComposioAuthOption = {
  scheme: string;
  mode: "managed" | "custom";
  name: string;
  authHintUrl: string | null;
  requiredFields: ComposioAuthField[];
  canConnect: boolean;
};

export type ComposioToolkitDetails = ComposioCatalogToolkit & {
  authOptions: ComposioAuthOption[];
};

function getSafeHttpsUrl(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function tryMapCatalogToolkit(value: unknown): ComposioCatalogToolkit | null {
  try {
    return mapCatalogToolkit(value);
  } catch {
    return null;
  }
}

function mapCatalogToolkit(value: unknown): ComposioCatalogToolkit {
  const parsed = rawToolkitSchema.parse(value);
  const managedAuthSchemes = parsed.composio_managed_auth_schemes;
  const authSchemes = parsed.auth_schemes;

  return {
    slug: parsed.slug,
    name: parsed.name,
    description: parsed.meta.description?.trim() ?? "",
    logoUrl: getSafeHttpsUrl(parsed.meta.logo),
    categories: (parsed.meta.categories ?? []).map(({ id, name }) => ({
      slug: id,
      name,
    })),
    authSchemes,
    managedAuthSchemes,
    noAuth: parsed.no_auth,
    toolsCount: parsed.meta.tools_count ?? 0,
    triggersCount: parsed.meta.triggers_count ?? 0,
    isConnectable: !parsed.no_auth && authSchemes.length > 0,
  };
}

export async function listComposioCatalog({
  workspaceId,
  search = "",
  category = "",
  cursor = "",
}: {
  workspaceId: string;
  search?: string;
  category?: string;
  cursor?: string;
}) {
  if (!env.COMPOSIO_API_KEY) throw new Error("App integrations are not configured.");

  const url = new URL("https://backend.composio.dev/api/v3.1/toolkits");
  url.searchParams.set("limit", "24");
  url.searchParams.set("sort_by", "alphabetically");
  url.searchParams.set("type", "all");
  url.searchParams.set("user_id", workspaceId);
  if (search) url.searchParams.set("search", search);
  if (category) url.searchParams.set("category", category);
  if (cursor) url.searchParams.set("cursor", cursor);

  const response = await fetch(url, {
    headers: { "x-api-key": env.COMPOSIO_API_KEY, Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error("App catalog request failed.");

  const page = catalogPageSchema.parse(await response.json());
  const items = page.items.flatMap((toolkit) => {
    if (typeof toolkit !== "object" || toolkit === null) return [];
    if ("is_local_toolkit" in toolkit && toolkit.is_local_toolkit === true) return [];
    const mapped = tryMapCatalogToolkit(toolkit);
    return mapped ? [mapped] : [];
  });
  if (cursor && page.next_cursor === cursor) throw new Error("App catalog cursor repeated.");

  return {
    items,
    nextCursor: page.next_cursor ?? null,
    total: page.total_items ?? null,
    categories: cursor ? [] : catalogCategories,
  };
}

export async function getComposioToolkitDetails(slug: string): Promise<ComposioToolkitDetails> {
  const parsedSlug = toolkitSlugSchema.parse(slug);
  const composio = createComposioClient();
  const toolkit = await composio.toolkits.get(parsedSlug, {
    signal: AbortSignal.timeout(10_000),
  });
  const authDetails = toolkit.authConfigDetails ?? [];
  const managedSchemes = new Set(toolkit.composioManagedAuthSchemes ?? []);
  const catalogToolkit = mapCatalogToolkit({
    name: toolkit.name,
    slug: toolkit.slug,
    is_local_toolkit: toolkit.isLocalToolkit,
    auth_schemes: authDetails.map(({ mode }) => mode),
    composio_managed_auth_schemes: toolkit.composioManagedAuthSchemes ?? [],
    no_auth: authDetails.some((detail) => detail.mode === "NO_AUTH") && managedSchemes.size === 0,
    meta: {
      description: toolkit.meta.description,
      logo: toolkit.meta.logo,
      tools_count: toolkit.meta.toolsCount,
      triggers_count: toolkit.meta.triggersCount,
      categories: toolkit.meta.categories?.map(({ slug: categorySlug, name }) => ({
        id: categorySlug,
        name,
      })),
    },
  });

  const authOptions: ComposioAuthOption[] = [];

  for (const scheme of managedSchemes) {
    authOptions.push({
      scheme,
      mode: "managed",
      name: `${scheme} managed by Composio`,
      authHintUrl: null,
      requiredFields: [],
      canConnect: true,
    });
  }

  for (const detail of authDetails) {
    if (detail.mode === "NO_AUTH") continue;
    const requiredFields = (detail.fields.authConfigCreation.required ?? [])
      .filter((field) => field.userVisible !== false)
      .map((field) => ({
        name: field.name,
        displayName: field.displayName,
        description: field.description,
        type: field.type,
        isSecret:
          field.isSecret ??
          /secret|token|password|api[_-]?key/i.test(`${field.name} ${field.displayName}`),
        required: true,
      }));
    const hasHiddenRequiredField = detail.fields.authConfigCreation.required.some(
      (field) => field.userVisible === false && !field.default,
    );
    const authSchemeIsKnown = isAuthScheme(detail.mode);

    if (!authSchemeIsKnown) continue;

    authOptions.push({
      scheme: detail.mode,
      mode: "custom",
      name: detail.name,
      authHintUrl: getSafeHttpsUrl(detail.authHintUrl ?? undefined),
      requiredFields,
      canConnect: !hasHiddenRequiredField,
    });
  }

  return {
    ...catalogToolkit,
    authOptions,
    isConnectable: authOptions.some((option) => option.canConnect),
  };
}

export function isAuthScheme(value: string): value is AuthSchemeType {
  return [
    "OAUTH1",
    "OAUTH2",
    "API_KEY",
    "BASIC",
    "BEARER_TOKEN",
    "BILLCOM_AUTH",
    "GOOGLE_SERVICE_ACCOUNT",
    "NO_AUTH",
    "BASIC_WITH_JWT",
    "CALCOM_AUTH",
    "SERVICE_ACCOUNT",
    "SAML",
    "DCR_OAUTH",
    "CIMD_OAUTH",
    "S2S_OAUTH2",
  ].includes(value);
}
