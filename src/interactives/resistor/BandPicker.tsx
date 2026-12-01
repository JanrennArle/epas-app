import type { KeyboardEvent } from 'react'
import type { BandColour } from '../../lib/samples'
import { BAND_HEX } from '../meter/parts'

/** One row of colour swatches. The arrow keys walk the row and wrap, Home and End jump to its ends. */
export function BandPicker({ colours, value, onPick, label }: {
  colours: readonly BandColour[]
  value: BandColour
  onPick: (c: BandColour) => void
  label: string
}) {
  const move = (e: KeyboardEvent<HTMLButtonElement>) => {
    const row = e.currentTarget.parentElement
    if (row === null) return
    const all = Array.from(row.querySelectorAll<HTMLButtonElement>('button'))
    const at = all.indexOf(e.currentTarget)
    let to = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (at + 1) % all.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (at - 1 + all.length) % all.length
    else if (e.key === 'Home') to = 0
    else if (e.key === 'End') to = all.length - 1
    if (to < 0) return
    e.preventDefault()
    all[to]?.focus()
  }
  return (
    <div className="rcc-picker" role="group" aria-label={label}>
      {colours.map((c) => (
        <button key={c} type="button" className="rcc-swatch" aria-pressed={c === value} onClick={() => onPick(c)} onKeyDown={move}>
          <span className="rcc-chip" style={{ background: BAND_HEX[c] }} aria-hidden />
          <span>{c}</span>
        </button>
      ))}
    </div>
  )
}
