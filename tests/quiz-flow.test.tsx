import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation, useRoutes } from 'react-router'
import { vi } from 'vitest'
import { routes } from '../src/App'
import { getModule } from '../src/content'
import { bankFor } from '../src/content/bank'
import { TASKS } from '../src/content/tasks'
import { moduleOutline } from '../src/lib/course'
import { loadState, recordAttempt, setConsent } from '../src/lib/store'
import type { Attempt } from '../src/lib/store'
import type { QuizItem } from '../src/lib/types'

/**
 * Characterises the formative quiz at the end of an outcome as it stood
 * before the redesign (task 0.2): what submitting records, what feedback it
 * shows, and that finishing it is what marks the outcome complete. These pass
 * on today's code, so the restyle in Phase 4 (`screens/player.md`, "Practice
 * quiz") cannot change any of it silently.
 *
 * Task 4.4 moved this suite, deliberately, from `LessonReader` (deleted) onto
 * the player's quiz route through the app's real route table, so the finish
 * that calls `markOutcomeComplete` is the real one: the next-item bar's "Go to
 * next item" once the quiz is submitted (design-system.md 7.5, "this is today's
 * 'Mark this outcome complete'"). What changed in the move, and why, is said at
 * each place. Nothing it holds was dropped:
 *
 * - The player needs the module's pre-test before it mounts a quiz, so one
 *   pre-test attempt is seeded first, and every attempt check reads what came
 *   after it (and checks the seed is still the only thing before it).
 * - The heading is the player's `h1` "Practice quiz", not the old `h2`.
 * - Finishing now goes to the next item, not to the module page (4.1).
 * - Right and wrong are marked by classes, not inline `var(...)`, so the colour
 *   checks read the class and the stylesheet rules behind it.
 * - A right answer's feedback starts with "Correct." (design-system.md 7.10:
 *   colour never carries the result alone). An option item's keyed rationale
 *   is authored to open with "Correct." already, so its line reads exactly as
 *   before; a true/false and an order line gain the word. It reveals nothing
 *   the outlined key did not already.
 *
 * Module 2's first outcome is used because its lessons embed no simulation,
 * which keeps WebGL and the lab chunks out of jsdom, and its quiz has both an
 * option item and an order item.
 */

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

const MODULE = getModule('m2')
const OUTCOME = MODULE?.outcomes.find(o => o.id === 'lo1')
const ITEMS: QuizItem[] = OUTCOME?.quiz ?? []

/** The item after an outcome's quiz in the course, where finishing it goes. */
function nextAfter(outcomeId: string): string {
  if (!MODULE) throw new Error('no m2')
  const all = moduleOutline(MODULE, TASKS, bankFor('m2', 'A').length).flatMap(s => s.items)
  const at = all.findIndex(i => i.key === `${outcomeId}/quiz`)
  const next = all[at + 1]
  if (at < 0 || !next) throw new Error(`no item after ${outcomeId}/quiz`)
  return next.route
}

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

/** The module's pre-test, so the player opens the quiz. */
const SEED: Attempt = {
  itemId: 'm2-seed', moduleId: 'm2', competency: 'c', correct: true,
  at: '2026-01-01T00:00:00.000Z', context: 'pretest', runId: 'seedrun',
}

let here = ''
function AppRoutes() {
  here = useLocation().pathname
  return useRoutes(routes)
}

function openQuiz(outcomeId: string) {
  return render(
    <MemoryRouter initialEntries={[`/m/m2/lo/${outcomeId}/quiz`]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

function openOutcome() {
  return openQuiz('lo1')
}

/** Attempts written since the seed, after checking the seed is still first and alone before them. */
function fresh(): Attempt[] {
  const all = loadState().attempts
  expect(all[0]).toEqual(SEED)
  return all.slice(1)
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

// ---------------------------------------------------------------------------
// The stylesheet behind the classes. Every rule whose selector names `cls`,
// in or out of a media query, read as one string of declarations.
// ---------------------------------------------------------------------------
const CSS = readFileSync(join(__dirname, '..', 'src', 'index.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
function rulesFor(cls: string): string {
  const out: string[] = []
  for (const m of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1] ?? ''
    if (new RegExp(`\\.${cls}(?![-\\w])`).test(selector)) out.push(m[2] ?? '')
  }
  expect(out.length, `no rule for .${cls}`).toBeGreaterThan(0)
  return out.join('\n')
}
function outlinedAsKey(label: Element | null): boolean {
  return label?.classList.contains('is-key') ?? false
}

describe('the formative quiz, as it is before the redesign', () => {
  beforeEach(() => {
    localStorage.clear()
    setConsent(undefined, true)
    recordAttempt(SEED)
  })

  it('is the outcome this suite expects', () => {
    expect(ITEMS.map(i => `${i.id}:${i.kind}`)).toEqual(['m2-lo1-q1:mcq', 'm2-lo1-q2:mcq', 'm2-lo1-q3:order'])
  })

  it('keeps "Check answers" disabled until every item is answered, and records nothing before it', () => {
    openOutcome()
    // Moved (4.4): the player's h1 and the practice line, where the old screen had an h2.
    expect(screen.getByRole('heading', { level: 1, name: 'Practice quiz' })).toBeInTheDocument()
    expect(screen.getByText('Practice. Check your answers, read the feedback, and try again if you want.')).toBeInTheDocument()
    const check = screen.getByRole('button', { name: 'Check answers' })
    expect(check).toBeDisabled()

    const first = ITEMS[0]
    if (!first) throw new Error('no items')
    fireEvent.click(within(group(first)).getAllByRole('radio')[0] as HTMLElement)
    expect(screen.getByRole('button', { name: 'Check answers' })).toBeDisabled()
    expect(fresh()).toEqual([])
  })

  it('records one formative attempt per item under one run on submit, and does not complete the outcome', () => {
    openOutcome()
    const before = loadState()
    answerAll()
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))

    const after = loadState()
    const written = fresh()
    expect(written.map(strip)).toEqual(RECORDED)
    for (const [n, a] of written.entries()) {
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
    expect(new Set(written.map(a => a.runId)).size).toBe(1)
    expect(new Set(written.map(a => a.at)).size).toBe(1)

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
    // Added (4.4): each feedback line, whole. The keyed rationale already opens with "Correct.",
    // so the right line is the rationale exactly, never with the word twice.
    const line = (item: QuizItem) => within(group(item)).getByRole('paragraph')?.textContent
    expect(line(q1)).toBe(q1.rationale[0])
    expect(line(q1)).toMatch(/^Correct\. /)
    expect(line(q2)).toBe(`Not quite. ${q2.rationale[0] ?? '?'}`)
    expect(line(q3)).toBe(`Correct. The correct order is: ${q3.steps.join(', ')}.`)
    // Wrong: "Not quite." and the rationale of the option the student chose.
    expect(group(q2)).toHaveTextContent(`Not quite. ${q2.rationale[0] ?? '?'}`)
    expect(group(q2)).not.toHaveTextContent('Correct.')
    // Order: the key, spelled out.
    expect(group(q3)).toHaveTextContent(`The correct order is: ${q3.steps.join(', ')}.`)

    // The keyed option is outlined in the pass colour on every option item.
    // Changed (4.4): by the `is-key` class, whose rules use --pass, rather than an inline style.
    for (const item of [q1, q2]) {
      const labels = within(group(item)).getAllByRole('radio').map(r => r.closest('label'))
      labels.forEach((label, i) => {
        expect(outlinedAsKey(label)).toBe(i === item.answer)
      })
    }
    expect(rulesFor('is-key')).toContain('var(--pass)')
    expect(rulesFor('is-key')).not.toMatch(/--caution|--danger/)

    // Answers are locked: every radio is disabled and the order pool is gone.
    expect(screen.getAllByRole('radio').every(r => (r as HTMLInputElement).disabled)).toBe(true)
    for (const step of q3.steps) expect(within(group(q3)).queryByRole('button', { name: step })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull()
    expect(within(group(q3)).queryByRole('button', { name: /^Remove/ })).toBeNull()
  })

  // Changed (4.4): finishing is the next-item bar's "Go to next item", offered only once the quiz
  // is submitted, and it goes on to the next item (4.1) where the old screen went to the module page.
  it('marks the outcome complete and goes on to the next item when finished', () => {
    openOutcome()
    // Before submit the bar offers only a quiet skip, never the finish.
    expect(screen.queryByRole('link', { name: /Go to next item/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Skip for now' })).toBeInTheDocument()
    answerAll()
    expect(screen.queryByRole('link', { name: /Go to next item/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
    const attempts = loadState().attempts
    expect(screen.queryByRole('link', { name: 'Skip for now' })).toBeNull()

    fireEvent.click(screen.getByRole('link', { name: /Go to next item/ }))

    const after = loadState()
    expect(after.modules.m2?.completedOutcomes).toEqual(['lo1'])
    expect(after.modules.m2?.started).toEqual(expect.any(String))
    // Finishing writes no further attempt.
    expect(after.attempts).toEqual(attempts)
    expect(here).toBe(nextAfter('lo1'))
  })

  it('"Skip for now" before submit writes nothing and completes nothing', () => {
    openOutcome()
    answerAll()
    const before = JSON.stringify(loadState())
    fireEvent.click(screen.getByRole('link', { name: 'Skip for now' }))
    expect(JSON.stringify(loadState())).toBe(before)
    expect(here).toBe(nextAfter('lo1'))
  })

  // Added by the Phase 0 review (0.4). Drawing the pool in the key's order,
  // or in its reverse, passed every other test here, and either one lets a
  // student score the order item by tapping top-down or bottom-up without
  // reading (CLAUDE.md, "An authored order is never neutral").
  it('draws the order pool neither in the key order nor in its reverse, before and after "Start over"', () => {
    openOutcome()
    const q3 = ITEMS[2]
    if (q3?.kind !== 'order') throw new Error('unexpected items')
    const pool = () => within(group(q3)).getAllByRole('button')
      .map(b => b.textContent ?? '')
      .filter(t => t !== 'Start over')
    const forwards = [...q3.steps]
    const backwards = [...q3.steps].reverse()

    expect([...pool()].sort()).toEqual([...forwards].sort())
    expect(pool()).not.toEqual(forwards)
    expect(pool()).not.toEqual(backwards)

    fireEvent.click(within(group(q3)).getByRole('button', { name: q3.steps[0] ?? '?' }))
    fireEvent.click(within(group(q3)).getByRole('button', { name: 'Start over' }))
    expect(pool()).toHaveLength(forwards.length)
    expect(pool()).not.toEqual(forwards)
    expect(pool()).not.toEqual(backwards)
  })

  // Added (4.4): the chosen order's "Remove" (design-system.md 7.10). A removed step goes back
  // to its own place in the pool's order, so the pool is always the one drawn on mount less what
  // is chosen, never a new order and never the key's.
  it('"Remove" takes one step out of the chosen order and puts it back where it was in the pool', () => {
    openOutcome()
    const q3 = ITEMS[2]
    if (q3?.kind !== 'order') throw new Error('unexpected items')
    const g = () => group(q3)
    const poolButtons = () => within(g()).getAllByRole('button')
      .map(b => b.textContent ?? '')
      .filter(t => t !== 'Start over' && t !== 'Remove')
    const drawn = poolButtons()
    const chosen = () => Array.from(g().querySelectorAll('ol.chosen > li:not(.slot)')).map(li => li.querySelector('span')?.textContent)

    const [s0, s1] = q3.steps
    if (!s0 || !s1) throw new Error('short order item')
    fireEvent.click(within(g()).getByRole('button', { name: s0 }))
    fireEvent.click(within(g()).getByRole('button', { name: s1 }))
    expect(chosen()).toEqual([s0, s1])
    expect(poolButtons()).toEqual(drawn.filter(s => s !== s0 && s !== s1))

    fireEvent.click(within(g()).getByRole('button', { name: `Remove ${s0}` }))
    expect(chosen()).toEqual([s1])
    expect(poolButtons()).toEqual(drawn.filter(s => s !== s1))
    expect(poolButtons()).not.toEqual([...q3.steps].filter(s => s !== s1))

    // What is recorded is the order left after the removal.
    for (const s of poolButtons()) fireEvent.click(within(g()).getByRole('button', { name: s }))
    for (const item of ITEMS) {
      if (item.kind === 'mcq') fireEvent.click(within(group(item)).getAllByRole('radio')[item.answer] as HTMLElement)
    }
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
    const expected = [s1, ...drawn.filter(s => s !== s1)]
    const right = expected.every((s, i) => s === q3.steps[i])
    expect(fresh().map(a => a.correct)).toEqual([true, true, right])
  })

  // Added by the Phase 0 review (0.4): colouring every feedback line in the
  // pass colour passed every other test here.
  // Changed (4.4): the colour is the feedback box's class, and the class's rules are read from
  // the stylesheet, so "caution, never danger" is still held, now at the rule.
  it('colours a wrong item\'s feedback in caution and a right item\'s in pass', () => {
    openOutcome()
    answerAll()
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
    const [q1, q2] = ITEMS
    if (q1?.kind !== 'mcq' || q2?.kind !== 'mcq') throw new Error('unexpected items')
    // The right line's own text is split by its bold "Correct." now, so it is found by its role.
    const right = within(group(q1)).getByRole('paragraph').closest('.feedback')
    expect(right).toHaveTextContent(q1.rationale[0] ?? '?')
    const wrong = within(group(q2)).getByText(/Not quite\./).closest('.feedback')
    expect(right?.classList.contains('feedback--pass')).toBe(true)
    expect(right?.classList.contains('feedback--caution')).toBe(false)
    expect(wrong?.classList.contains('feedback--caution')).toBe(true)
    expect(wrong?.classList.contains('feedback--pass')).toBe(false)
    expect(rulesFor('feedback--pass')).toContain('var(--pass)')
    expect(rulesFor('feedback--caution')).toContain('var(--caution)')
    expect(rulesFor('feedback--caution')).not.toMatch(/--danger|--pass\b/)
    // The student's own wrong choice is ringed in caution too, never in the safety red.
    const chosenWrong = within(group(q2)).getAllByRole('radio')[MCQ_PICKS['m2-lo1-q2'] ?? 0]?.closest('label')
    expect(chosenWrong?.classList.contains('is-wrong')).toBe(true)
    expect(rulesFor('is-wrong')).toContain('var(--caution)')
    expect(rulesFor('is-wrong')).not.toMatch(/--danger|--pass\b/)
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
    expect(fresh().map(a => a.correct)).toEqual([true, true, false])
    expect(screen.getByText('You scored 2 out of 3.')).toBeInTheDocument()
  })
})

/**
 * Added by the Phase 0 review (0.4). Module 2's first outcome holds no
 * true/false item, so that branch of `Quiz` was not characterised at all:
 * inverting which label it outlines passed every test above. Module 2's
 * second outcome holds one, and its lessons embed no simulation either.
 */
describe('a true/false item in the formative quiz, as it is before the redesign', () => {
  const TF_ITEMS: QuizItem[] = MODULE?.outcomes.find(o => o.id === 'lo2')?.quiz ?? []

  beforeEach(() => {
    localStorage.clear()
    setConsent(undefined, true)
    recordAttempt(SEED)
  })

  function openLo2() {
    return openQuiz('lo2')
  }

  /** Answers the option and order items right, and the true/false item with `tf`. */
  function answerWith(tf: 'True' | 'False') {
    for (const item of TF_ITEMS) {
      const g = screen.getByRole('group', { name: item.stem })
      if (item.kind === 'mcq') fireEvent.click(within(g).getAllByRole('radio')[item.answer] as HTMLElement)
      else if (item.kind === 'order') for (const step of item.steps) fireEvent.click(within(g).getByRole('button', { name: step }))
      else if (item.kind === 'truefalse') fireEvent.click(within(g).getByRole('radio', { name: tf }))
    }
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
  }

  it('is the outcome this block expects', () => {
    expect(TF_ITEMS.map(i => `${i.id}:${i.kind}`)).toEqual(['m2-lo2-q1:mcq', 'm2-lo2-q2:truefalse', 'm2-lo2-q3:order'])
    const tf = TF_ITEMS[1]
    expect(tf?.kind === 'truefalse' && tf.answer).toBe(true)
  })

  it('records a wrong true/false answer as wrong, says "Not quite.", and outlines the keyed label', () => {
    openLo2()
    answerWith('False')
    expect(fresh().map(a => [a.itemId, a.correct, a.context])).toEqual([
      ['m2-lo2-q1', true, 'formative'], ['m2-lo2-q2', false, 'formative'], ['m2-lo2-q3', true, 'formative'],
    ])
    const tf = TF_ITEMS[1]
    if (tf?.kind !== 'truefalse') throw new Error('unexpected items')
    const g = screen.getByRole('group', { name: tf.stem })
    expect(g).toHaveTextContent(`Not quite. ${tf.rationale}`)
    // Changed (4.4): the keyed label is outlined by its class, not an inline style.
    const outline = (name: string) => outlinedAsKey(within(g).getByRole('radio', { name }).closest('label'))
    expect(outline('True')).toBe(true)
    expect(outline('False')).toBe(false)
    expect(within(g).getAllByRole('radio').every(r => (r as HTMLInputElement).disabled)).toBe(true)
    expect(screen.getByText('You scored 2 out of 3.')).toBeInTheDocument()
  })

  it('records a right true/false answer as right, with the rationale and no "Not quite."', () => {
    openLo2()
    answerWith('True')
    expect(fresh().map(a => a.correct)).toEqual([true, true, true])
    const tf = TF_ITEMS[1]
    if (tf?.kind !== 'truefalse') throw new Error('unexpected items')
    const g = screen.getByRole('group', { name: tf.stem })
    expect(g).toHaveTextContent(tf.rationale)
    expect(g).not.toHaveTextContent('Not quite.')
    // Added (4.4): a right true/false answer says so in words; its rationale does not open with it.
    expect(within(g).getByRole('paragraph').textContent).toBe(`Correct. ${tf.rationale}`)
    expect(screen.getByText('You scored 3 out of 3.')).toBeInTheDocument()
  })
})

// Added (4.7, the Phase 4 review): where the keyboard is left after each press that removes the
// button it was on. Before this, "Check answers", a pool step, "Remove" and "Start over" each
// unmounted the pressed button and focus fell to the page body, so a keyboard user had to Tab
// from the top of the page after every step of an order item. Nothing here changes what is
// revealed, graded or recorded; the suite above holds that.
describe('the formative quiz keeps the keyboard where the student was', () => {
  beforeEach(() => {
    localStorage.clear()
    setConsent(undefined, true)
    recordAttempt(SEED)
  })

  const orderItem = () => {
    const q3 = ITEMS[2]
    if (q3?.kind !== 'order') throw new Error('unexpected items')
    return q3
  }
  const poolNames = () => within(group(orderItem())).getAllByRole('button')
    .map(b => b.textContent ?? '')
    .filter(t => t !== 'Start over' && t !== 'Remove')
  const press = (name: string) => {
    const b = within(group(orderItem())).getByRole('button', { name })
    b.focus()
    fireEvent.click(b)
  }

  it('after "Check answers", focus is on the score line', () => {
    openOutcome()
    answerAll()
    const check = screen.getByRole('button', { name: 'Check answers' })
    check.focus()
    fireEvent.click(check)
    expect(document.activeElement).toBe(screen.getByText('You scored 2 out of 3.'))
  })

  it('after a pool step is chosen, focus is on the step that took its place in the pool', () => {
    openOutcome()
    const drawn = poolNames()
    const [first, second] = drawn
    if (!first || !second) throw new Error('short pool')
    press(first)
    expect(document.activeElement?.textContent).toBe(second)
    // The last step in the pool: focus moves back one.
    const rest = poolNames()
    const last = rest[rest.length - 1]
    const before = rest[rest.length - 2]
    if (!last || !before) throw new Error('short pool')
    press(last)
    expect(document.activeElement?.textContent).toBe(before)
  })

  it('after the last pool step is chosen, focus is on that step\'s "Remove"', () => {
    openOutcome()
    for (const s of poolNames()) press(s)
    const chosen = Array.from(group(orderItem()).querySelectorAll('ol.chosen > li:not(.slot) > span')).map(s => s.textContent)
    expect(document.activeElement).toBe(within(group(orderItem())).getByRole('button', { name: `Remove ${chosen[chosen.length - 1]}` }))
  })

  it('after "Remove", focus is on the next chosen step\'s "Remove", or the pool when none is left', () => {
    openOutcome()
    const [a, b] = poolNames()
    if (!a || !b) throw new Error('short pool')
    press(a)
    press(b)
    press(`Remove ${a}`)
    expect(document.activeElement).toBe(within(group(orderItem())).getByRole('button', { name: `Remove ${b}` }))
    press(`Remove ${b}`)
    expect(document.activeElement?.textContent).toBe(poolNames()[0])
  })

  it('after "Start over", focus is on the first step of the pool', () => {
    openOutcome()
    const [a] = poolNames()
    if (!a) throw new Error('short pool')
    press(a)
    press('Start over')
    expect(document.activeElement?.textContent).toBe(poolNames()[0])
  })
})
