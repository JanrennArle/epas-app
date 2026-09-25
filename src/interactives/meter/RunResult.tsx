import { MISTAKE_LABEL, bestDisplay, creditedFn, logOf } from '../../lib/bench'
import type { Answer, RunResult as Result, Run, SampleLog, TypedReading } from '../../lib/bench'
import { dialPosition } from '../../lib/meter'
import { FAULT_LABEL, KIND_LABEL, valueLabel } from '../../lib/samples'
import type { Sample } from '../../lib/samples'
import { positionName } from './ControlList'

/** "Sample 3" from "S3". */
export const sampleName = (id: string) => `Sample ${id.replace(/^S/, '')}`

/** What the part was, as the label on its bag would say: "Resistor, 4.7 kΩ", "LED, green". */
export function partName(s: Sample): string {
  const value = valueLabel(s.kind, s.nominal)
  return `${KIND_LABEL[s.kind]}, ${value || s.variant}`
}

function typedText(r: TypedReading | null): string {
  if (!r) return 'nothing'
  return r.overRange ? '1 (over range)' : `${r.value} ${r.unit}`
}

/** The reading shown as "Best reading": the display that earned the reading point when
 * it was credited, otherwise the first suitable function's, since a part with more than
 * one suitable function (a capacitor credited on Ω) is not always read on the same one. */
function expectedText(s: Sample, log: SampleLog, typed: TypedReading | null): string {
  const fn = creditedFn(s, log, typed)
  if (!fn) return ''
  const best = bestDisplay(s, fn)
  const pos = dialPosition(best.dial)
  const where = pos ? ` on ${positionName(pos)}` : ''
  return best.overload ? `1 (over range)${where}` : `${best.text} ${pos?.unit ?? ''}${where}`
}

/** Right in the pass ink, not right in the caution ink. Never the safety red: a wrong answer is not a hazard. */
function Mark({ ok, what }: { ok: boolean; what: string }) {
  return (
    <li style={{ color: ok ? 'var(--pass)' : 'var(--caution)', fontWeight: 700 }}>
      {what}: {ok ? 'Right' : 'Not right'}
    </li>
  )
}

/** The submitted run, sample by sample: what each part was, each point, the reading expected and typed, and each handling mistake. */
export function RunResult({ run, result, onNewRun }: { run: Run; result: Result; onNewRun: () => void }) {
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <h3 className="label" style={{ fontSize: '1.2rem', color: 'var(--ink)', margin: 0 }}>
        Your run: {result.points} of {result.max} points
      </h3>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
        {result.samples.map(r => {
          const s = run.samples.find(x => x.id === r.id)
          if (!s) return null
          const a: Answer | undefined = run.answers[r.id]
          const log = logOf(run, r.id)
          return (
            <li key={r.id} style={{ borderTop: '2px solid var(--line)', paddingTop: 10 }}>
              <p style={{ margin: '0 0 4px', fontWeight: 700 }}>
                {sampleName(r.id)}: {partName(s)}, {FAULT_LABEL[r.fault]}
              </p>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 2 }}>
                <Mark ok={r.verdictOk} what="Good or faulty" />
                <Mark ok={r.faultOk} what="Fault" />
                <Mark ok={r.readingOk} what="Reading" />
              </ul>
              <p style={{ margin: '4px 0 0' }}>
                Best reading: {expectedText(s, log, a?.reading ?? null)}. You typed {typedText(a?.reading ?? null)}.
              </p>
              {r.mistakes.length > 0 && (
                <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
                  {r.mistakes.map(m => <li key={m}>{MISTAKE_LABEL[m]}</li>)}
                </ul>
              )}
            </li>
          )
        })}
      </ol>
      <div>
        <button type="button" className="plate plate--primary" onClick={onNewRun}>New run</button>
      </div>
    </div>
  )
}
