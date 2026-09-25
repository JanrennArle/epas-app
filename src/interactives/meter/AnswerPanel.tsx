import { UNITS, parseReading } from '../../lib/bench'
import type { Answer, ReadingIssue, TypedReading, Unit } from '../../lib/bench'
import { CONDITIONS, FAULT_LABEL, FAULT_ORDER } from '../../lib/samples'
import type { PartKind } from '../../lib/samples'
import { CASE } from './ControlList'

/** What the student has typed so far for one sample: kept as typed, so "4." survives until the next key. */
export interface Draft { text: string; unit: Unit | null; overRange: boolean }
export const EMPTY_DRAFT: Draft = { text: '', unit: null, overRange: false }

/** The reading a draft stands for (over range, or bench.ts's parse of the typed number and unit), and why not when it is none. */
function readingOf(d: Draft): { reading: TypedReading | null; issue: ReadingIssue | null } {
  return d.overRange ? { reading: { overRange: true }, issue: null } : parseReading(d.text, d.unit)
}

/** What to tell the student about a reading that is not accepted. Nothing for an empty field. */
const ISSUE_TEXT: Record<ReadingIssue, string | null> = {
  empty: null,
  'no-unit': 'Pick the unit the display shows.',
  format: 'Type the digits only, then pick the unit.',
  negative: 'Only a volts reading can be below zero. Check the unit.',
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
    onAnswer({ reading: readingOf(next).reading })
  }
  const issue = readingOf(draft).issue
  const issueText = issue && draft.text.trim() !== '' ? ISSUE_TEXT[issue] : null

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
          aria-describedby={issueText ? `${inputId}-issue` : undefined}
          style={{ minHeight: 44, padding: '0 10px', font: 'inherit', fontVariantNumeric: 'tabular-nums', color: 'var(--ink)', background: 'var(--surface)', border: '2px solid var(--line)', borderRadius: 3, width: '100%', maxWidth: 260 }}
        />
        {issueText && (
          <p id={`${inputId}-issue`} role="status" style={{ margin: 0, color: 'var(--caution)', fontWeight: 700 }}>{issueText}</p>
        )}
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
