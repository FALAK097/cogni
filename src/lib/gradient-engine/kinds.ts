import type { GradientKindDefinition } from "./kind";
import { linearFlow } from "./shaders/linear-flow";
import type { GradientKind, GradientParams } from "./types";

const registry = new Map<string, GradientKindDefinition>([[linearFlow.name, linearFlow]]);

/** The kind's definition, falling back to linear-flow. */
export function getKind(kind: GradientKind): GradientKindDefinition {
  return registry.get(kind) ?? linearFlow;
}

/** Full params tuned for a kind. */
export function kindDefaults(kind: GradientKind): GradientParams {
  const definition = getKind(kind);
  return { ...definition.defaults, kind: definition.name };
}
