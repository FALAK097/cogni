"use client";

import { DitherShader } from "@/lib/dither";
import { cn } from "@/lib/utils";

/**
 * A quiet dithered terrain strip that anchors the bottom of the footer: soft
 * topographic bands in cobalt and apricot that fade into the page on top.
 */
const FIELD = `
float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);

  float drift = fbm(vec2(p.x * 1.2 + t * 0.03, p.y * 2.6 - t * 0.02));
  float ridge = 0.5 + 0.5 * sin(p.x * 7.0 + sin(p.y * 6.0 + t * 0.12) * 1.5);
  float contour = smoothstep(0.52, 0.9, drift * 0.72 + ridge * 0.38);
  float horizon = exp(-abs(uv.y - 0.42 - 0.1 * sin(p.x * 2.6 + t * 0.1)) * 7.0);

  float ends = smoothstep(0.0, 0.16, uv.x) * smoothstep(0.0, 0.16, 1.0 - uv.x);
  float softTop = smoothstep(0.08, 0.55, 1.0 - uv.y);
  float tone = 0.08 + 0.5 * contour + 0.34 * horizon;
  return clamp(tone * ends * softTop * 0.84, 0.0, 0.82);
}
`;

const COLOR_FIELD = `
vec4 colorField(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float warm = smoothstep(0.36, 0.92, uv.x + 0.1 * sin(p.x * 1.4 + t * 0.18));
  return paletteColor(mix(0.08, 0.62, warm));
}
`;

export function FooterVisual({ className }: { className?: string }) {
  return (
    <DitherShader
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 size-full", className)}
      field={FIELD}
      colorField={COLOR_FIELD}
      palette={["--background", "--primary", "--lime"]}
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
            background:
              "radial-gradient(ellipse at 72% 42%, color-mix(in oklab, var(--primary) 10%, transparent), transparent 62%)",
          }}
        />
      }
    />
  );
}
