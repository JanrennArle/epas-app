import { useState } from 'react'
import { CheckCircle, Info } from '@phosphor-icons/react'
import type { QuizItem } from '../lib/types'
import { gradeItem, scoreQuiz } from '../lib/quiz'
import { newRunId, recordAttempt } from '../lib/store'

/**
 * The practice quiz at the end of an outcome (design-system.md 7.10).
 *
 * The redesign restyled this and changed nothing of what it does: "Check answers" stays
 * disabled until every question has an answer; pressing it writes one `formative` attempt
 * per item under one run and does not complete the outcome; then, and only then, each
 * question shows the chosen option's rationale ("Not quite." before a wrong one), the
 * keyed option outlined, and the answers locked, with the score under them. Held by
 * `tests/quiz-flow.test.tsx`.
 *
 * Finishing is not here: the player's next-item bar offers "Go to next item" once
 * `onSubmit` has been called, and that completes the outcome (today's "Mark this outcome
 * complete").
 */
export function Quiz({ items, moduleId, onSubmit }: {
  items: QuizItem[]
  moduleId: string
  onSubmit: () => void
}) {
  const [responses, setResponses] = useState<Record<string, unknown>>({})
  const [submitted, setSubmitted] = useState(false)

  function submit() {
    const runId = newRunId()
    const at = new Date().toISOString()
    for (const item of items) {
      recordAttempt({
        itemId: item.id,
        moduleId,
        competency: item.competency,
        correct: gradeItem(item, responses[item.id]),
        at,
        context: 'formative',
        runId,
      })
    }
    setSubmitted(true)
    onSubmit()
  }

  const result = submitted ? scoreQuiz(items, responses) : null
  const ready = items.every(i => responses[i.id] !== undefined)
  const total = items.length

  return (
    <div className="quiz">
      {items.map((item, n) => {
        const answered = responses[item.id]
        const correct = submitted && gradeItem(item, answered)
        return (
          <fieldset key={item.id} className="q">
            {/* The group is named by its stem; the count is for the eye. */}
            <legend>
              <span className="qn" aria-hidden="true">Question {n + 1} of {total}</span>
              <span className="stem">{item.stem}</span>
            </legend>

            {item.kind === 'mcq' && (
              <div className="options">
                {item.options.map((opt, i) => (
                  <label key={i} className={optionClass(submitted, i === item.answer, answered === i)}>
                    <input type="radio" name={item.id} disabled={submitted}
                      checked={answered === i}
                      onChange={() => setResponses(r => ({ ...r, [item.id]: i }))} />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            )}

            {item.kind === 'truefalse' && (
              <div className="options options--tf">
                {[true, false].map(v => (
                  <label key={String(v)} className={optionClass(submitted, v === item.answer, answered === v)}>
                    <input type="radio" name={item.id} disabled={submitted}
                      checked={answered === v}
                      onChange={() => setResponses(r => ({ ...r, [item.id]: v }))} />
                    <span>{v ? 'True' : 'False'}</span>
                  </label>
                ))}
              </div>
            )}

            {item.kind === 'order' && (
              <OrderInput item={item} disabled={submitted}
                onChange={seq => setResponses(r => ({ ...r, [item.id]: seq }))} />
            )}

            {submitted && (
              <div className={`feedback feedback--${correct ? 'pass' : 'caution'}`}>
                {correct
                  ? <CheckCircle weight="fill" aria-hidden="true" />
                  : <Info weight="fill" aria-hidden="true" />}
                <Verdict correct={correct} text={
                  item.kind === 'mcq' ? item.rationale[typeof answered === 'number' ? answered : item.answer] ?? ''
                    : item.kind === 'truefalse' ? item.rationale
                    : `The correct order is: ${item.steps.join(', ')}.`} />
              </div>
            )}
          </fieldset>
        )
      })}

      {!submitted ? (
        <div className="q-check">
          <button type="button" className="btn btn--primary btn--lg" onClick={submit} disabled={!ready}>Check answers</button>
          {!ready && <p className="q-hint">Answer every question to check your answers.</p>}
        </div>
      ) : (
        <p className="score">You scored {result!.correct} out of {result!.total}.</p>
      )}
    </div>
  )
}

const RIGHT = 'Correct.'
const WRONG = 'Not quite.'

/**
 * The feedback line: the verdict word in bold, then the text. The keyed option's
 * rationale is authored to open with "Correct." already, so that word is the one made
 * bold rather than a second one added; a true/false rationale and the order line do not
 * open with it, and get it in front (design-system.md 7.10: colour never carries the
 * result alone). A wrong answer gets "Not quite." in front, as before the redesign.
 */
function Verdict({ correct, text }: { correct: boolean; text: string }) {
  const rest = correct && text.startsWith(RIGHT) ? text.slice(RIGHT.length).trimStart() : text
  return <p><b>{correct ? RIGHT : WRONG}</b>{' '}{rest}</p>
}

/**
 * An option row's classes. After submit the keyed option is outlined in the pass colour
 * whatever was chosen (as before the redesign), and a wrong choice is ringed in caution.
 */
function optionClass(submitted: boolean, isKey: boolean, chosen: boolean): string {
  if (!submitted) return 'option'
  if (isKey) return 'option is-key'
  if (chosen) return 'option is-wrong'
  return 'option'
}

/**
 * Deterministic shuffle. Reversing would present the pool as the exact
 * inverse of the answer, which a student can solve from the bottom up
 * without reading. Interleaving is still reproducible for every student
 * but carries no such shortcut.
 */
function shuffleSteps(steps: string[]): string[] {
  return [
    ...steps.filter((_, i) => i % 2 === 1),
    ...steps.filter((_, i) => i % 2 === 0),
  ]
}

function OrderInput({ item, disabled, onChange }: {
  item: Extract<QuizItem, { kind: 'order' }>
  disabled: boolean
  onChange: (seq: string[]) => void
}) {
  // The pool is always the order drawn by shuffleSteps less what is chosen, so a step
  // taken out by "Remove" or "Start over" goes back to its own place in it, never to a
  // new order and never to the key's.
  const [drawn] = useState<string[]>(() => shuffleSteps(item.steps))
  const [chosen, setChosen] = useState<string[]>([])
  const pool = drawn.filter(s => !chosen.includes(s))

  function set(next: string[]) {
    setChosen(next)
    onChange(next)
  }

  return (
    <div className="order">
      <ol className="chosen">
        {chosen.map(s => (
          <li key={s}>
            <span>{s}</span>
            {!disabled && (
              <button type="button" className="btn btn--quiet" aria-label={`Remove ${s}`}
                onClick={() => set(chosen.filter(c => c !== s))}>Remove</button>
            )}
          </li>
        ))}
        {!disabled && pool.length > 0 && (
          <li className="slot" aria-hidden="true"><span>Tap the next step below</span></li>
        )}
      </ol>
      {!disabled && pool.length > 0 && (
        <div className="pool">
          {pool.map(s => (
            <button key={s} type="button" className="btn btn--secondary" onClick={() => set([...chosen, s])}>{s}</button>
          ))}
        </div>
      )}
      {!disabled && chosen.length > 0 && (
        <button type="button" className="btn btn--quiet start-over" onClick={() => set([])}>Start over</button>
      )}
    </div>
  )
}
