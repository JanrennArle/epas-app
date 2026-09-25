import { UNITS } from '../../lib/bench'
import type { Answer, TypedReading, Unit } from '../../lib/bench'
import { CONDITIONS, FAULT_LABEL, FAULT_ORDER } from '../../lib/samples'
import type { PartKind } from '../../lib/samples'
import { CASE } from './ControlList'

/** What the student has typed so far for one sample: kept as typed, so "4." survives until the next key. */
export interface Draft { text: string; unit: Unit | null; overRange: boolean }
export const EMPTY_DRAFT: Draft = { text: '', unit: null, overRange: false }

/** The reading a draft stands for: a number and a unit, or over range; null until it is one of those. */
export function readingOf(d: Draft): TypedReading | null {
  if (d.overRange) return { overRange: true }
  const t = d.text.trim().replace(',', '.')
  if (t === '' || d.unit === null) return null
  const value = Number(t)
  return Number.isFinite(value) ? { overRange: false, value, unit: d.unit } : null
}

/**
 * One sample's answer: the reading as typed, Good or Faulty, and which fault. Nothing
 * here says whether an answer is right; the run's result does that after Submit. The
 * fault buttons come in FAULT_ORDER on every sample, whatever the part.
 */
export function AnswerPanel({ label, kind, answer, draft, onDraft, onAnswer }: {
  /** "Sample 3": what the fields are about, for their labels. */
  label: string
  kind: PartKind
  answer: Answer
  draft: Draft
  onDraft: (d: Draft) => void
  onAnswer: (patch: Partial<Answer>) => void
}) {
  const faults = FAULT_ORDER.filter(f => CONDITIONS[kind].includes(f))
  const inputId = `meter-reading-${label.replace(/\s+/g, '-').toLowerCase()}`

  function change(next: Draft) {
    onDraft(next)
    onAnswer({ reading: readingOf(next) })
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div role="group" aria-label={`${label} reading`} style={{ display: 'grid', gap: 6 }}>
        <label htmlFor={inputId} className="label">Your reading</label>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={draft.text}
          onChange={e => change({ ...draft, text: e.target.value, overRange: false })}
          placeholder="The number on the display"
          style={{ minHeight: 44, padding: '0 10px', font: 'inherit', fontVariantNumeric: 'tabular-nums', color: 'var(--ink)', background: 'var(--surface)', border: '2px solid var(--line)', borderRadius: 3, width: '100%', maxWidth: 260 }}
        />
        <div className="wb-chips" role="group" aria-label="Unit">
          {UNITS.map(u => (
            <button
              key={u}
              type="button"
              className="wb-chip"
              style={CASE}
              aria-pressed={!draft.overRange && draft.unit === u}
              onClick={() => change({ ...draft, unit: u, overRange: false })}
            >
              {u}
            </button>
          ))}
        </div>
        <div className="wb-chips">
          <button
            type="button"
            className="wb-chip"
            style={CASE}
            aria-pressed={draft.overRange}
            onClick={() => change(draft.overRange ? { ...draft, overRange: false } : { text: '', unit: null, overRange: true })}
          >
            Over range (1)
          </button>
        </div>
      </div>

      <div role="group" aria-label={`${label} verdict`} style={{ display: 'grid', gap: 6 }}>
        <span className="label" aria-hidden>The part is</span>
        <div className="wb-chips">
          <button type="button" className="wb-chip" aria-pressed={answer.verdict === 'good'} onClick={() => onAnswer({ verdict: 'good' })}>Good</button>
          <button type="button" className="wb-chip" aria-pressed={answer.verdict === 'faulty'} onClick={() => onAnswer({ verdict: 'faulty' })}>Faulty</button>
        </div>
      </div>

      {answer.verdict === 'faulty' && (
        <div role="group" aria-label={`${label} fault`} style={{ display: 'grid', gap: 6 }}>
          <span className="label" aria-hidden>Which fault</span>
          <div className="wb-chips">
            {faults.map(f => (
              <button key={f} type="button" className="wb-chip" aria-pressed={answer.fault === f} onClick={() => onAnswer({ fault: f })}>
                {FAULT_LABEL[f]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
