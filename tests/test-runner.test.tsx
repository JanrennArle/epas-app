import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useRoutes } from 'react-router'
import { vi } from 'vitest'
import { routes } from '../src/App'
import Assessment from '../src/routes/Assessment'
import { MODULES } from '../src/content'
import { bankFor } from '../src/content/bank'
import { TASKS } from '../src/content/tasks'
import { moduleOutline } from '../src/lib/course'
import { attemptsFor, loadState, markItemDone, markOutcomeComplete, recordAttempt, setConsent } from '../src/lib/store'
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
 * sitting with a locked card. The test that pinned today's version of that is
 * marked below, and task 4.5 rewrote it deliberately.
 *
 * TASK 4.5 (test mode). `test-runner.md` also changes the screen's words and
 * adds a step, and every assertion that moved for that is marked "4.5" where it
 * stands. None of them is about what is served, graded or recorded:
 * - a Before state: the questions mount only after "Start the pre-test" (or
 *   post-test), so the sittings below press it first (`start()`);
 * - headings: "Module 1 pre-test" before, "Pre-test recorded" after (were
 *   "Pre-test: <module>" and "Pre-test complete");
 * - each question group is named "Question i of n" (was "Question i");
 * - Submit is named "Submit" while disabled too, beside "a of n answered" (was
 *   "Answer all n to submit");
 * - the way on after a first pre-test is "Start the first lesson" (was a back
 *   link to the module page);
 * - an unknown test shows the shell's not-found card (was "That test does not
 *   exist.").
 * The recorded attempts, the one run, the score line, the no-answers sentence,
 * the gain sentences, the retake rule and the no-feedback checks are unchanged.
 *
 * Rendered through a real router rather than by calling the component,
 * because the route remounting its form on a param change is the router's
 * own behaviour (see `tests/task-sheet.test.tsx`).
 */

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

const PRE_ITEMS = bankFor('m1', 'A')
const POST_ITEMS = bankFor('m1', 'B')

const M1 = MODULES.find(m => m.id === 'm1')!
const M1_OUTLINE = moduleOutline(M1, TASKS, PRE_ITEMS.length).flatMap(s => s.items)
const M1_FIRST_LESSON = M1_OUTLINE[1]!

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

/** 4.5: the Before state's one primary, which mounts the questions. */
function start() {
  fireEvent.click(screen.getByRole('button', { name: /^Start the (pre|post)-test$/ }))
}

/** 4.5: the group's name is "Question i of n" (it was "Question i"). */
function group(questionNumber: number) {
  return screen.getByRole('group', { name: new RegExp('^Question ' + questionNumber + ' of [0-9]+$') })
}

/** Picks option `index` of question number `questionNumber`. */
function pick(questionNumber: number, index: number) {
  const radio = within(group(questionNumber)).getAllByRole('radio')[index]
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

    // 4.5: the Before state's heading (was "Pre-test: <module>").
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Module 1 pre-test')
    expect(screen.getByText(/You will not be told which answers were right\./)).toBeInTheDocument()
    start()
    PRE_ITEMS.forEach((item, n) => {
      const g = group(n + 1)
      expect(g).toHaveTextContent(item.stem)
      expect(within(g).getAllByRole('radio')).toHaveLength(4)
    })
    expect(screen.queryByRole('group', { name: new RegExp('^Question ' + (PRE_ITEMS.length + 1) + ' of') })).toBeNull()
    expect(screen.getAllByRole('group')).toHaveLength(PRE_ITEMS.length)
  })

  it('keeps Submit disabled until every question is answered', () => {
    openTest('/m/m1/test/pre')
    start()
    // 4.5: "Submit" beside "a of n answered" (was "Answer all n to submit").
    const waiting = screen.getByRole('button', { name: 'Submit' })
    expect(waiting).toBeDisabled()
    expect(screen.getByText(`0 of ${PRE_ITEMS.length} answered`)).toBeInTheDocument()

    PRE_ITEMS.slice(0, -1).forEach((item, n) => pick(n + 1, PRE_PICKS[item.id] ?? 0))
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled()
    expect(screen.getByText(`${PRE_ITEMS.length - 1} of ${PRE_ITEMS.length} answered`)).toBeInTheDocument()
    expect(loadState().attempts).toEqual([])

    pick(PRE_ITEMS.length, 0)
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled()
  })

  it('records one attempt per item, in bank order, under one shared run, and nothing else', () => {
    const before = loadState()
    openTest('/m/m1/test/pre')
    start()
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
    start()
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
    start()
    sit(PRE_ITEMS, id => PRE_PICKS[id] ?? 0)

    // 4.5: "Pre-test recorded" (was "Pre-test complete").
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Pre-test recorded')
    expect(screen.getByRole('status')).toHaveTextContent('You answered 2 of 3 correctly.')
    expect(screen.getByText(/The answers are not shown, because you will sit a matching test/)).toBeInTheDocument()
    // 4.5: the way on is "Start the first lesson" (was a "Back to" link to the module page).
    expect(screen.getByRole('link', { name: /Start the first lesson/ })).toHaveAttribute('href', M1_FIRST_LESSON.route)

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
    start()
    sit(PRE_ITEMS, id => PRE_PICKS[id] ?? 0)
    // 4.5: "Pre-test recorded" (was "Pre-test complete").
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Pre-test recorded')

    fireEvent.click(screen.getByRole('button', { name: 'go to /m/m1/test/post' }))

    // 4.5: the post-test's Before state (was "Post-test: <module>" with the questions).
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Module 1 post-test')
    expect(screen.queryByRole('status')).toBeNull()
    start()
    expect(screen.getAllByRole('radio').filter(r => (r as HTMLInputElement).checked)).toHaveLength(0)
    expect(group(1)).toHaveTextContent(POST_ITEMS[0]?.stem ?? '?')
    expect(loadState().attempts.filter(a => a.context === 'posttest')).toEqual([])
  })

  // 4.5: the shell's not-found card (was "That test does not exist.").
  it('says so for an unknown phase or module, and mounts no question', () => {
    openTest('/m/m1/test/mid')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Not found')
    expect(screen.getByRole('link', { name: 'Back to the module page' })).toHaveAttribute('href', '/m/m1')
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: /^Start the/ })).toBeNull()
  })

  it('says so for a module that does not exist', () => {
    openTest('/m/m99/test/pre')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Not found')
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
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
    start()
    sit(PRE_ITEMS, id => PRE_PICKS[id] ?? 0)
    const firstRun = loadState().attempts[0]?.runId
    first.unmount()

    openTest('/m/m1/test/pre')
    expect(screen.getByText('You have taken this before. Submitting again replaces your earlier result.')).toBeInTheDocument()
    start()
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
    start()
    sit(PRE_ITEMS, id => ((PRE_ITEMS.find(i => i.id === id)?.answer ?? 0) + 1) % 4)
    pre.unmount()

    openTest('/m/m1/test/post')
    start()
    sit(POST_ITEMS, id => POST_ITEMS.find(i => i.id === id)?.answer ?? 0)

    // 4.5: "Post-test recorded" (was "Post-test complete").
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Post-test recorded')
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
    start()
    sit(PRE_ITEMS, id => PRE_ITEMS.find(i => i.id === id)?.answer ?? 0)
    pre.unmount()

    openTest('/m/m1/test/post')
    start()
    sit(POST_ITEMS, id => POST_ITEMS.find(i => i.id === id)?.answer ?? 0)
    expect(screen.getByText('Comparing this with your pre-test, none of the 3 competencies moved from wrong to right.')).toBeInTheDocument()
  })

  // REWRITTEN IN 4.5, ON PURPOSE. Until 4.5 a post-test with no pre-test on
  // record mounted its questions and, once submitted, said there was nothing to
  // compare. `test-runner.md` replaces that with a locked card: a post-test sat
  // before the pre-test is recorded with `ordered: false` and counts for nothing.
  it('locks the post-test with no pre-test recorded: a card to the pre-test, and no question mounts', () => {
    openTest('/m/m1/test/post')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Module 1 post-test')
    expect(screen.getByText('Take the pre-test first')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Take the pre-test' })).toHaveAttribute('href', '/m/m1/test/pre')
    expect(screen.queryAllByRole('group')).toHaveLength(0)
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: /^Start the/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull()
    for (const item of POST_ITEMS) expect(pageText()).not.toContain(item.stem)
    expect(loadState().attempts).toEqual([])
  })

  it('stays locked with an old post-test on record and still no pre-test', () => {
    recordAttempt({ itemId: 'b-m1-c1-b', moduleId: 'm1', competency: 'c', correct: true, at: '2026-01-01T00:00:00.000Z', context: 'posttest', runId: 'old' })
    openTest('/m/m1/test/post')
    expect(screen.getByText('Take the pre-test first')).toBeInTheDocument()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })
})

describe('4.5: the Before state and the unfinished-items warning', () => {
  beforeEach(() => {
    localStorage.clear()
    setConsent(undefined, true)
  })

  function preTaken() {
    recordAttempt({ itemId: 'b-m1-c1-a', moduleId: 'm1', competency: 'c', correct: true, at: '2026-01-01T00:00:00.000Z', context: 'pretest', runId: 'pre' })
  }

  const counted = M1_OUTLINE.filter(i => i.counts)

  it('mounts no question before Start, says what the test is, and writes nothing', () => {
    openTest('/m/m1/test/pre')
    expect(screen.getByText(`Test • ${PRE_ITEMS.length} questions`)).toBeInTheDocument()
    expect(screen.getByText(/There is no feedback\./)).toBeInTheDocument()
    expect(screen.getByText('The lessons in this module open when you submit it.')).toBeInTheDocument()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
    expect(screen.queryAllByRole('group')).toHaveLength(0)
    for (const item of PRE_ITEMS) expect(pageText()).not.toContain(item.stem)
    expect(screen.getByRole('link', { name: /Module 1/ })).toHaveAttribute('href', '/m/m1')
    start()
    expect(loadState().attempts).toEqual([])
  })

  it('warns on the post-test when items are left, and still lets it start', () => {
    preTaken()
    openTest('/m/m1/test/post')
    const left = counted.length - 2
    expect(screen.getByText(`You have ${left} of ${counted.length} items left in this module. You can still take the post-test now.`)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start the post-test' })).toBeEnabled()
    start()
    expect(screen.getAllByRole('group')).toHaveLength(POST_ITEMS.length)
  })

  it('does not warn when only the post-test is left', () => {
    preTaken()
    for (const i of counted) {
      if (i.kind === 'reading' || i.kind === 'lab') markItemDone('m1', i.key)
      if (i.kind === 'quiz' && i.outcomeId) markOutcomeComplete('m1', i.outcomeId)
    }
    openTest('/m/m1/test/post')
    expect(screen.queryByText(/items left in this module/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Start the post-test' })).toBeEnabled()
  })

  it('never warns on the pre-test', () => {
    openTest('/m/m1/test/pre')
    expect(screen.queryByText(/items left in this module/)).toBeNull()
  })

  it('draws nothing of the quiz while sitting: no feedback class, no right or wrong colour', () => {
    openTest('/m/m1/test/pre')
    start()
    PRE_ITEMS.forEach((item, n) => pick(n + 1, PRE_PICKS[item.id] ?? 0))
    const styles = everyStyleAndClass()
    expect(styles).not.toMatch(/--pass|--caution|--danger/)
    expect(styles).not.toMatch(/\b(quiz|feedback|is-key|is-wrong)\b/)
    expect(pageText()).not.toMatch(/\bCorrect\b|Not quite/)
  })

  it('lands the test\'s own tick on a pointer Submit, and only then', () => {
    const first = openTest('/m/m1/test/pre')
    start()
    PRE_ITEMS.forEach((item, n) => pick(n + 1, PRE_PICKS[item.id] ?? 0))
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }), { detail: 1 })
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuenow', '1')
    expect(bar).toHaveAttribute('aria-valuemax', String(counted.length))
    expect(bar.querySelectorAll('i.land')).toHaveLength(1)
    expect(bar.querySelector('i')?.classList.contains('land')).toBe(true)
    expect(screen.getByText(`1 of ${counted.length} items done`)).toBeInTheDocument()
    first.unmount()

    // A keyboard press (detail 0) records the same and lands nothing.
    openTest('/m/m1/test/pre')
    start()
    PRE_ITEMS.forEach((item, n) => pick(n + 1, PRE_PICKS[item.id] ?? 0))
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }), { detail: 0 })
    expect(screen.getByRole('progressbar').querySelectorAll('i.land')).toHaveLength(0)
  })

  it('after a pre-test sat again, leads back to the module rather than to the first lesson', () => {
    preTaken()
    openTest('/m/m1/test/pre')
    start()
    sit(PRE_ITEMS, id => PRE_PICKS[id] ?? 0)
    expect(screen.getByRole('link', { name: 'Back to the module' })).toHaveAttribute('href', '/m/m1')
    expect(screen.queryByRole('link', { name: /Start the first lesson/ })).toBeNull()
  })

  it('after a post-test, leads back to the module', () => {
    preTaken()
    openTest('/m/m1/test/post')
    start()
    sit(POST_ITEMS, () => 0)
    expect(screen.getByRole('link', { name: 'Back to the module' })).toHaveAttribute('href', '/m/m1')
  })
})

describe('4.5: test mode in the shell, and Leave', () => {
  let here = ''
  function AppRoutes() {
    here = useLocation().pathname
    return useRoutes(routes)
  }
  function renderApp(path: string) {
    return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
  }
  const testBar = () => document.querySelector('header.testbar')
  const tabs = () => screen.queryAllByRole('navigation', { name: 'Main' })

  beforeEach(() => {
    localStorage.clear()
    setConsent(undefined, true)
  })

  it('shows app chrome before Start, the test bar alone while sitting, and app chrome after Submit', () => {
    renderApp('/m/m1/test/pre')
    expect(testBar()).toBeNull()
    expect(tabs().length).toBeGreaterThan(0)

    start()
    expect(testBar()).toHaveTextContent('Module 1 pre-test')
    expect(within(testBar() as HTMLElement).getByRole('button', { name: 'Leave' })).toBeInTheDocument()
    expect(tabs()).toHaveLength(0)

    sit(PRE_ITEMS, id => PRE_PICKS[id] ?? 0)
    expect(testBar()).toBeNull()
    expect(tabs().length).toBeGreaterThan(0)
    expect(loadState().attempts).toHaveLength(PRE_ITEMS.length)
  })

  it('Leave asks first; "Keep going" closes the dialog and keeps every answer', () => {
    renderApp('/m/m1/test/pre')
    start()
    pick(1, 2)
    const leave = within(testBar() as HTMLElement).getByRole('button', { name: 'Leave' })
    leave.focus()
    fireEvent.click(leave)

    const dialog = screen.getByRole('alertdialog', { name: 'Leave the test?' })
    expect(dialog).toHaveTextContent('Your answers so far will not be saved.')
    const keep = within(dialog).getByRole('button', { name: 'Keep going' })
    expect(keep).toHaveFocus()
    expect(keep.className).toContain('btn--primary')
    expect(within(dialog).getByRole('button', { name: 'Leave' }).className).toContain('btn--secondary')

    fireEvent.click(keep)
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(leave).toHaveFocus()
    expect((within(group(1)).getAllByRole('radio')[2] as HTMLInputElement).checked).toBe(true)
    expect(testBar()).not.toBeNull()
    expect(here).toBe('/m/m1/test/pre')
  })

  it('Escape on the dialog is "Keep going"', () => {
    renderApp('/m/m1/test/pre')
    start()
    pick(1, 1)
    fireEvent.click(within(testBar() as HTMLElement).getByRole('button', { name: 'Leave' }))
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect((within(group(1)).getAllByRole('radio')[1] as HTMLInputElement).checked).toBe(true)
  })

  it('"Leave" in the dialog goes to the module page, records nothing and ends test mode', () => {
    renderApp('/m/m1/test/pre')
    start()
    PRE_ITEMS.forEach((item, n) => pick(n + 1, PRE_PICKS[item.id] ?? 0))
    fireEvent.click(within(testBar() as HTMLElement).getByRole('button', { name: 'Leave' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Leave' }))
    expect(here).toBe('/m/m1')
    expect(testBar()).toBeNull()
    expect(loadState().attempts).toEqual([])
    expect(document.body.classList.contains('dialog-open')).toBe(false)
  })

  it('keeps focus inside the dialog while it is open', () => {
    renderApp('/m/m1/test/pre')
    start()
    fireEvent.click(within(testBar() as HTMLElement).getByRole('button', { name: 'Leave' }))
    const dialog = screen.getByRole('alertdialog')
    const [keep, leave] = within(dialog).getAllByRole('button') as [HTMLElement, HTMLElement]
    expect(document.body.classList.contains('dialog-open')).toBe(true)
    leave.focus()
    fireEvent.keyDown(leave, { key: 'Tab' })
    expect(keep).toHaveFocus()
    fireEvent.keyDown(keep, { key: 'Tab', shiftKey: true })
    expect(leave).toHaveFocus()
    act(() => { group(1).querySelector('input')?.focus() })
    expect(keep).toHaveFocus()
  })

  it('the post-test with no pre-test shows its lock through the real route, in app chrome', () => {
    renderApp('/m/m1/test/post')
    expect(screen.getByText('Take the pre-test first')).toBeInTheDocument()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
    expect(testBar()).toBeNull()
  })

  it('after submit, the module page shows the lessons open without a reload', () => {
    renderApp('/m/m1/test/pre')
    start()
    sit(PRE_ITEMS, id => PRE_PICKS[id] ?? 0)
    fireEvent.click(screen.getByRole('link', { name: /Start the first lesson/ }))
    expect(here).toBe(M1_FIRST_LESSON.route)
    expect(screen.queryByText('This opens after the pre-test')).toBeNull()
  })
})

describe('4.5: the test screen is not the quiz', () => {
  const src = readFileSync(join(__dirname, '..', 'src', 'routes', 'Assessment.tsx'), 'utf8')

  it('imports nothing from Quiz.tsx and draws no quiz feedback class', () => {
    // Any module specifier naming the quiz: `from '...'`, a bare `import '...'` or `import(...)`.
    expect(src).not.toMatch(/['"][^'"]*\/(Quiz|QuizBody)(\.tsx?)?['"]/)
    // Class names only: the intro's own words ("There is no feedback.") are allowed.
    expect(src).not.toMatch(/QuizBody|feedback--|className="feedback|is-key|is-wrong|className="[^"]*\bquiz\b/)
  })

  it('BankItem still has no rationale', () => {
    const types = readFileSync(join(__dirname, '..', 'src', 'lib', 'types.ts'), 'utf8')
    const bankItem = /export interface BankItem \{([^}]*)\}/.exec(types)?.[1] ?? ''
    expect(bankItem).toContain('answer: number')
    expect(bankItem).not.toMatch(/rationale/)
  })
})
