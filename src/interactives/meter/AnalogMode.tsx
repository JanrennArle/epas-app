import { useLayoutEffect, useRef, useState } from 'react'
import { analogEvidence, analogRange, analogRun, checkAnalog, explainAnalog, unitsFor } from '../../lib/analog'
import type { AnalogItem, AnalogUnit } from '../../lib/analog'
import { parseReading } from '../../lib/bench'
import { recordSim } from '../../lib/store'
import type { SimEvent } from '../types'
import { AnalogFace, needleTip } from './AnalogFace'
import { CASE } from './ControlList'

type Given = { value: number; unit: AnalogUnit }

/** How much bigger the zoomed face is. At 390 px wide this puts the scale numbers at about 12 px and a division at about 5 px. */
const ZOOM = 2.2

interface AnalogState {
  /** Unique per run on this screen, so a run is recorded at most once. */
  token: number
  seed: number
  items: AnalogItem[]
  current: number
  given: Record<string, Given | null>
  /** The current item has been checked: its answer is locked and the explanation shows. */
  checked: boolean
  /** Set on the tenth answer, when the run is recorded. */
  score: number | null
  /** The student has moved on from the last explanation to the total. */
  finished: boolean
}

/** On a phone the whole face is too small to read to a division, so it starts zoomed in there. */
function startZoomed(): boolean {
  try {
    return window.matchMedia('(max-width: 600px)').matches
  } catch {
    return false
  }
}

let tokens = 0
function freshRun(): AnalogState {
  const seed = Math.floor(Math.random() * 2 ** 31)
  return { token: ++tokens, seed, items: analogRun(seed), current: 0, given: {}, checked: false, score: null, finished: false }
}

/**
 * The typed number, through bench.ts's tested parser. A needle reading is never below
 * zero, so the parser's non-volts rule applies: 'Ω' is passed only to select it; the unit
 * the student picked is kept separately.
 */
function numberOf(text: string): { value: number | null; issue: string | null } {
  const { reading, issue } = parseReading(text, 'Ω')
  if (reading && !reading.overRange) return { value: reading.value, issue: null }
  if (issue === 'format') return { value: null, issue: 'Type the number only, then pick the unit.' }
  if (issue === 'negative') return { value: null, issue: 'A needle reading is never below zero.' }
  return { value: null, issue: null }
}

/**
 * Read the analog meter: ten needle readings, each checked as it is answered, with the
 * right reading and the scale it came from shown straight after. This is practice at a
 * reading skill, and seeing the right answer is how it is learned. The run is recorded
 * once, on the tenth answer. Leaving mid-run (another mode, another screen) unmounts this
 * and records nothing.
 */
export function AnalogMode({ moduleId, onEvent }: { moduleId: string; onEvent?: (e: SimEvent) => void }) {
  const [run, setRun] = useState<AnalogState>(freshRun)
  const [text, setText] = useState('')
  const [unit, setUnit] = useState<AnalogUnit | null>(null)
  const recorded = useRef<number | null>(null)
  /** Zoomed, the face is drawn at ZOOM times its width in a box that scrolls sideways, centred on the needle. */
  const [zoom, setZoom] = useState(startZoomed)
  const box = useRef<HTMLDivElement>(null)

  const item = run.items[run.current] ?? run.items[0]
  const tipX = item ? needleTip(item).x : 0.5

  // Each new reading, each zoom in and each change of width (a phone turned on its side)
  // starts with the needle's tip in the middle of the box.
  useLayoutEffect(() => {
    const el = box.current
    if (!zoom || !el) return
    const centre = () => { el.scrollLeft = Math.max(0, tipX * el.scrollWidth - el.clientWidth / 2) }
    centre()
    if (typeof ResizeObserver === 'undefined') return
    let width = el.clientWidth
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      centre()
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [zoom, tipX, run.token, run.current])

  const range = item ? analogRange(item.range) : undefined
  if (!item || !range) return null
  const units = unitsFor(range.fn)
  const parsed = numberOf(text)
  const given = run.given[item.id] ?? null
  const ok = given !== null && checkAnalog(item, given.value, given.unit)
  const last = run.current === run.items.length - 1
  const inputId = 'analog-reading'

  function check() {
    if (!item || run.checked || parsed.value === null || unit === null) return
    const g: Given = { value: parsed.value, unit }
    const givenAll = { ...run.given, [item.id]: g }
    let score: number | null = null
    if (last && recorded.current !== run.token) {
      recorded.current = run.token
      const evidence = analogEvidence(run.seed, run.items, givenAll)
      score = (run.items.length - (evidence.wrong as string[]).length) / run.items.length
      recordSim({ simId: 'multimeter', moduleId, score, at: new Date().toISOString(), evidence })
      onEvent?.({ type: 'complete', score, evidence })
    }
    setRun(prev => ({ ...prev, given: givenAll, checked: true, score: score ?? prev.score }))
  }

  function next() {
    if (last) {
      setRun(prev => ({ ...prev, finished: true }))
      return
    }
    setRun(prev => ({ ...prev, current: prev.current + 1, checked: false }))
    setText('')
    setUnit(null)
  }

  function newRun() {
    setRun(freshRun())
    setText('')
    setUnit(null)
  }

  const note = (
    <p style={{ margin: 0, color: 'var(--ink-2)' }}>
      This practice needs you to see the meter face. A screen reader cannot read the needle.
    </p>
  )

  if (run.finished) {
    const right = run.items.filter(i => {
      const g = run.given[i.id]
      return g ? checkAnalog(i, g.value, g.unit) : false
    }).length
    return (
      <div className="sign" style={{ display: 'grid', gap: 12, maxWidth: '62ch' }}>
        <h3 className="label" style={{ fontSize: '1.2rem', color: 'var(--ink)', margin: 0 }}>
          Your run: {right} of {run.items.length} readings right
        </h3>
        <p style={{ margin: 0 }}>Each run draws ten new needle positions and knob settings.</p>
        <div>
          <button type="button" className="plate plate--primary" onClick={newRun}>New run</button>
        </div>
      </div>
    )
  }

  return (
    <div className="workbench">
      <div style={{ display: 'grid', gap: 6, minWidth: 0 }}>
        <div
          ref={box}
          role={zoom ? 'region' : undefined}
          aria-label={zoom ? 'Meter face, zoomed in' : undefined}
          tabIndex={zoom ? 0 : undefined}
          style={{ overflowX: zoom ? 'auto' : 'hidden', borderRadius: 6 }}
        >
          <div style={{ width: zoom ? `${ZOOM * 100}%` : '100%' }}>
            <AnalogFace item={item} />
          </div>
        </div>
        <div>
          <button type="button" className="wb-link" aria-pressed={zoom} onClick={() => setZoom(z => !z)}>
            {zoom ? 'Show the whole meter' : 'Zoom in on the needle'}
          </button>
          {zoom && <span style={{ color: 'var(--ink-2)' }}> Slide the meter sideways to see the rest.</span>}
        </div>
        {/* Zoomed, the knob can be out of view; the face's own "Knob:" line says the same. */}
        {zoom && <p style={{ margin: 0, fontWeight: 700 }}>Knob: {range.label}</p>}
      </div>
      <div className="wb-panel">
        <div className="sign" style={{ display: 'grid', gap: 10 }}>
          <h3 className="label" style={{ fontSize: '1.2rem', color: 'var(--ink)', margin: 0 }} aria-live="polite">
            Reading {run.current + 1} of {run.items.length}
          </h3>
          <p style={{ margin: 0 }}>
            Look at where the knob points, find the scale that goes with it, and read the needle. Type the reading and pick its unit.
          </p>
          {note}

          <div role="group" aria-label="Your reading" style={{ display: 'grid', gap: 6 }}>
            <label htmlFor={inputId} className="label">Your reading</label>
            <input
              id={inputId}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={text}
              readOnly={run.checked}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') check() }}
              aria-describedby={parsed.issue ? `${inputId}-issue` : undefined}
              style={{ minHeight: 44, padding: '0 10px', font: 'inherit', fontVariantNumeric: 'tabular-nums', color: 'var(--ink)', background: 'var(--surface)', border: '2px solid var(--line)', borderRadius: 3, width: '100%', maxWidth: 260 }}
            />
            {parsed.issue && text.trim() !== '' && (
              <p id={`${inputId}-issue`} role="status" style={{ margin: 0, color: 'var(--caution)', fontWeight: 700 }}>{parsed.issue}</p>
            )}
            <div className="wb-chips" role="group" aria-label="Unit">
              {units.map(u => (
                <button
                  key={u}
                  type="button"
                  className="wb-chip"
                  style={CASE}
                  aria-pressed={unit === u}
                  disabled={run.checked}
                  onClick={() => setUnit(u)}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {!run.checked ? (
            <div>
              <button type="button" className="plate plate--primary" disabled={parsed.value === null || unit === null} onClick={check}>Check</button>
            </div>
          ) : (
            <div role="status" style={{ display: 'grid', gap: 8, borderTop: '2px solid var(--line)', paddingTop: 10 }}>
              <p style={{ margin: 0, fontWeight: 700, color: ok ? 'var(--pass)' : 'var(--caution)' }}>{ok ? 'Right' : 'Not right'}</p>
              <p style={{ margin: 0 }}>{explainAnalog(item)}</p>
              {last && run.score !== null && <p style={{ margin: 0 }}>That was the last reading.</p>}
              <div>
                <button type="button" className="plate plate--primary" onClick={next}>{last ? 'See your total' : 'Next'}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
