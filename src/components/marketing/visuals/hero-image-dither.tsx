"use client";

import { DitherShader } from "@/lib/dither";
import { cn } from "@/lib/utils";

/**
 * Halftone frame backdrop for hero product previews. The screenshot card sits
 * on top and hides the centre, leaving a cobalt and apricot dither halo around
 * the preview without covering the product UI.
 */
const FIELD = `
float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float drift = fbm(vec2(p.x * 1.4 + t * 0.04, p.y * 1.8 - t * 0.025));
  float ripple = 0.5 + 0.5 * sin(p.x * 14.0 + sin(p.y * 5.0 + t * 0.2) * 1.2);
  float edge = smoothstep(0.0, 0.04, uv.x) * smoothstep(0.0, 0.04, 1.0 - uv.x)
    * smoothstep(0.0, 0.06, uv.y) * smoothstep(0.0, 0.06, 1.0 - uv.y);
  return clamp((0.3 + 0.48 * drift + 0.22 * ripple) * edge, 0.0, 0.94);
}
`;

const COLOR_FIELD = `
vec4 colorField(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float warm = smoothstep(0.3, 0.92, uv.x + 0.16 * sin(p.y * 4.0 + t * 0.22));
  return paletteColor(mix(0.08, 0.52, warm));
}
`;

export function HeroImageDither({ className }: { className?: string }) {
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
      speed={0.36}
      fps={16}
      stillTime={3}
      fallback={
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 78% 50%, color-mix(in oklab, var(--lime) 32%, transparent), transparent 55%), radial-gradient(ellipse at 20% 50%, color-mix(in oklab, var(--primary) 22%, transparent), transparent 60%)",
          }}
        />
      }
    />
  );
}
