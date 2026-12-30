/**
 * Glyph sets for the ASCII engine. Pure data and helpers, server-safe.
 *
 * A ramp runs from empty (index 0, tone 0) to dense (the last index,
 * tone 1). Braille and quadrant sets are not ramps: they pack a grid of
 * sub-samples into every cell (2x4 dots, 2x2 quadrants), one bit per
 * sample, so they carry more spatial detail than any ramp. The edge set
 * draws `- / | \` along strong Sobel gradients and a ramp everywhere else.
 */

export type CharsetKind = "ramp" | "braille" | "quadrants" | "edge";

export interface Charset {
  /** The id components and the Studio take, such as `"braille"`. */
  readonly id: string;
  /** A short display name. */
  readonly label: string;
  readonly kind: CharsetKind;
  /**
   * Ramps: glyphs from empty to dense. Braille: 256 glyphs indexed by dot
   * mask. Quadrants: 16 glyphs indexed by quadrant mask. Edge: the interior
   * ramp; the directional glyphs are `EDGE_GLYPHS`.
   */
  readonly glyphs: readonly string[];
  /** Sub-samples per cell as [columns, rows]: [1, 1] for ramps. */
  readonly grid: readonly [number, number];
}

const split = (ramp: string): readonly string[] => [...ramp];

/** Code point of the empty braille pattern; a mask is added to it. */
export const BRAILLE_BASE = 0x28_00;

/**
 * The bit each braille dot sets, indexed `[row][column]` with row 0 at the
 * top. Dots 1-3 run down the left column, 4-6 down the right, and 7-8 sit
 * on the bottom row, as Unicode numbers them.
 */
export const BRAILLE_DOT_BITS = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
] as const;

/** The braille glyph for a dot mask, 0 to 255. */
export const brailleChar = (mask: number): string =>
  String.fromCodePoint(BRAILLE_BASE + (mask & 255));

/**
 * Quadrant glyphs indexed by mask: top-left 1, top-right 2, bottom-left 4,
 * bottom-right 8. Index 0 is a space and 15 a full block.
 */
export const QUADRANT_GLYPHS = split(" ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█");

/**
 * Directional glyphs for the edge set, indexed by the edge's direction in
 * 45 degree steps: 0 horizontal, 1 rising, 2 vertical, 3 falling.
 */
export const EDGE_GLYPHS = split("-/|\\");

/** Shade glyphs, empty to full. */
export const SHADES = split(" ░▒▓█");

const BRAILLE_GLYPHS = Array.from({ length: 256 }, (_, mask) =>
  brailleChar(mask)
);

/**
 * Every charset the engine draws, keyed by id. Ramps are hand-ordered by
 * ink coverage in a typical monospace font, so they read correctly even
 * where coverage can't be measured (on the server, in a `<pre>`). The
 * renderers measure the real font and space the tones to match.
 */
export const CHARSETS = {
  blocks: {
    glyphs: SHADES,
    grid: [1, 1],
    id: "blocks",
    kind: "ramp",
    label: "ANSI blocks",
  },
  braille: {
    glyphs: BRAILLE_GLYPHS,
    grid: [2, 4],
    id: "braille",
    kind: "braille",
    label: "Braille 2×4",
  },
  cp437: {
    glyphs: split(" ·∙•∟↔○◘♪♫☼↕‼§¶♂♀♠♣♥♦▬►◄▲▼☺☻◙░▒▓█"),
    grid: [1, 1],
    id: "cp437",
    kind: "ramp",
    label: "CP437",
  },
  dense: {
    glyphs: split(
      " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$"
    ),
    grid: [1, 1],
    id: "dense",
    kind: "ramp",
    label: "Dense 70",
  },
  dots: {
    // Five dot sizes, so mid-tones step evenly from a speck to a full dot.
    glyphs: split(" ·∙•⦁●"),
    grid: [1, 1],
    id: "dots",
    kind: "ramp",
    label: "Halftone",
  },
  edge: {
    glyphs: split(" .:-=+*#%@"),
    grid: [1, 1],
    id: "edge",
    kind: "edge",
    label: "Sobel edges",
  },
  katakana: {
    glyphs: split(" ·:=+ｰｼﾂｿﾝﾐﾊﾑﾒﾓﾔﾕﾗﾘﾜｦｱｳｴｵｶｷｹｺｻｽｾﾀﾃﾅﾆﾇﾈﾋﾎﾏ01234789Z"),
    grid: [1, 1],
    id: "katakana",
    kind: "ramp",
    label: "Katakana",
  },
  petscii: {
    glyphs: split(" ▁╱╲─│╭╮╰╯▂┼○◇▃♠♣♥♦●◆▄▌▅▆▊▇█"),
    grid: [1, 1],
    id: "petscii",
    kind: "ramp",
    label: "PETSCII",
  },
  quadrants: {
    glyphs: QUADRANT_GLYPHS,
    grid: [2, 2],
    id: "quadrants",
    kind: "quadrants",
    label: "Quadrants 2×2",
  },
  standard: {
    glyphs: split(" .:-=+*#%@"),
    grid: [1, 1],
    id: "standard",
    kind: "ramp",
    label: "Classic",
  },
} as const satisfies Record<string, Charset>;

export type CharsetName = keyof typeof CHARSETS;

const isCharsetName = (value: string): value is CharsetName =>
  Object.hasOwn(CHARSETS, value);

/**
 * The charset to draw with. `chars`, a custom ramp from empty to dense such
 * as `" .oO@"`, wins over `charset`. A ramp needs at least two glyphs; an
 * unknown id or a too-short ramp falls back to `standard`.
 */
export const resolveCharset = (
  charset: CharsetName | Charset = "standard",
  chars?: string
): Charset => {
  if (chars !== undefined) {
    const glyphs = split(chars);
    if (glyphs.length >= 2) {
      return {
        glyphs,
        grid: [1, 1],
        id: "custom",
        kind: "ramp",
        label: "Custom",
      };
    }
  }
  if (typeof charset !== "string") {
    return charset;
  }
  return isCharsetName(charset) ? CHARSETS[charset] : CHARSETS.standard;
};
