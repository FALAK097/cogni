"use client";

import { useTheme } from "@/components/theme-provider";
import { AsciiShader } from "@/lib/ascii/shader";
import { cn } from "@/lib/utils";

/**
 * An ASCII edge horizon: a halftone skyline under a slow cloud drift, drawn
 * with real glyphs in Cogni cobalt with an apricot horizon glow.
 */
const FIELD = `
float hash1(float n) {
  return fract(sin(n * 127.1) * 43758.5453);
}

float tower(vec2 p, float spacing, float baseY, float maxH, float seed) {
  float bx = floor(p.x / spacing + seed);
  float lx = fract(p.x / spacing + seed);
  float gap = smoothstep(0.07, 0.12, lx) * (1.0 - smoothstep(0.88, 0.93, lx));
  float h = baseY + maxH * (0.22 + 0.78 * hash1(bx * 1.37 + seed * 19.0));
  float body = (1.0 - smoothstep(h - 0.012, h + 0.012, p.y))
    * smoothstep(baseY - 0.03, baseY + 0.015, p.y);
  return gap * body;
}

float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  float squeeze = sqrt(clamp(1.7 / aspect, 1.0, 2.8));
  float w = aspect * squeeze;
  vec2 p = vec2((uv.x - 0.5) * w, uv.y);

  vec2 sunPos = vec2(0.34 * w, 0.78);
  float sunD = length(vec2((p.x - sunPos.x) / squeeze, p.y - sunPos.y));
  float sun = 1.0 - smoothstep(0.075, 0.105, sunD);

  float cloud = fbm(vec2(p.x * 0.9 + t * 0.025, p.y * 2.6 - t * 0.018));
  cloud = smoothstep(0.46, 0.78, cloud) * smoothstep(0.52, 0.93, p.y);
  float cloudTone = 0.34 * cloud;

  float farTower = tower(p, 0.11, 0.19, 0.42, 3.1);
  float nearTower = tower(p, 0.145, 0.15, 0.31, 7.7);
  float horizon = exp(-abs(p.y - 0.19) * 90.0) * 0.36;

  float tone = max(max(sun * 0.42, cloudTone), max(farTower * 0.62, nearTower * 0.95));
  tone = max(tone, horizon);
  tone *= smoothstep(0.0, 0.04, p.y) * (1.0 - smoothstep(0.93, 1.0, p.y));
  return clamp(tone, 0.0, 1.0);
}
`;

const COLOR_FIELD = `
vec4 colorField(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  float squeeze = sqrt(clamp(1.7 / aspect, 1.0, 2.8));
  float w = aspect * squeeze;
  vec2 p = vec2((uv.x - 0.5) * w, uv.y);
  vec2 sunPos = vec2(0.34 * w, 0.78);
  float sunD = length(vec2((p.x - sunPos.x) / squeeze, p.y - sunPos.y));
  float sunWarm = 1.0 - smoothstep(0.06, 0.12, sunD);
  float horizonWarm = (1.0 - smoothstep(0.08, 0.52, uv.y)) * 0.55;
  float warm = clamp(max(sunWarm, horizonWarm), 0.0, 1.0);
  return vec4(mix(inkColor, warmColor, warm), 1.0);
}
`;

export function EdgeSkyAscii({ className }: { className?: string }) {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const inkColor: [number, number, number] = dark ? [0.557, 0.635, 1] : [0.184, 0.294, 1];
  const warmColor: [number, number, number] = dark ? [1, 0.604, 0.388] : [1, 0.541, 0.298];
  return (
    <AsciiShader
      aria-hidden="true"
      className={cn("h-full w-full", className)}
      field={FIELD}
      colorField={COLOR_FIELD}
      charset="dots"
      square
      cell={7}
      colorMode="truecolor"
      uniforms={{ inkColor, warmColor }}
      background="transparent"
      dither="bayer4"
      speed={0.35}
      fps={20}
      stillTime={4}
    />
  );
}
