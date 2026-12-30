/**
 * Types shared by the ASCII renderers: a captured frame and the handle a
 * renderer exposes.
 */

import type { CellMetrics } from "@/lib/ascii/measure";

/** One frame of ASCII: a grid of glyphs and, optionally, a colour each. */
export interface AsciiFrame {
  readonly columns: number;
  readonly rows: number;
  /** Row-major, one glyph per cell. A space is an empty cell. */
  readonly glyphs: readonly string[];
  /**
   * RGBA bytes per cell, row-major, or `null` when every glyph takes the
   * renderer's ink colour. Alpha 0 on a non-space glyph also means ink.
   */
  readonly colors: Uint8ClampedArray | null;
}

/**
 * What a renderer's `handle` ref exposes, so the Studio and export tools
 * can save any ASCII component as .txt, .ans, .svg, .png or video. Every
 * renderer (AsciiShader, AsciiGrid, AsciiImage, ...) fills one.
 */
export interface AsciiHandle {
  /**
   * The latest frame as glyphs and colours, or `null` before the first
   * draw. Post effects that move or shade pixels (glitch row shifts,
   * curvature, scanlines, bloom, flicker, vignette, RGB split) are visual
   * only and never reach the frame; glitch glyph flips do, as they change
   * the glyph grid itself. `canvas` has the effects, for PNG and video.
   */
  capture(): AsciiFrame | null;
  /** The canvas being drawn to, for PNG and video capture. */
  readonly canvas: HTMLCanvasElement | null;
  /** Ink and paper as CSS colours right now. `paper` is null when transparent. */
  colors(): { ink: string; paper: string | null };
  /** Cell metrics in use, or `null` before the first layout. */
  metrics(): CellMetrics | null;
}
