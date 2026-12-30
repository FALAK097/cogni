"use client";

import { DitherShader } from "@/lib/dither";
import { cn } from "@/lib/utils";

/**
 * A dithered accent banner for the closing call to action: keeps the copy zone
 * completely solid `--muted` (left half on desktop, top on mobile) so the
 * mascot, headline, and description stay high-contrast and crisp. The ink
 * stays crisp cobalt with an apricot orb instead of blending through muddy
 * midtones.
 */
const FIELD = `
float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);

  vec2 orbCenter = vec2(aspect * 0.84, 0.52 + 0.012 * sin(t * 0.28));
  float orbDist = length((p - orbCenter) * vec2(1.0, 1.08));
  float orb = smoothstep(0.34, 0.08, orbDist);
  float halo = 0.5 + 0.5 * sin(orbDist * 44.0 - t * 0.45);

  float flow = fbm(vec2(p.x * 1.05 - t * 0.03, p.y * 1.7 + t * 0.02));
  float ribbons = 0.5 + 0.5 * sin(p.y * 8.5 + sin(p.x * 2.0 + t * 0.14) * 1.5);
  float ribbonTone = ribbons * flow;
  float horizon = exp(-abs(p.y - 0.16 - 0.04 * sin(p.x * 2.8 + t * 0.12)) * 16.0);

  float tone = 0.24
    + 0.22 * flow
    + 0.16 * ribbonTone
    + 0.36 * orb
    + 0.08 * halo
    + 0.14 * horizon;

  float desktopMask = smoothstep(0.56, 0.80, uv.x);
  float mobileMask = smoothstep(0.42, 0.08, uv.y);
  float wide = smoothstep(1.35, 2.0, aspect);
  float mask = mix(mobileMask, desktopMask, wide);

  return clamp(tone * mask, 0.0, 0.92);
}
`;

const COLOR_FIELD = `
vec4 colorField(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 orbCenter = vec2(aspect * 0.84, 0.52 + 0.012 * sin(t * 0.28));
  float orbDist = length((p - orbCenter) * vec2(1.0, 1.08));
  float warm = smoothstep(0.36, 0.18, orbDist);
  float warmRibbon = smoothstep(0.62, 0.78, uv.x + 0.05 * sin(p.y * 5.0 + t * 0.2)) * 0.45;
  float pick = step(0.5, max(warm, warmRibbon));
  return pick > 0.5 ? paletteColor(1.0) : paletteColor(0.0);
}
`;

export function ClosingDither({ className }: { className?: string }) {
  return (
    <DitherShader
      aria-hidden="true"
      className={cn("absolute inset-0 size-full", className)}
      field={FIELD}
      colorField={COLOR_FIELD}
      palette={["--muted", "--primary", "--lime"]}
      matrix="bayer8"
      levels={10}
      cell={3}
      speed={0.42}
      fps={20}
      stillTime={7}
      fallback={<div className="absolute inset-0 bg-muted" />}
    />
  );
}
