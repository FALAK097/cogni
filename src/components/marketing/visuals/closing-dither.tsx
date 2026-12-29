"use client";

import { DitherShader } from "@/lib/dither";
import { cn } from "@/lib/utils";

/**
 * A full-coverage dithered banner for the closing call to action: a warm
 * apricot orb over flowing cobalt and teal ribbons, on a soft tonal paper so
 * the whole panel reads as one embedded textured surface.
 */
const FIELD = `
float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);

  vec2 orbCenter = vec2(aspect * 0.82, 0.56 + 0.012 * sin(t * 0.28));
  float orbDist = length((p - orbCenter) * vec2(1.0, 1.08));
  float orb = smoothstep(0.33, 0.08, orbDist);
  float halo = 0.5 + 0.5 * sin(orbDist * 46.0 - t * 0.5);

  float flow = fbm(vec2(p.x * 1.05 - t * 0.035, p.y * 1.8 + t * 0.025));
  float ribbons = 0.5 + 0.5 * sin(p.y * 9.0 + sin(p.x * 2.1 + t * 0.14) * 1.7);
  float ribbonTone = ribbons * flow;
  float horizon = exp(-abs(p.y - 0.14 - 0.05 * sin(p.x * 3.0 + t * 0.12)) * 16.0);

  float copyCalm = smoothstep(0.52, 0.86, uv.x);
  float tone = 0.28
    + 0.24 * flow
    + 0.18 * ribbonTone
    + 0.34 * orb
    + 0.1 * halo * (0.5 + 0.5 * smoothstep(0.2, 0.8, uv.x))
    + 0.16 * horizon;

  return clamp(tone * (0.12 + 0.88 * copyCalm), 0.0, 0.94);
}
`;

const COLOR_FIELD = `
vec4 colorField(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 orbCenter = vec2(aspect * 0.82, 0.56 + 0.012 * sin(t * 0.28));
  float orbDist = length((p - orbCenter) * vec2(1.0, 1.08));
  float orbWarm = smoothstep(0.4, 0.08, orbDist);
  float coolRibbon = 0.14 + 0.62 * smoothstep(0.3, 0.98, uv.x + 0.12 * sin(p.y * 5.0 + t * 0.2));
  float ramp = mix(coolRibbon, 0.5, orbWarm);
  return paletteColor(clamp(ramp, 0.0, 1.0));
}
`;

export function ClosingDither({ className }: { className?: string }) {
  return (
    <DitherShader
      aria-hidden="true"
      className={cn("absolute inset-0 size-full", className)}
      field={FIELD}
      colorField={COLOR_FIELD}
      palette={["--muted", "--primary", "--lime", "--dither-color-green"]}
      matrix="bayer8"
      levels={10}
      cell={3}
      speed={0.42}
      fps={20}
      stillTime={7}
      fallback={
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 78% 52%, color-mix(in oklab, var(--lime) 30%, transparent), transparent 48%), radial-gradient(ellipse at 88% 70%, color-mix(in oklab, var(--primary) 18%, transparent), transparent 58%)",
          }}
        />
      }
    />
  );
}
