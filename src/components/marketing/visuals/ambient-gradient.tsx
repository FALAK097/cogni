"use client";

import { LinearFlow } from "@/components/linear-flow";
import { cn } from "@/lib/utils";

const FLOW_COLORS: [string, string, ...string[]] = [
  "var(--background)",
  "var(--ambient-flow-2)",
  "var(--ambient-flow-3)",
  "var(--background)",
];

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
