/**
 * A small single-stroke font for copper text: A to Z and 0 to 9.
 *
 * Each glyph is a few polylines on a unit box, x from 0 to 1 across and y from
 * 0 at the top to 1 at the bottom (y down, as on the board). A stroke runs
 * along the centre of the copper, so the etched letter is the polyline swept
 * by the pen width. `GLYPH` gives the box's width and the step to the next
 * glyph as fractions of the height. With the code text's 2.5 mm height and
 * 0.6 mm pen that is a 1.4 mm wide centreline, a 2.0 mm wide letter, and a
 * 0.5 mm clear gap before the next one, so neighbouring letters never merge
 * when the copper is etched.
 *
 * Nothing is imported at run time, so the board check can take its metrics
 * from here without an import cycle.
 */

import type { Pt } from './pcb'

/** Glyph width and advance, each as a fraction of the glyph height. */
export const GLYPH = { width: 0.56, advance: 1.0 } as const

type Stroke = ReadonlyArray<readonly [number, number]>

const O_SHAPE: Stroke = [[0.15, 0], [0.85, 0], [1, 0.15], [1, 0.85], [0.85, 1], [0.15, 1], [0, 0.85], [0, 0.15], [0.15, 0]]
const C_SHAPE: Stroke = [[1, 0.15], [0.85, 0], [0.15, 0], [0, 0.15], [0, 0.85], [0.15, 1], [0.85, 1], [1, 0.85]]
const P_BOWL: Stroke = [[0, 1], [0, 0], [0.75, 0], [1, 0.15], [1, 0.4], [0.75, 0.55], [0, 0.55]]

const GLYPHS: Record<string, readonly Stroke[]> = {
  A: [[[0, 1], [0, 0.25], [0.5, 0], [1, 0.25], [1, 1]], [[0, 0.6], [1, 0.6]]],
  B: [
    [[0, 0], [0, 1], [0.8, 1], [1, 0.85], [1, 0.65], [0.8, 0.5], [0, 0.5]],
    [[0, 0], [0.7, 0], [0.9, 0.12], [0.9, 0.38], [0.7, 0.5]],
  ],
  C: [C_SHAPE],
  D: [[[0, 0], [0, 1], [0.6, 1], [1, 0.75], [1, 0.25], [0.6, 0], [0, 0]]],
  E: [[[1, 0], [0, 0], [0, 1], [1, 1]], [[0, 0.5], [0.75, 0.5]]],
  F: [[[1, 0], [0, 0], [0, 1]], [[0, 0.5], [0.75, 0.5]]],
  G: [[...C_SHAPE, [1, 0.55], [0.5, 0.55]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  I: [[[0.5, 0], [0.5, 1]], [[0.1, 0], [0.9, 0]], [[0.1, 1], [0.9, 1]]],
  J: [[[1, 0], [1, 0.85], [0.85, 1], [0.15, 1], [0, 0.85], [0, 0.7]]],
  K: [[[0, 0], [0, 1]], [[1, 0], [0, 0.6]], [[0.3, 0.42], [1, 1]]],
  L: [[[0, 0], [0, 1], [1, 1]]],
  M: [[[0, 1], [0, 0], [0.5, 0.5], [1, 0], [1, 1]]],
  N: [[[0, 1], [0, 0], [1, 1], [1, 0]]],
  O: [O_SHAPE],
  P: [P_BOWL],
  Q: [O_SHAPE, [[0.55, 0.7], [1, 1]]],
  R: [P_BOWL, [[0.45, 0.55], [1, 1]]],
  S: [[[1, 0.15], [0.85, 0], [0.15, 0], [0, 0.15], [0, 0.35], [0.15, 0.5], [0.85, 0.5], [1, 0.65], [1, 0.85], [0.85, 1], [0.15, 1], [0, 0.85]]],
  T: [[[0, 0], [1, 0]], [[0.5, 0], [0.5, 1]]],
  U: [[[0, 0], [0, 0.85], [0.15, 1], [0.85, 1], [1, 0.85], [1, 0]]],
  V: [[[0, 0], [0.5, 1], [1, 0]]],
  W: [[[0, 0], [0.2, 1], [0.5, 0.45], [0.8, 1], [1, 0]]],
  X: [[[0, 0], [1, 1]], [[1, 0], [0, 1]]],
  Y: [[[0, 0], [0.5, 0.5], [1, 0]], [[0.5, 0.5], [0.5, 1]]],
  Z: [[[0, 0], [1, 0], [0, 1], [1, 1]]],
  // The zero is pointed top and bottom so it never reads as the letter O.
  '0': [[[0.5, 0], [1, 0.25], [1, 0.75], [0.5, 1], [0, 0.75], [0, 0.25], [0.5, 0]]],
  '1': [[[0.15, 0.2], [0.5, 0], [0.5, 1]], [[0.15, 1], [0.85, 1]]],
  '2': [[[0, 0.15], [0.15, 0], [0.85, 0], [1, 0.15], [1, 0.4], [0, 1], [1, 1]]],
  '3': [[[0, 0], [1, 0], [0.45, 0.45], [0.85, 0.45], [1, 0.6], [1, 0.85], [0.85, 1], [0.15, 1], [0, 0.85]]],
  '4': [[[0.75, 1], [0.75, 0], [0, 0.7], [1, 0.7]]],
  '5': [[[1, 0], [0, 0], [0, 0.45], [0.85, 0.45], [1, 0.6], [1, 0.85], [0.85, 1], [0.15, 1], [0, 0.85]]],
  '6': [[[0.9, 0], [0.3, 0], [0, 0.3], [0, 0.85], [0.15, 1], [0.85, 1], [1, 0.85], [1, 0.6], [0.85, 0.45], [0, 0.45]]],
  '7': [[[0, 0], [1, 0], [0.35, 1]]],
  '8': [
    [[0.15, 0.5], [0, 0.35], [0, 0.15], [0.15, 0], [0.85, 0], [1, 0.15], [1, 0.35], [0.85, 0.5], [0.15, 0.5],
      [0, 0.65], [0, 0.85], [0.15, 1], [0.85, 1], [1, 0.85], [1, 0.65], [0.85, 0.5]],
  ],
  '9': [[[1, 0.55], [0.15, 0.55], [0, 0.4], [0, 0.15], [0.15, 0], [0.85, 0], [1, 0.15], [1, 0.7], [0.7, 1], [0.1, 1]]],
}

/** The characters the font can draw. */
export const FONT_CHARS: readonly string[] = Object.keys(GLYPHS)

/**
 * The centreline strokes of `text`, `height` tall, reading left to right with
 * y down. `at` is the top left corner of the first glyph's box. A character the
 * font has no glyph for is skipped and takes no space.
 */
export function textStrokes(text: string, at: Pt, height: number): Pt[][] {
  const w = height * GLYPH.width
  const step = height * GLYPH.advance
  const out: Pt[][] = []
  let x0 = at.x
  for (const ch of text) {
    const glyph = GLYPHS[ch]
    if (!glyph) continue
    for (const stroke of glyph) {
      out.push(stroke.map(([gx, gy]) => ({ x: x0 + gx * w, y: at.y + gy * height })))
    }
    x0 += step
  }
  return out
}
