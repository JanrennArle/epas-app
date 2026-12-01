import type { BandColour } from '../../lib/samples'
import { BAND_HEX } from '../meter/parts'

const VIEW_W = 300
const VIEW_H = 110
const BODY = { x: 62, w: 176, y: 30, h: 50 }
const BAND_W = 15

/** Left edges of each band, in reading order. The tolerance band sits apart, after a wider gap. */
function bandX(count: number): number[] {
  if (count === 5) return [78, 100, 122, 144, 204]
  return [86, 112, 138, 196]
}

/**
 * Each band's tap strip: the space between band centres split at the midpoints,
 * the outer two reaching the body ends, so every point of the body belongs to
 * exactly one band. Unflipped coordinates, in reading order.
 */
export function hitStrips(count: number): Array<{ x: number; w: number }> {
  const centres = bandX(count).map((x) => x + BAND_W / 2)
  const edges = [BODY.x]
  for (let i = 0; i + 1 < centres.length; i++) edges.push(((centres[i] ?? 0) + (centres[i + 1] ?? 0)) / 2)
  edges.push(BODY.x + BODY.w)
  return centres.map((_, i) => ({ x: edges[i] ?? 0, w: (edges[i + 1] ?? 0) - (edges[i] ?? 0) }))
}

/**
 * A resistor drawn from the printed table: the digit bands grouped, then the
 * multiplier, then the tolerance band apart with a wider gap. `flipped`
 * mirrors the whole part, so the tolerance band is on the left. Band numbers
 * stay in reading order whichever way it lies.
 */
export function ResistorDrawing({ bands, flipped = false, selected, onSelect, label }: {
  bands: readonly BandColour[]
  flipped?: boolean
  selected?: number
  onSelect?: (band: number) => void
  label: string
}) {
  const count = bands.length
  const xs = bandX(count)
  const body = count === 5 ? '#A9C2DF' : '#D8C3A0'
  const place = (x: number, w: number) => (flipped ? VIEW_W - x - w : x)
  const strips = hitStrips(count)
  return (
    <svg className="rcc-drawing" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label={label}>
      <line x1="8" x2={VIEW_W - 8} y1={VIEW_H / 2} y2={VIEW_H / 2} stroke="#8B877F" strokeWidth="4" strokeLinecap="round" />
      <rect x={BODY.x} y={BODY.y} width={BODY.w} height={BODY.h} rx="22" fill={body} stroke="#1D1C1A" strokeOpacity="0.35" strokeWidth="1.5" />
      {bands.map((c, i) => {
        const x = place(xs[i] ?? 0, BAND_W)
        const on = selected === i
        const shape = (
          <>
            <rect x={x} y={BODY.y} width={BAND_W} height={BODY.h} fill={BAND_HEX[c]} stroke="#1D1C1A" strokeOpacity="0.3" strokeWidth="1" />
            {on && <rect x={x - 4} y={BODY.y - 8} width={BAND_W + 8} height={BODY.h + 16} rx="6" fill="none" stroke="#0066CC" strokeWidth="3" />}
          </>
        )
        if (onSelect === undefined) return <g key={i}>{shape}</g>
        const strip = strips[i] ?? { x, w: BAND_W }
        // a tap strip only: the named, focusable control for each band is the selector row under the drawing
        return (
          <g key={i} className="rcc-band" aria-hidden onClick={() => onSelect(i)}>
            <rect className="rcc-hit" x={place(strip.x, strip.w)} y={0} width={strip.w} height={VIEW_H} fill="transparent" />
            {shape}
          </g>
        )
      })}
    </svg>
  )
}
