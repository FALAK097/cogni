"use client";

import { DitherShader } from "@/lib/dither";
import { cn } from "@/lib/utils";

/**
 * A crisp full-width dithered trim that anchors the bottom edge of the footer.
 * Cobalt resolves into apricot in two clean ink tones instead of blending
 * through muddy midtones, flush to the page edge so it reads as part of the
 * footer structure rather than a floating decoration.
 */
const FIELD = `
float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float flow = fbm(vec2(p.x * 1.1 + t * 0.03, p.y * 3.0 - t * 0.02));
  float wave = 0.5 + 0.5 * sin(uv.x * 8.0 + sin(uv.y * 5.0 + t * 0.15) * 1.2);
  return clamp(0.34 + 0.3 * flow + 0.26 * wave, 0.0, 0.9);
}
`;

const COLOR_FIELD = `
vec4 colorField(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float warm = uv.x + 0.08 * sin(p.y * 4.0 + t * 0.18) + 0.04 * sin(p.x * 2.0 - t * 0.12);
  return warm > 0.58 ? paletteColor(1.0) : paletteColor(0.0);
}
`;

export function FooterVisual({ className }: { className?: string }) {
  return (
    <DitherShader
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 size-full", className)}
      field={FIELD}
      colorField={COLOR_FIELD}
      palette={["--muted", "--primary", "--lime"]}
      matrix="bayer8"
      levels={8}
      cell={3}
      speed={0.3}
      fps={18}
      stillTime={4}
      fallback={
        <div
          className="absolute inset-0"
          style={{
            background: "color-mix(in oklab, var(--muted) 60%, var(--primary) 16%)",
          }}
        />
      }
    />
  );
}
