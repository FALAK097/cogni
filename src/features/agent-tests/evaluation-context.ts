import { createHash } from "node:crypto";

import type { WidgetModelProvider, WidgetPublishedConfig } from "@/features/widget/domain";

export const AGENT_TEST_PUBLISH_CANDIDATE_CONTEXT_BASIS = "widget-publish-candidate-v1" as const;

export function resolveAgentTestPublishCandidateIdentity(
  input: { widgetId: string; config: WidgetPublishedConfig },
  overrides: { provider?: WidgetModelProvider; modelName?: string } = {},
) {
  const modelProvider = overrides.provider ?? input.config.modelProvider;
  const modelName = overrides.modelName ?? input.config.modelName;
  const configFingerprint = createHash("sha256")
    .update(
      JSON.stringify({
        basis: AGENT_TEST_PUBLISH_CANDIDATE_CONTEXT_BASIS,
        widgetId: input.widgetId,
        config: input.config,
        effectiveModelProvider: modelProvider,
        effectiveModelName: modelName,
      }),
    )
    .digest("hex");
  return { modelProvider, modelName, configFingerprint };
}
