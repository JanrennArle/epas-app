import { useState } from 'react'
import type { BandColour } from '../../lib/samples'
import {
  COLOURS, DEFAULT_TOLERANCE, decode, encode, explain, formatValue, parseValue, standardInfo, tolerancesFor,
} from '../../lib/resistor'
import type { BandCount } from '../../lib/resistor'
import { Chip } from '../../ui/kit'
import { BAND_HEX } from '../meter/parts'
import { CheatSheet } from './CheatSheet'
import { ResistorDrawing } from './ResistorDrawing'

const HINT = 'Try a value like 8.2k, 8k2 or 8200'

function multiplierText(exp: number): string {
  if (exp === -1) return 'multiplier, divide by 10'
  if (exp === -2) return 'multiplier, divide by 100'
  if (exp === 0) return 'multiplier, adds no zeros'
  return `multiplier, adds ${exp} ${exp === 1 ? 'zero' : 'zeros'}`
}

/** What one band means in its place, for the list under the drawing. */
function meaning(colour: BandColour, index: number, count: BandCount): string {
  const row = COLOURS.find((r) => r.colour === colour)
  const places = count - 2
  if (index < places) return `digit ${row?.digit ?? 0}`
  if (index === places) return multiplierText(row?.multiplierExp ?? 0)
  return `tolerance plus or minus ${row?.tolerance ?? 0} percent`
}

/** Type a value, see its bands. Practice only: nothing here is marked or kept. */
export function EncodeTab({ count, sheet, onCount }: { count: BandCount; sheet: boolean; onCount: (c: BandCount) => void }) {
  const [text, setText] = useState('')
  // a choice belongs to the band count it was made at; another count starts at its usual tolerance
  const [picked, setPicked] = useState<{ count: BandCount; t: number } | null>(null)
  const options = tolerancesFor(count)
  const tolerance = picked !== null && picked.count === count && options.includes(picked.t) ? picked.t : DEFAULT_TOLERANCE[count]

  const value = parseValue(text)
  const result = value === null || value.digits <= 0 ? null : encode(value, count, tolerance)
  const bands = result !== null && result.ok ? result.bands : null
  const d = bands === null ? null : decode(bands)
  const info = d === null ? null : standardInfo(d.value, d.tolerance)
  const shown = d === null ? null : formatValue(d.value)
  const near = (v: { digits: number; exp: number } | undefined) => (v === undefined ? 'none' : formatValue(v).symbol)

  return (
    <div className="rcc-panel">
      <div className="rcc-stage">
        <label className="rcc-field">
          <span className="label">Value</span>
          <input
            className="input"
            type="text"
            inputMode="text"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={40}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <div className="chips" role="group" aria-label="Tolerance">
          {options.map((t) => (
            <Chip key={t} pressed={t === tolerance} onClick={() => setPicked({ count, t })}>{`±${t}%`}</Chip>
          ))}
        </div>
        {bands === null && result === null && <p className="meta rcc-note">{HINT}</p>}
        {result !== null && !result.ok && (
          <div className="rcc-note" aria-live="polite">
            {result.reason === 'needs-five-bands' && (
              <>
                <p>That value has three digits, so it needs five bands.</p>
                <button type="button" className="chip" onClick={() => onCount(5)}>Use 5 bands</button>
              </>
            )}
            {result.reason === 'too-many-digits' && <p>That value has too many digits for a colour code. Three digits is the most.</p>}
            {result.reason === 'out-of-range' && <p>That value is out of range. The multiplier band cannot reach it.</p>}
            {result.reason === 'bad-tolerance' && <p>Choose a tolerance this band count can show.</p>}
          </div>
        )}
        {bands !== null && (
          <>
            <ResistorDrawing bands={bands} label={`Resistor with ${count} bands drawn for ${shown?.symbol ?? 'the value'}.`} />
            <ol className="rcc-bandlist">
              {bands.map((c, i) => (
                <li key={i}>
                  <span className="rcc-chip" style={{ background: BAND_HEX[c] }} aria-hidden />
                  <span>{`Band ${i + 1}: ${c}, ${meaning(c, i, count)}`}</span>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
      {bands !== null && shown !== null && info !== null && (
        <div className="rcc-read" aria-live="polite">
          <p className="rcc-value"><span className="rcc-symbol">{shown.symbol}</span> <span className="rcc-words">{shown.words}</span></p>
          <ol className="rcc-lines">
            {explain(bands).map((l) => <li key={l}>{l}</li>)}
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
