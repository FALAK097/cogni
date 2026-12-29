import { createOpenAI } from "@ai-sdk/openai";

import type { WidgetModelProvider } from "@/features/widget/domain";
import { env } from "@/lib/env/server";

export const DEFAULT_OPENAI_MODEL = "gpt-6-luna" as const;
export const DEFAULT_OPENROUTER_MODEL = "openrouter/free" as const;

function getOpenAIProvider() {
  if (!env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  return createOpenAI({ apiKey: env.OPENAI_API_KEY });
}

function getOpenRouterProvider() {
  if (!env.OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY is not configured.");
  }

  return createOpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: env.OPENROUTER_API_KEY,
    headers: {
      "HTTP-Referer": env.BETTER_AUTH_URL || "https://cogni.morrowoodstudio.dev",
      "X-Title": "Cogni",
    },
  });
}

export function resolveWidgetModelIdentity(
  provider: WidgetModelProvider = "OPENAI",
  modelName?: string,
): { modelProvider: WidgetModelProvider; modelName: string } {
  if (provider === "OPENROUTER") {
    return {
      modelProvider: "OPENROUTER",
      modelName: modelName?.trim() || env.OPENROUTER_FREE_MODEL || DEFAULT_OPENROUTER_MODEL,
    };
  }

  return {
    modelProvider: "OPENAI",
    modelName: modelName?.trim() || DEFAULT_OPENAI_MODEL,
  };
}

export function getWidgetModel(provider: WidgetModelProvider = "OPENAI", modelName?: string) {
  const identity = resolveWidgetModelIdentity(provider, modelName);

  return identity.modelProvider === "OPENROUTER"
    ? getOpenRouterProvider().chat(identity.modelName)
    : getOpenAIProvider()(identity.modelName);
}

/**
 * Returns the primary model plus an optional OpenRouter free fallback when configured.
 * Prefer calling primary first; on 429/5xx or outage, fall back automatically.
 */
export function getPrimaryAndFallbackModels(
  provider: WidgetModelProvider = "OPENAI",
  modelName?: string,
) {
  const primaryIdentity = resolveWidgetModelIdentity(provider, modelName);
  const canUseOpenAI = Boolean(env.OPENAI_API_KEY);
  const canUseOpenRouter = Boolean(env.OPENROUTER_API_KEY);

  if (primaryIdentity.modelProvider === "OPENROUTER" && canUseOpenRouter) {
    return {
      primary: {
        ...primaryIdentity,
        model: getWidgetModel("OPENROUTER", primaryIdentity.modelName),
      },
      fallback: canUseOpenAI
        ? {
            modelProvider: "OPENAI" as const,
            modelName: DEFAULT_OPENAI_MODEL,
            model: getWidgetModel("OPENAI", DEFAULT_OPENAI_MODEL),
          }
        : null,
    };
  }

  if (canUseOpenAI) {
    return {
      primary: {
        ...primaryIdentity,
        modelProvider: "OPENAI" as const,
        model: getWidgetModel("OPENAI", primaryIdentity.modelName),
      },
      fallback: canUseOpenRouter
        ? {
            modelProvider: "OPENROUTER" as const,
            modelName: env.OPENROUTER_FREE_MODEL || DEFAULT_OPENROUTER_MODEL,
            model: getWidgetModel(
              "OPENROUTER",
              env.OPENROUTER_FREE_MODEL || DEFAULT_OPENROUTER_MODEL,
            ),
          }
        : null,
    };
  }

  if (canUseOpenRouter) {
    const fallbackModel = env.OPENROUTER_FREE_MODEL || DEFAULT_OPENROUTER_MODEL;
    return {
      primary: {
        modelProvider: "OPENROUTER" as const,
        modelName: fallbackModel,
        model: getWidgetModel("OPENROUTER", fallbackModel),
      },
      fallback: null,
    };
  }

  throw new Error("No AI provider key configured. Set OPENAI_API_KEY or OPENROUTER_API_KEY.");
}

/**
 * Places static instructions, OpenUI catalog grammar, and stable workspace profile
 * at the very start of the system prompt to maximize OpenAI prompt cache hits ($0.01/M).
 */
export function buildCacheFriendlySystemPrompt({
  staticRules,
  workspaceProfile,
  openUiGrammar,
  dynamicContext,
}: {
  staticRules: string;
  workspaceProfile: string;
  openUiGrammar?: string;
  dynamicContext?: string;
}): string {
  return [staticRules, openUiGrammar, workspaceProfile, dynamicContext]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join("\n\n");
}
