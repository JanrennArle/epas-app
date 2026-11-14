import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import LessonReader from '../src/routes/LessonReader'
import { getModule } from '../src/content'
import { loadState, setConsent } from '../src/lib/store'
import type { Attempt } from '../src/lib/store'
import type { QuizItem } from '../src/lib/types'

/**
 * Characterises the formative quiz at the end of an outcome as it stood
 * before the redesign (task 0.2): what submitting records, what feedback it
 * shows, and that finishing it is what marks the outcome complete. These pass
 * on today's code, so the restyle in Phase 4 (`screens/player.md`, "Practice
 * quiz") cannot change any of it silently.
 *
 * Driven through `LessonReader`, the only screen that renders `Quiz` today,
 * so the `onFinish` that calls `markOutcomeComplete` is the real one. Module
 * 2's first outcome is used because its lessons embed no simulation, which
 * keeps WebGL and the lab chunks out of jsdom, and its quiz has both an
 * option item and an order item.
 */

const MODULE = getModule('m2')
const OUTCOME = MODULE?.outcomes.find(o => o.id === 'lo1')
const ITEMS: QuizItem[] = OUTCOME?.quiz ?? []

/** What the student does, by item id. Indices are chosen, not derived. */
const MCQ_PICKS: Record<string, number> = {
  'm2-lo1-q1': 0, // right
  'm2-lo1-q2': 0, // wrong
}

const RECORDED = [
  { itemId: 'm2-lo1-q1', correct: true },
  { itemId: 'm2-lo1-q2', correct: false },
  { itemId: 'm2-lo1-q3', correct: true },
]

function openOutcome() {
  return render(
    <MemoryRouter initialEntries={['/m/m2/lo/lo1']}>
      <Routes>
        <Route path="/m/:moduleId/lo/:outcomeId" element={<LessonReader />} />
        <Route path="/m/:moduleId" element={<p>module page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

function group(item: QuizItem) {
  return screen.getByRole('group', { name: item.stem })
}

/** Answers every item: the option picks above, and the order item in its key's order. */
function answerAll() {
  for (const item of ITEMS) {
    if (item.kind === 'mcq') {
      const radio = within(group(item)).getAllByRole('radio')[MCQ_PICKS[item.id] ?? 0]
      if (!radio) throw new Error(`no option on ${item.id}`)
      fireEvent.click(radio)
    } else if (item.kind === 'order') {
      for (const step of item.steps) fireEvent.click(within(group(item)).getByRole('button', { name: step }))
    } else {
      throw new Error(`m2 lo1 was expected to hold no ${item.kind} item`)
    }
  }
}

function strip(a: Attempt) {
  return { itemId: a.itemId, correct: a.correct }
}

describe('the formative quiz, as it is before the redesign', () => {
  beforeEach(() => {
    localStorage.clear()
    setConsent(undefined, true)
  })

  it('is the outcome this suite expects', () => {
    expect(ITEMS.map(i => `${i.id}:${i.kind}`)).toEqual(['m2-lo1-q1:mcq', 'm2-lo1-q2:mcq', 'm2-lo1-q3:order'])
  })

  it('keeps "Check answers" disabled until every item is answered, and records nothing before it', () => {
    openOutcome()
    expect(screen.getByRole('heading', { level: 2, name: 'Check your understanding' })).toBeInTheDocument()
    const check = screen.getByRole('button', { name: 'Check answers' })
    expect(check).toBeDisabled()

    const first = ITEMS[0]
    if (!first) throw new Error('no items')
    fireEvent.click(within(group(first)).getAllByRole('radio')[0] as HTMLElement)
    expect(screen.getByRole('button', { name: 'Check answers' })).toBeDisabled()
    expect(loadState().attempts).toEqual([])
  })

  it('records one formative attempt per item under one run on submit, and does not complete the outcome', () => {
    openOutcome()
    const before = loadState()
    answerAll()
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))

    const after = loadState()
    expect(after.attempts.map(strip)).toEqual(RECORDED)
    for (const [n, a] of after.attempts.entries()) {
      expect(a).toEqual({
        itemId: ITEMS[n]?.id,
        moduleId: 'm2',
        competency: ITEMS[n]?.competency,
        correct: RECORDED[n]?.correct,
        at: expect.any(String),
        context: 'formative',
        runId: expect.stringMatching(/^[0-9a-f]{16}$/),
      })
    }
    expect(new Set(after.attempts.map(a => a.runId)).size).toBe(1)
    expect(new Set(after.attempts.map(a => a.at)).size).toBe(1)

    // Submitting is not finishing: the outcome is not complete yet, and
    // nothing but the attempts moved.
    expect(after.modules.m2).toBeUndefined()
    expect({ ...after, attempts: [] }).toEqual({ ...before, attempts: [] })
  })

  it('shows the score and per-item feedback after submit, and locks the answers', () => {
    openOutcome()
    answerAll()
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))

    expect(screen.getByText('You scored 2 out of 3.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Check answers' })).toBeNull()

    const [q1, q2, q3] = ITEMS
    if (q1?.kind !== 'mcq' || q2?.kind !== 'mcq' || q3?.kind !== 'order') throw new Error('unexpected items')

    // Right: the rationale of the chosen option, with no "Not quite".
    expect(group(q1)).toHaveTextContent(q1.rationale[0] ?? '?')
    expect(group(q1)).not.toHaveTextContent('Not quite.')
    // Wrong: "Not quite." and the rationale of the option the student chose.
    expect(group(q2)).toHaveTextContent(`Not quite. ${q2.rationale[0] ?? '?'}`)
    // Order: the key, spelled out.
    expect(group(q3)).toHaveTextContent(`The correct order is: ${q3.steps.join(', ')}.`)

    // The keyed option is outlined in the pass colour on every option item.
    for (const item of [q1, q2]) {
      const labels = within(group(item)).getAllByRole('radio').map(r => r.closest('label'))
      labels.forEach((label, i) => {
        const outlined = (label?.getAttribute('style') ?? '').includes('var(--pass)')
        expect(outlined).toBe(i === item.answer)
      })
    }

    // Answers are locked: every radio is disabled and the order pool is gone.
    expect(screen.getAllByRole('radio').every(r => (r as HTMLInputElement).disabled)).toBe(true)
    for (const step of q3.steps) expect(within(group(q3)).queryByRole('button', { name: step })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull()
  })

  it('marks the outcome complete and returns to the module page when finished', () => {
    openOutcome()
    answerAll()
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
    const attempts = loadState().attempts

    fireEvent.click(screen.getByRole('button', { name: 'Mark this outcome complete' }))

    const after = loadState()
    expect(after.modules.m2?.completedOutcomes).toEqual(['lo1'])
    expect(after.modules.m2?.started).toEqual(expect.any(String))
    // Finishing writes no further attempt.
    expect(after.attempts).toEqual(attempts)
    expect(screen.getByText('module page')).toBeInTheDocument()
  })

  it('records a wrong order as wrong', () => {
    openOutcome()
    for (const item of ITEMS) {
      if (item.kind === 'mcq') fireEvent.click(within(group(item)).getAllByRole('radio')[item.answer] as HTMLElement)
      if (item.kind === 'order') {
        for (const step of [...item.steps].reverse()) fireEvent.click(within(group(item)).getByRole('button', { name: step }))
      }
    }
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(loadState().attempts.map(a => a.correct)).toEqual([true, true, false])
    expect(screen.getByText('You scored 2 out of 3.')).toBeInTheDocument()
  })
})
