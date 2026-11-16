import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation, useRoutes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../src/App'
import { MODULES } from '../src/content'
import { bankFor } from '../src/content/bank'
import { SURVEY } from '../src/content/survey'
import { TASKS } from '../src/content/tasks'
import { moduleOutline } from '../src/lib/course'
import { loadState, markItemDone, markOutcomeComplete, recordAttempt, saveState, setConsent } from '../src/lib/store'
import type { Attempt } from '../src/lib/store'

/**
 * Task 3.3: the Home screen, through the app's real route table (the gate and the
 * shell are in the picture, as they are for a student). What the screen says is
 * decided in `homeView` and held in tests/home.test.ts; this holds what only the
 * screen can get wrong: one primary button, the words agreeing with the scale,
 * the rows going where they say, and the way to hand the device on.
 */

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

let here = ''
function AppRoutes() {
  here = useLocation().pathname
  return useRoutes(routes)
}
function renderHome() {
  return render(<MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter>)
}

function attempt(moduleId: string, context: 'pretest' | 'posttest'): Attempt {
  return { itemId: `${moduleId}-${context}`, moduleId, competency: 'C', correct: true, at: '2026-01-01T00:00:00.000Z', context, runId: 'r' }
}
const takePre = (id: string) => recordAttempt(attempt(id, 'pretest'))
const takePost = (id: string) => recordAttempt(attempt(id, 'posttest'))

const outline = (i: number) => moduleOutline(MODULES[i]!, TASKS, bankFor(MODULES[i]!.id, 'A').length)
const readings = (i: number) => outline(i).flatMap(s => s.items).filter(x => x.kind === 'reading' || x.kind === 'lab')

beforeEach(() => {
  localStorage.clear()
  setConsent(undefined, false)
  here = ''
})

describe('Home', () => {
  it('first run: "Start your course", one primary button, Start, to the Module 1 pre-test', () => {
    renderHome()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Start your course')
    const primary = document.querySelectorAll('.btn--primary')
    expect(primary).toHaveLength(1)
    expect(primary[0]!.textContent).toBe('Start')
    expect(primary[0]!.getAttribute('href')).toBe('/m/m1/test/pre')
    expect(screen.getByText(/^Next • Test • \d+ questions$/)).toBeTruthy()
    expect(document.querySelectorAll('main')).toHaveLength(1)
  })

  it('has nine module rows in order, each to its module, and says how many are started', () => {
    renderHome()
    const rows = within(screen.getByRole('list')).getAllByRole('link')
    expect(rows).toHaveLength(MODULES.length)
    rows.forEach((a, i) => expect(a.getAttribute('href')).toBe(`/m/${MODULES[i]!.id}`))
    expect(screen.getByText(`0 of ${MODULES.length} started`)).toBeTruthy()
  })

  it('after the pre-test and one reading: 2 items done, and Continue opens the next item', () => {
    takePre('m1')
    const first = readings(0)[0]!
    markItemDone('m1', first.key)
    renderHome()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Pick up where you left off')
    const bar = screen.getByRole('progressbar')
    expect(bar.getAttribute('aria-valuenow')).toBe('2')
    expect(screen.getByText(/^2 of \d+ items done/)).toBeTruthy()
    const primary = document.querySelectorAll('.btn--primary')
    expect(primary).toHaveLength(1)
    expect(primary[0]!.textContent).toBe('Continue')
    // The second item of module 1, in outline order, whatever kind it is.
    expect(primary[0]!.getAttribute('href')).toBe(outline(0).flatMap(s => s.items)[2]!.route)
  })

  it('the lead card agrees with itself: valuenow, valuemax, long ticks and the words', () => {
    takePre('m1')
    markItemDone('m1', readings(0)[0]!.key)
    markItemDone('m1', readings(0)[1]!.key)
    renderHome()
    const bar = screen.getByRole('progressbar', { name: 'Module 1 progress' })
    const ticks = bar.querySelectorAll('i')
    const long = bar.querySelectorAll('i.d')
    expect(Number(bar.getAttribute('aria-valuemax'))).toBe(ticks.length)
    expect(Number(bar.getAttribute('aria-valuenow'))).toBe(long.length)
    expect(long.length).toBe(3)
    expect(screen.getByText(new RegExp(`^3 of ${ticks.length} items done`))).toBeTruthy()
  })

  it('every row scale has one tick per counted item and one long tick per item done', () => {
    takePre('m1')
    markItemDone('m1', readings(0)[0]!.key)
    renderHome()
    const rows = within(screen.getByRole('list')).getAllByRole('link')
    rows.forEach((a, i) => {
      const counted = outline(i).flatMap(s => s.items).filter(x => x.counts).length
      const scale = a.querySelector('.scale')!
      expect(scale.querySelectorAll('i')).toHaveLength(counted)
      expect(scale.querySelectorAll('i.d')).toHaveLength(i === 0 ? 2 : 0)
      expect(scale.querySelectorAll('i.c')).toHaveLength(i === 0 ? 1 : 0)
      expect(scale.getAttribute('aria-hidden')).toBe('true')
    })
  })

  it('old progress and no pre-test: the Next box names the pre-test and the button says so', () => {
    markOutcomeComplete('m1', MODULES[0]!.outcomes[0]!.id)
    renderHome()
    expect(screen.getByText('Pre-test')).toBeTruthy()
    const primary = document.querySelectorAll('.btn--primary')
    expect(primary).toHaveLength(1)
    expect(primary[0]!.textContent).toBe('Take the pre-test')
  })

  it('between modules: the card is the next module, Not started, with Start', () => {
    takePre('m1')
    MODULES[0]!.outcomes.forEach(o => markOutcomeComplete('m1', o.id))
    for (const x of readings(0)) markItemDone('m1', x.key)
    takePost('m1')
    renderHome()
    const card = screen.getByLabelText('Continue')
    expect(within(card).getByRole('heading', { level: 2 }).textContent).toBe(MODULES[1]!.title)
    expect(within(card).getByText(/^Not started/)).toBeTruthy()
    expect(document.querySelectorAll('.btn--primary')).toHaveLength(1)
    expect(document.querySelector('.btn--primary')!.textContent).toBe('Start')
    expect(screen.getByText(`1 of ${MODULES.length} started`)).toBeTruthy()
  })

  it('everything complete: "Course complete", Evaluate the app, then See your progress once surveyed', () => {
    MODULES.forEach((m, i) => {
      takePre(m.id)
      m.outcomes.forEach(o => markOutcomeComplete(m.id, o.id))
      for (const x of readings(i)) markItemDone(m.id, x.key)
      takePost(m.id)
    })
    const first = renderHome()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Course complete')
    expect(screen.getByText(`All ${MODULES.length} modules complete`)).toBeTruthy()
    expect(document.querySelectorAll('.btn--primary')).toHaveLength(1)
    expect(document.querySelector('.btn--primary')!.textContent).toBe('Evaluate the app')
    expect(document.querySelector('.btn--primary')!.getAttribute('href')).toBe('/evaluate')
    const bar = screen.getByRole('progressbar')
    expect(bar.classList.contains('is-complete')).toBe(true)
    first.unmount()

    const s = loadState()
    s.survey = { respondent: 'student', ...Object.fromEntries(SURVEY.map(i => [i.id, 4])) }
    saveState(s)
    renderHome()
    expect(document.querySelector('.btn--primary')!.textContent).toBe('See your progress')
    expect(document.querySelector('.btn--primary')!.getAttribute('href')).toBe('/progress')
  })

  it('a row goes to its module page', () => {
    renderHome()
    const rows = within(screen.getByRole('list')).getAllByRole('link')
    act(() => { fireEvent.click(rows[2]!, { button: 0 }) })
    expect(here).toBe('/m/m3')
  })

  it('"Not you?" asks first, Cancel changes nothing, and the clear starts a new participant at consent', () => {
    takePre('m1')
    markItemDone('m1', readings(0)[0]!.key)
    const code = loadState().participant.code
    renderHome()
    expect(within(screen.getByRole('main')).getByText(code)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Not you?' }))
    expect(screen.getByText(/clears every answer/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(loadState().modules.m1).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Not you?' }))
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Clear and start a new participant' })) })
    expect(here).toBe('/consent')
    expect(loadState().modules.m1).toBeUndefined()
  })

  it('no em or en dash anywhere on the screen', () => {
    takePre('m1')
    renderHome()
    expect(document.body.textContent ?? '').not.toMatch(/[–—]/)
  })
})
