import { useState } from 'react'
import type { BandColour } from '../../lib/samples'
import {
  allowedColours, convertBands, DECODE_START, decode, explain, formatValue, standardInfo,
} from '../../lib/resistor'
import type { BandCount } from '../../lib/resistor'
import { BAND_HEX } from '../meter/parts'
import { BandPicker } from './BandPicker'
import { CheatSheet } from './CheatSheet'
import { ResistorDrawing } from './ResistorDrawing'

/** The same resistor in this count, or the starting resistor when it cannot be written. */
function inCount(bands: readonly BandColour[], count: BandCount): BandColour[] {
  if (bands.length === count) return [...bands]
  return convertBands(bands, count) ?? convertBands(DECODE_START, count) ?? [...DECODE_START]
}

/** Set the bands, read the value. Practice only: nothing here is marked or kept. */
export function DecodeTab({ count, sheet }: { count: BandCount; sheet: boolean }) {
  const [held, setHeld] = useState<BandColour[]>([...DECODE_START])
  const [picked, setPicked] = useState(0)
  const bands = inCount(held, count)
  const selected = Math.min(picked, count - 1)
  const current = bands[selected] ?? 'brown'
  const set = (c: BandColour) => setHeld(bands.map((b, i) => (i === selected ? c : b)))

  const d = decode(bands)
  const value = d === null ? null : formatValue(d.value)
  const info = d === null ? null : standardInfo(d.value, d.tolerance)
  const lines = explain(bands)
  const near = (v: { digits: number; exp: number } | undefined) => (v === undefined ? 'none' : formatValue(v).symbol)

  return (
    <div className="rcc-panel">
      <div className="rcc-stage">
        <ResistorDrawing
          bands={bands}
          selected={selected}
          onSelect={setPicked}
          label={`Resistor with ${count} bands. Choose a band to change its colour.`}
        />
        <div className="rcc-bandsel" role="group" aria-label="Choose a band">
          {bands.map((c, i) => (
            <button key={i} type="button" className="rcc-swatch" aria-pressed={i === selected} aria-label={`Band ${i + 1}, ${c}`} onClick={() => setPicked(i)}>
              <span className="rcc-chip" style={{ background: BAND_HEX[c] }} aria-hidden />
              <span aria-hidden>Band {i + 1}</span>
            </button>
          ))}
        </div>
        <BandPicker
          colours={allowedColours(selected, count)}
          value={current}
          onPick={set}
          label={`Colour for band ${selected + 1}`}
        />
      </div>
      {/* one live container, always mounted: only the short value changes, never the full explanation */}
      <div className="rcc-live" role="status" aria-live="polite">
        {value !== null && <p className="rcc-value"><span className="rcc-symbol">{value.symbol}</span> <span className="rcc-words">{value.words}</span></p>}
      </div>
      {info !== null && (
        <div className="rcc-read">
          <ol className="rcc-lines">
            {lines.map((l) => <li key={l}>{l}</li>)}
          </ol>
          <p className="rcc-standard">
            {info.standard ? 'A standard value.' : `Not a standard value. Nearest: ${near(info.below)} and ${near(info.above)}.`}
          </p>
        </div>
      )}
      {sheet && <CheatSheet />}
    </div>
  )
}
