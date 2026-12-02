/**
 * Text measurement for the print file and the schematic: Helvetica's widths,
 * line breaking that keeps a number with its unit, and the ASCII the PDF's
 * standard font can set. Shared by `pcbPdf.ts` and `schematic.ts`, so the
 * schematic the student sees on screen is laid out with the same metrics as
 * the one that is printed.
 */

/** Points per millimetre. The print file's whole scale rests on this one number. */
export const PT = 72 / 25.4

/** Helvetica advance widths for characters 32 to 126, in thousandths of an em. */
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]

/** Helvetica's cap height and descender, as fractions of the font size. */
export const CAP = 0.72
export const DESCENT = 0.21

/** The width of `s` set in Helvetica at `size` points, in points. */
export function textWidth(s: string, size: number): number {
  let w = 0
  for (const ch of s) w += HELVETICA[ch.charCodeAt(0) - 32] ?? 1000
  return (w * size) / 1000
}

/**
 * The part values are written for the screen ("470 Ω", "10 µF"). The PDF's
 * standard font has no Ω, so it says "ohm", µ becomes "u" and a ¼ W rating
 * becomes "1/4 W". Anything else
 * outside printable ASCII is a content mistake, and printing a wrong value is
 * worse than not printing, so it throws.
 */
/**
 * For text a student typed (a free design's title and values): the same
 * mapping, plus the other signs a value might carry, and anything still
 * outside printable ASCII becomes "?" rather than stopping the print.
 */
export function asciiLoose(s: string): string {
  return s
    .replace(/Ω/g, 'ohm')
    .replace(/[µμ]/g, 'u')
    .replace(/¼/g, '1/4')
    .replace(/½/g, '1/2')
    .replace(/±/g, '+/-')
    .replace(/°/g, ' deg')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\x7e]/g, '?')
}

/** `s` cut to fit `width` mm at `size` points, ending "..." when it was cut. */
export function fitText(s: string, size: number, width: number): string {
  if (textWidth(s, size) / PT <= width) return s
  let out = s
  while (out.length > 0 && textWidth(`${out}...`, size) / PT > width) out = out.slice(0, -1)
  return `${out.trimEnd()}...`
}

export function ascii(s: string): string {
  const out = s.replace(/Ω/g, 'ohm').replace(/[µμ]/g, 'u').replace(/¼/g, '1/4')
  if (/[^\x20-\x7e]/.test(out)) throw new Error(`Not printable in the PDF: ${JSON.stringify(s)}`)
  return out
}

/**
 * Splits `s` into lines no wider than `width` mm at `size` points, breaking
 * only at spaces and never between a number and its unit ("25 V" stays whole).
 */
export function wrap(s: string, size: number, width: number): string[] {
  // A no-break space, held only while wrapping and never written to the file.
  const KEEP = String.fromCharCode(0xa0)
  const words = s
    .replace(/(\d) (?=(?:V|mm|uF|µF|ohm|kohm|kΩ|Ω)(?![A-Za-z0-9]))/g, `$1${KEEP}`)
    .split(' ')
    .filter(w => w.length > 0)
  const plain = (t: string): string => t.split(KEEP).join(' ')
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (line && textWidth(plain(next), size) / PT > width) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines.map(plain)
}

/** Line height in mm for text set at `size` points. */
export const lead = (size: number): number => (size * 1.3) / PT
