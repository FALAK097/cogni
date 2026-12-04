import { z } from "zod";

export const composioCatalogToolkitSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  logoUrl: z.url().nullable(),
  categories: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
    }),
  ),
  authSchemes: z.array(z.string()),
  managedAuthSchemes: z.array(z.string()),
  noAuth: z.boolean(),
  toolsCount: z.number().int().nonnegative(),
  triggersCount: z.number().int().nonnegative(),
  isConnectable: z.boolean(),
});

export const composioCatalogResponseSchema = z.object({
  items: z.array(composioCatalogToolkitSchema),
  total: z.number().int().nonnegative().nullable(),
  nextCursor: z.string().nullable(),
  categories: z.array(z.object({ slug: z.string(), name: z.string() })),
});
export type ComposioCatalogToolkit = z.infer<typeof composioCatalogToolkitSchema>;

export const composioToolkitDetailsSchema = composioCatalogToolkitSchema.extend({
  authOptions: z.array(
    z.object({
      scheme: z.string().min(1),
      mode: z.enum(["managed", "custom"]),
      name: z.string().min(1),
      authHintUrl: z.url().nullable(),
      requiredFields: z.array(
        z.object({
          name: z.string().min(1),
          displayName: z.string().min(1),
          description: z.string(),
          type: z.string(),
          isSecret: z.boolean(),
          required: z.boolean(),
        }),
      ),
      canConnect: z.boolean(),
    }),
  ),
  hasSavedCustomAuthConfig: z.boolean(),
  savedAuthScheme: z.string().nullable(),
});
export type ComposioToolkitDetailsData = z.infer<typeof composioToolkitDetailsSchema>;

export const workspaceIntegrationSchema = z.object({
  id: z.string().uuid(),
  integrationSlug: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  provider: z.string().min(1),
  status: z.string().min(1),
  connectedAt: z.string().min(1),
  metadata: z.record(z.string(), z.unknown()),
});

export const integrationDetailResponseSchema = z.object({
  integration: z.object({
    id: z.string().uuid(),
    slug: z.string().min(1),
    name: z.string().min(1),
    logoUrl: z.url().nullable(),
    provider: z.string().min(1),
    status: z.string().min(1),
    providerStatus: z.string().nullable(),
    toolkit: z.string().min(1),
    connectedAt: z.string().min(1),
    lastHealthCheckAt: z.string().nullable(),
    lastError: z.string().nullable(),
    inboundWebhookUrl: z.url().nullable(),
    capabilities: z.array(
      z.object({
        actionType: z.string().min(1),
        label: z.string().min(1),
        riskLevel: z.string().min(1),
        requiresApproval: z.boolean(),
      }),
    ),
  }),
  actions: z.array(
    z.object({
      id: z.string().uuid(),
      actionType: z.string().min(1),
      status: z.string().min(1),
      errorMessage: z.string().nullable(),
      createdAt: z.string().min(1),
      updatedAt: z.string().min(1),
    }),
  ),
});
