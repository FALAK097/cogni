"use client";

import { LinearFlow } from "@/components/linear-flow";
import { MeshGradient } from "@/components/mesh-gradient";
import { cn } from "@/lib/utils";

const MESH_COLORS: [string, string, ...string[]] = [
  "var(--ambient-mesh-1)",
  "var(--ambient-mesh-2)",
  "var(--background)",
];
const FLOW_COLORS: [string, string, ...string[]] = [
  "var(--background)",
  "var(--ambient-flow-2)",
  "var(--ambient-flow-3)",
  "var(--background)",
];

/** Slow brand-coloured mesh wash for closing calls to action. */
export function AmbientMesh({ className }: { className?: string }) {
  return (
    <MeshGradient
      aria-hidden="true"
      className={cn("pointer-events-none", className)}
      background="var(--background)"
      colors={MESH_COLORS}
      speed={0.18}
      loopSeconds={24}
      scale={1.35}
      warp={0.16}
      grain={0}
      blur={0.86}
      interaction={{ pointer: 0.06, scroll: 0.1 }}
      maxDpr={1.25}
    />
  );
}

/** Quiet flowing light for the sign-in product aside. */
export function AmbientFlow({ className }: { className?: string }) {
  return (
    <LinearFlow
      aria-hidden="true"
      className={cn("pointer-events-none", className)}
      background="var(--background)"
      colors={FLOW_COLORS}
      speed={0.16}
      loopSeconds={22}
      scale={1.1}
      warp={0.12}
      grain={0}
      blur={0.84}
      interaction={{ pointer: 0.04, scroll: 0.08 }}
      maxDpr={1.25}
    />
  );
}
