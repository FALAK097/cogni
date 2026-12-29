"use client";

import { DitherShader } from "@/lib/dither";
import { cn } from "@/lib/utils";

/**
 * A quiet dithered signal field: overlapping ripples of visitor questions
 * converging into one calm support desk. Flows edge to edge across the hero,
 * rendered from Cogni's own theme tokens with cobalt ink and an apricot
 * highlight.
 */
const FIELD = `
float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 c1 = vec2(0.32 * aspect, 0.42);
  vec2 c2 = vec2(0.74 * aspect, 0.64);
  float d1 = length(p - c1);
  float d2 = length(p - c2);
  float rings = 0.5 + 0.5 * sin(d1 * 26.0 - t * 0.55);
  rings *= 0.5 + 0.5 * sin(d2 * 22.0 + t * 0.38 + 1.6);
  float drift = fbm(vec2(p.x * 1.7 + t * 0.05, p.y * 1.7 - t * 0.03));
  float calm = 0.08 + 0.92 * smoothstep(0.5, 0.95, uv.x);
  float tone = 0.18 + 0.42 * rings + 0.16 * drift;
  return clamp(tone * calm, 0.0, 0.86);
}
`;

const COLOR_FIELD = `
vec4 colorField(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float warm = smoothstep(0.38, 1.0, uv.x + 0.16 * sin(p.y * 3.0 + t * 0.25));
  return paletteColor(warm);
}
`;

export function SignalDither({ className }: { className?: string }) {
  return (
    <DitherShader
      aria-hidden="true"
      className={cn("absolute inset-0 size-full", className)}
      field={FIELD}
      colorField={COLOR_FIELD}
      palette={["--background", "--primary", "--lime"]}
      matrix="bayer8"
      levels={12}
      cell={3}
      speed={0.55}
      fps={20}
      stillTime={6}
      fallback={
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 72% 42%, color-mix(in oklab, var(--primary) 14%, transparent), transparent 68%)",
          }}
        />
      }
    />
  );
}
