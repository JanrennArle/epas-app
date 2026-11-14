import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router'
import Assessment from '../src/routes/Assessment'
import { bankFor } from '../src/content/bank'
import { attemptsFor, loadState, setConsent } from '../src/lib/store'
import type { Attempt } from '../src/lib/store'

/**
 * Characterises the pre-test and post-test route as it stood before the
 * redesign (task 0.2). These tests describe today's behaviour and pass on
 * today's code, so that the restyle in Phase 4 cannot change what the
 * research instrument records, or what a student sees after submitting,
 * without a test saying so.
 *
 * The one place the redesign is meant to change behaviour on purpose is the
 * post-test with no pre-test on record: `screens/test-runner.md` replaces the
 * sitting with a locked card. The test that pins today's version of that is
 * marked below, and task 4.5 should rewrite it deliberately, not delete it.
 *
 * Rendered through a real router rather than by calling the component,
 * because the route remounting its form on a param change is the router's
 * own behaviour (see `tests/task-sheet.test.tsx`).
 */

const PRE_ITEMS = bankFor('m1', 'A')
const POST_ITEMS = bankFor('m1', 'B')

/**
 * The options a student picks on the Module 1 pre-test, by item id, chosen
 * by index rather than derived from the key, so a change to the key would
 * show up as a change in the recorded `correct` flags.
 */
const PRE_PICKS: Record<string, number> = {
  'b-m1-c1-a': 0,
  'b-m1-c2-a': 0,
  'b-m1-c3-a': 2,
}

/**
 * What those picks recorded on `master` at `aef242c`, minus `at` and
 * `runId`, which are a clock and a random id and are asserted separately.
 */
const PRE_RECORDED = [
  { itemId: 'b-m1-c1-a', moduleId: 'm1', competency: 'Explain the overview of Electronic Systems Servicing.', correct: true, context: 'pretest' },
  { itemId: 'b-m1-c2-a', moduleId: 'm1', competency: 'Discuss electronic components identification.', correct: false, context: 'pretest' },
  { itemId: 'b-m1-c3-a', moduleId: 'm1', competency: 'Demonstrate procedures in testing electronic components.', correct: true, context: 'pretest' },
]

function Go({ to }: { to: string }) {
  const navigate = useNavigate()
  return <button onClick={() => navigate(to)}>go to {to}</button>
}

function openTest(path: string, goTo: string[] = []) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/m/:moduleId/test/:phase" element={
          <>
            <Assessment />
            {goTo.map(p => <Go key={p} to={p} />)}
          </>
        } />
        <Route path="/m/:moduleId" element={<p>module page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

/** Picks option `index` of question number `questionNumber`. */
function pick(questionNumber: number, index: number) {
  const group = screen.getByRole('group', { name: `Question ${questionNumber}` })
  const radio = within(group).getAllByRole('radio')[index]
  if (!radio) throw new Error(`question ${questionNumber} has no option ${index}`)
  fireEvent.click(radio)
}

function sit(items: { id: string }[], picks: (id: string, n: number) => number) {
  items.forEach((item, n) => pick(n + 1, picks(item.id, n)))
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
}

function strip(a: Attempt) {
  const { at: _at, runId: _runId, ...rest } = a
  return rest
}

/**
 * The page's text, one text node per line. Not `textContent`, which glues
 * neighbouring elements together: "Pre-test complete" followed by a span
 * saying "Correct" reads "completeCorrect", where a word-boundary search for
 * "Correct" finds nothing. The first version of this check missed exactly
 * that mutation.
 */
function pageText(): string {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const parts: string[] = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) parts.push(n.textContent ?? '')
  return parts.join('\n')
}

/** Every inline style and class on the page, for the no-feedback check. */
function everyStyleAndClass(): string {
  return [...document.body.querySelectorAll('*')]
    .map(el => `${el.getAttribute('style') ?? ''} ${el.getAttribute('class') ?? ''}`)
    .join('\n')
}

describe('the pre-test route, as it is before the redesign', () => {
  beforeEach(() => {
    localStorage.clear()
    setConsent(undefined, true)
  })

  it('serves Module 1 form A in bank order, one question per item, four options each', () => {
    expect(PRE_ITEMS.map(i => i.id)).toEqual(Object.keys(PRE_PICKS))
    openTest('/m/m1/test/pre')

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Pre-test: ')
    PRE_ITEMS.forEach((item, n) => {
      const group = screen.getByRole('group', { name: `Question ${n + 1}` })
      expect(group).toHaveTextContent(item.stem)
      expect(within(group).getAllByRole('radio')).toHaveLength(4)
    })
    expect(screen.queryByRole('group', { name: `Question ${PRE_ITEMS.length + 1}` })).toBeNull()
    expect(screen.getByText(/You will not be told which answers were right\./)).toBeInTheDocument()
  })

  it('keeps Submit disabled until every question is answered', () => {
    openTest('/m/m1/test/pre')
    const waiting = screen.getByRole('button', { name: `Answer all ${PRE_ITEMS.length} to submit` })
    expect(waiting).toBeDisabled()

    PRE_ITEMS.slice(0, -1).forEach((item, n) => pick(n + 1, PRE_PICKS[item.id] ?? 0))
    expect(screen.getByRole('button', { name: `Answer all ${PRE_ITEMS.length} to submit` })).toBeDisabled()
    expect(loadState().attempts).toEqual([])

    pick(PRE_ITEMS.length, 0)
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled()
  })

  it('records one attempt per item, in bank order, under one shared run, and nothing else', () => {
    const before = loadState()
    openTest('/m/m1/test/pre')
    sit(PRE_ITEMS, id => PRE_PICKS[id] ?? 0)

    const after = loadState()
    expect(after.attempts.map(strip)).toEqual(PRE_RECORDED)

    const runIds = new Set(after.attempts.map(a => a.runId))
    expect(runIds.size).toBe(1)
    expect([...runIds][0]).toMatch(/^[0-9a-f]{16}$/)

    const stamps = new Set(after.attempts.map(a => a.at))
    expect(stamps.size).toBe(1)
    expect(Number.isNaN(Date.parse([...stamps][0] ?? ''))).toBe(false)

    // Nothing but the attempts moved: no outcome is completed, no sim or
    // survey or task record is written, and the participant is untouched.
    expect({ ...after, attempts: [] }).toEqual({ ...before, attempts: [] })
  })

  // Added by the Phase 0 review (0.4): removing the `written` ref from
  // Assessment.tsx passed every other test here. Two clicks landing in one
  // tick, before React re-renders the button away, both read the old state;
  // without the ref the sitting is written twice, as two runs.
  it('writes a sitting once even when Submit is clicked twice in one tick', () => {
    openTest('/m/m1/test/pre')
    PRE_ITEMS.forEach((item, n) => pick(n + 1, PRE_PICKS[item.id] ?? 0))
    const submit = screen.getByRole('button', { name: 'Submit' })
    act(() => {
      submit.click()
      submit.click()
    })
    const after = loadState().attempts
    expect(after).toHaveLength(PRE_ITEMS.length)
    expect(new Set(after.map(a => a.runId)).size).toBe(1)
  })

  it('shows the score line and the no-answers sentence, and no feedback of any kind', () => {
    openTest('/m/m1/test/pre')
    sit(PRE_ITEMS, id => PRE_PICKS[id] ?? 0)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Pre-test complete')
    expect(screen.getByRole('status')).toHaveTextContent('You answered 2 of 3 correctly.')
    expect(screen.getByText(/The answers are not shown, because you will sit a matching test/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to / })).toHaveAttribute('href', '/m/m1')

    const text = pageText()
    expect(text).not.toMatch(/\bCorrect\b/)
    expect(text).not.toMatch(/Not quite/i)
    expect(text).not.toMatch(/correct order/i)
    // No review of the sitting: no stem, no option and no control survives.
    for (const item of PRE_ITEMS) {
      expect(text).not.toContain(item.stem)
      for (const opt of item.options) expect(text).not.toContain(opt)
    }
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
    expect(screen.queryAllByRole('group')).toHaveLength(0)
    // The colours Quiz.tsx marks right and wrong with, and the safety red.
    const styles = everyStyleAndClass()
    expect(styles).not.toMatch(/--pass|--caution|--danger/)
  })

  it('remounts the form when the route moves from a finished pre-test to the post-test', () => {
    openTest('/m/m1/test/pre', ['/m/m1/test/post'])
    sit(PRE_ITEMS, id => PRE_PICKS[id] ?? 0)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Pre-test complete')

    fireEvent.click(screen.getByRole('button', { name: 'go to /m/m1/test/post' }))

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Post-test: ')
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getAllByRole('radio').filter(r => (r as HTMLInputElement).checked)).toHaveLength(0)
    expect(screen.getByRole('group', { name: 'Question 1' })).toHaveTextContent(POST_ITEMS[0]?.stem ?? '?')
    expect(loadState().attempts.filter(a => a.context === 'posttest')).toEqual([])
  })

  it('says so for an unknown phase or module, and mounts no question', () => {
    openTest('/m/m1/test/mid')
    expect(screen.getByText('That test does not exist.')).toBeInTheDocument()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })

  it('says so for a module that does not exist', () => {
    openTest('/m/m99/test/pre')
    expect(screen.getByText('That test does not exist.')).toBeInTheDocument()
  })
})

describe('the retake path, as it is before the redesign', () => {
  beforeEach(() => {
    localStorage.clear()
    setConsent(undefined, true)
  })

  it('shows no retake line on a first sitting', () => {
    openTest('/m/m1/test/pre')
    expect(screen.queryByText(/You have taken this before/)).toBeNull()
  })

  it('lets a taken test be sat again, warns that it replaces the result, and the new run supersedes', () => {
    const first = openTest('/m/m1/test/pre')
    sit(PRE_ITEMS, id => PRE_PICKS[id] ?? 0)
    const firstRun = loadState().attempts[0]?.runId
    first.unmount()

    openTest('/m/m1/test/pre')
    expect(screen.getByText('You have taken this before. Submitting again replaces your earlier result.')).toBeInTheDocument()
    // The second sitting starts blank: nothing of the first is preselected.
    expect(screen.getAllByRole('radio').filter(r => (r as HTMLInputElement).checked)).toHaveLength(0)

    // Every answer right this time.
    sit(PRE_ITEMS, id => PRE_ITEMS.find(i => i.id === id)?.answer ?? 0)
    expect(screen.getByRole('status')).toHaveTextContent('You answered 3 of 3 correctly.')

    const all = loadState().attempts
    // Both sittings are kept in the store; nothing is overwritten in place.
    expect(all).toHaveLength(PRE_ITEMS.length * 2)
    const secondRun = all[PRE_ITEMS.length]?.runId
    expect(secondRun).toBeDefined()
    expect(secondRun).not.toBe(firstRun)
    expect(all.slice(PRE_ITEMS.length).every(a => a.runId === secondRun)).toBe(true)

    // `attemptsFor` is what the gain reads: only the newest run.
    const newest = attemptsFor('m1', 'pretest')
    expect(newest.map(a => a.runId)).toEqual(PRE_ITEMS.map(() => secondRun))
    expect(newest.every(a => a.correct)).toBe(true)
  })
})

describe('the post-test route, as it is before the redesign', () => {
  beforeEach(() => {
    localStorage.clear()
    setConsent(undefined, true)
  })

  it('reports the gain against the pre-test after a post-test is submitted', () => {
    // Pre-test all wrong, post-test all right: every competency gained.
    const pre = openTest('/m/m1/test/pre')
    sit(PRE_ITEMS, id => ((PRE_ITEMS.find(i => i.id === id)?.answer ?? 0) + 1) % 4)
    pre.unmount()

    openTest('/m/m1/test/post')
    sit(POST_ITEMS, id => POST_ITEMS.find(i => i.id === id)?.answer ?? 0)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Post-test complete')
    expect(screen.getByRole('status')).toHaveTextContent('You answered 3 of 3 correctly.')
    expect(screen.getByText('Comparing this with your pre-test, 3 of the 3 competencies moved from wrong to right.')).toBeInTheDocument()
    expect(screen.queryByText(/The answers are not shown/)).toBeNull()

    const post = loadState().attempts.filter(a => a.context === 'posttest')
    expect(post.map(a => a.itemId)).toEqual(POST_ITEMS.map(i => i.id))
    expect(new Set(post.map(a => a.runId)).size).toBe(1)
    expect(post.every(a => a.correct)).toBe(true)
  })

  it('says none moved when the pre-test was already right', () => {
    const pre = openTest('/m/m1/test/pre')
    sit(PRE_ITEMS, id => PRE_ITEMS.find(i => i.id === id)?.answer ?? 0)
    pre.unmount()

    openTest('/m/m1/test/post')
    sit(POST_ITEMS, id => POST_ITEMS.find(i => i.id === id)?.answer ?? 0)
    expect(screen.getByText('Comparing this with your pre-test, none of the 3 competencies moved from wrong to right.')).toBeInTheDocument()
  })

  // TODAY'S BEHAVIOUR, WHICH THE REDESIGN CHANGES ON PURPOSE. `test-runner.md`
  // says a post-test with no pre-test on record shows a locked card and mounts
  // no question. Task 4.5 should rewrite this test to that, deliberately.
  it('mounts the post-test with no pre-test recorded, and says there is nothing to compare', () => {
    openTest('/m/m1/test/post')
    expect(screen.getAllByRole('group')).toHaveLength(POST_ITEMS.length)

    sit(POST_ITEMS, () => 0)
    expect(screen.getByText('There is no pre-test on this module to compare this with.')).toBeInTheDocument()
    expect(loadState().attempts.every(a => a.context === 'posttest')).toBe(true)
  })
})
