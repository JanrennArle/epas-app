import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate, useRoutes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../src/App'
import { MODULES } from '../src/content'
import { bankFor } from '../src/content/bank'
import { TASKS } from '../src/content/tasks'
import { moduleOutline, outcomeItems, type CourseItem } from '../src/lib/course'
import { loadState, markItemDone, recordAttempt, setConsent } from '../src/lib/store'
import type { Module } from '../src/lib/types'

/**
 * Task 4.1: the player frame, through the app's real route table (as
 * `tests/routes.test.tsx` and `tests/shell.test.tsx` do; a data router's navigation
 * does not land under jsdom, so this is `useRoutes` in a `MemoryRouter`).
 *
 * Modelled on `tests/task-sheet.test.tsx`, for the same reason: the router keeps the
 * player mounted when only the params change, and a player that seeded its item from
 * a param in a `useState` initialiser would show the first item under the second one's
 * address. Every move here runs inside one mounted router.
 */

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

// One shared probe for every simulation, so a lab's mount is a number and what it was
// passed can be read back.
const sims = vi.hoisted(() => ({
  requested: [] as string[],
  mounts: [] as { moduleId: string; config: unknown }[],
  unmounts: 0,
}))
vi.mock('../src/interactives/registry', async importOriginal => {
  const real = await importOriginal<typeof import('../src/interactives/registry')>()
  const { createElement, useEffect: useMountEffect } = await import('react')
  function SimProbe({ moduleId, config }: { moduleId: string; config?: unknown }) {
    useMountEffect(() => {
      sims.mounts.push({ moduleId, config })
      return () => { sims.unmounts += 1 }
    }, [])
    return createElement('p', null, 'simulation probe')
  }
  return {
    ...real,
    getSim: (id: string) => {
      sims.requested.push(id)
      return SimProbe
    },
  }
})

let here = ''
let goTo: (to: string) => void = () => {}
function AppRoutes() {
  here = useLocation().pathname
  const navigate = useNavigate()
  goTo = to => navigate(to)
  return useRoutes(routes)
}

function renderApp(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
}

function go(to: string) {
  act(() => { goTo(to) })
}

function mod(id: string): Module {
  const m = MODULES.find(x => x.id === id)
  if (!m) throw new Error(`no module ${id}`)
  return m
}

function items(m: Module): CourseItem[] {
  return moduleOutline(m, TASKS, bankFor(m.id, 'A').length).flatMap(s => s.items)
}

function find(m: Module, key: string): CourseItem {
  const i = items(m).find(x => x.key === key)
  if (!i) throw new Error(`no ${key}`)
  return i
}

function preTest(moduleId: string) {
  recordAttempt({ itemId: `${moduleId}-x`, moduleId, competency: 'c', correct: true, at: '2026-01-01T00:00:00.000Z', context: 'pretest', runId: 'run' })
}

function h1(): HTMLElement {
  const all = screen.getAllByRole('heading', { level: 1 })
  expect(all).toHaveLength(1)
  return all[0]!
}

/** The text of a legacy reading's first text block. */
function readingText(m: Module, key: string): string {
  const [outcomeId, itemId] = key.split('/')
  const o = m.outcomes.find(x => x.id === outcomeId)!
  const r = outcomeItems(o).find(i => i.id === itemId)
  if (!r || r.kind !== 'reading') throw new Error('no reading')
  const b = r.blocks.find(x => x.kind === 'text')
  if (!b || b.kind !== 'text') throw new Error('no text')
  return b.md
}

function outlineNav(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Module outline' })
}

/** The outline row marked current, by the address it links to. */
function currentRow(): string | null {
  const rows = within(outlineNav()).getAllByRole('link').filter(a => a.getAttribute('aria-current') === 'true')
  expect(rows.length).toBeLessThanOrEqual(1)
  return rows[0]?.getAttribute('href') ?? null
}

/**
 * Chooses the outline row that links to `route`, as a student would: below 1024 px only the
 * current item's section starts open, so its section is opened first when it is closed.
 */
function chooseRow(root: HTMLElement, route: string) {
  const link = root.querySelector<HTMLElement>(`a[href="${route}"]`)
  if (!link) throw new Error(`no row for ${route}`)
  const closed = link.closest<HTMLElement>('[hidden]')
  if (closed) fireEvent.click(root.querySelector<HTMLElement>(`[aria-controls="${closed.id}"]`)!)
  expect(link.closest('[hidden]')).toBeNull()
  fireEvent.click(link)
}

function stems(m: Module, outcomeId: string): string[] {
  return m.outcomes.find(o => o.id === outcomeId)!.quiz.map(q => q.stem)
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const m1 = mod('m1')
const m2 = mod('m2')

beforeEach(() => {
  sims.requested.length = 0
  sims.mounts.length = 0
  sims.unmounts = 0
  setConsent(undefined, false)
  document.body.className = ''
})

describe('changing item in one mounted router (player.md "Done when")', () => {
  it('a reading to another reading: body, h1 and current outline row are all the second item\'s', () => {
    preTest('m1')
    const a = find(m1, 'lo1/r1')
    const b = find(m1, 'lo2/r1')
    renderApp(a.route)
    expect(h1()).toHaveTextContent(a.title)
    expect(screen.getByText(readingText(m1, a.key))).toBeInTheDocument()
    expect(currentRow()).toBe(a.route)

    go(b.route)

    expect(here).toBe(b.route)
    expect(h1()).toHaveTextContent(b.title)
    expect(screen.getByText(readingText(m1, b.key))).toBeInTheDocument()
    expect(screen.queryByText(readingText(m1, a.key))).toBeNull()
    expect(currentRow()).toBe(b.route)
  })

  it('a quiz to another quiz: no answer, no question and no row of the first survives', () => {
    preTest('m2')
    const a = find(m2, 'lo1/quiz')
    const b = find(m2, 'lo2/quiz')
    renderApp(a.route)
    expect(screen.getByText(stems(m2, 'lo1')[0]!)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('radio')[0]!)
    expect(screen.getAllByRole('radio').some(r => (r as HTMLInputElement).checked)).toBe(true)

    // Through the outline row, as a student would. Every quiz is called "Practice quiz", so the row
    // is found by its address.
    chooseRow(outlineNav(), b.route)

    expect(here).toBe(b.route)
    expect(h1()).toHaveTextContent('Practice quiz')
    for (const s of stems(m2, 'lo1')) expect(screen.queryByText(s)).toBeNull()
    expect(screen.getByText(stems(m2, 'lo2')[0]!)).toBeInTheDocument()
    expect(screen.getAllByRole('radio').some(r => (r as HTMLInputElement).checked)).toBe(false)
    expect(currentRow()).toBe(b.route)
  })

  it('a lab to another lab: the second is a fresh mount, so no run of the first survives', () => {
    // Both are the multimeter, so without the key React would reuse the first lab's instance.
    preTest('m1')
    const a = find(m1, 'lo2/lab1')
    const b = find(m1, 'lo3/lab1')
    renderApp(a.route)
    expect(sims.mounts).toHaveLength(1)
    chooseRow(outlineNav(), b.route)
    expect(here).toBe(b.route)
    expect(h1()).toHaveTextContent(b.title)
    expect(sims.mounts).toHaveLength(2)
    expect(currentRow()).toBe(b.route)
  })

  it('choosing an outline row moves to that item, scrolls to the top and focuses its h1', () => {
    preTest('m1')
    const a = find(m1, 'lo1/r1')
    const b = find(m1, 'lo3/r1')
    renderApp(a.route)
    const scroll = vi.fn()
    window.scrollTo = scroll as unknown as typeof window.scrollTo
    chooseRow(outlineNav(), b.route)
    expect(here).toBe(b.route)
    expect(h1()).toHaveTextContent(b.title)
    expect(document.activeElement).toBe(h1())
    expect(scroll).toHaveBeenCalledWith(0, 0)
  })

  it('does not take focus on the first arrival', () => {
    preTest('m1')
    renderApp(find(m1, 'lo1/r1').route)
    expect(document.activeElement).not.toBe(h1())
  })
})

describe('a locked item', () => {
  it('a reading before the pre-test: the lock card, none of the item\'s text, no next action', () => {
    const a = find(m1, 'lo1/r1')
    renderApp(a.route)
    expect(h1()).toHaveTextContent(a.title)
    expect(screen.getByText('This opens after the pre-test')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Take the pre-test' })).toHaveAttribute('href', '/m/m1/test/pre')
    expect(screen.queryByText(readingText(m1, a.key))).toBeNull()
    expect(screen.queryByRole('link', { name: /Go to next item/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Mark lab as done/ })).toBeNull()
  })

  it('a lab before the pre-test is neither looked up nor mounted', () => {
    renderApp(find(m1, 'lo2/lab1').route)
    expect(screen.getByText('This opens after the pre-test')).toBeInTheDocument()
    expect(sims.requested).toEqual([])
    expect(sims.mounts).toEqual([])
  })

  it('moving from an open item to a locked one locks the body', () => {
    const a = find(m1, 'lo1/r1')
    markItemDone('m1', a.key)
    renderApp(a.route)
    expect(screen.getByText(readingText(m1, a.key))).toBeInTheDocument()
    go(find(m1, 'lo2/r1').route)
    expect(screen.getByText('This opens after the pre-test')).toBeInTheDocument()
    expect(screen.queryByText(readingText(m1, 'lo2/r1'))).toBeNull()
  })
})

describe('the next-item bar', () => {
  it('"Go to next item" on a reading records itemsDone for that key, changes nothing else, and moves on', () => {
    preTest('m1')
    const a = find(m1, 'lo1/r2')
    renderApp(a.route)
    const before = loadState()
    fireEvent.click(screen.getByRole('link', { name: /Go to next item/ }))
    const after = loadState()

    const done = after.modules.m1?.itemsDone ?? {}
    expect(Object.keys(done)).toEqual([a.key])
    const expected = structuredClone(before)
    expected.modules.m1 = { completedOutcomes: [], itemsDone: { [a.key]: done[a.key]! } }
    expect(after).toEqual(expected)
    expect(here).toBe(find(m1, 'lo1/quiz').route)
  })

  it('Previous only navigates', () => {
    preTest('m1')
    renderApp(find(m1, 'lo1/quiz').route)
    const before = JSON.stringify(loadState())
    fireEvent.click(screen.getByRole('link', { name: 'Previous item' }))
    expect(here).toBe(find(m1, 'lo1/r2').route)
    expect(JSON.stringify(loadState())).toBe(before)
  })

  it('no Previous on the first reading: it would lead back into the pre-test', () => {
    preTest('m1')
    renderApp(find(m1, 'lo1/r1').route)
    expect(screen.queryByRole('link', { name: 'Previous item' })).toBeNull()
  })

  it('"Mark lab as done" marks the lab, turns into "Go to next item" and does not remount the lab', () => {
    preTest('m1')
    const lab = find(m1, 'lo2/lab1')
    renderApp(lab.route)
    expect(sims.mounts).toHaveLength(1)
    const before = loadState()
    fireEvent.click(screen.getByRole('button', { name: 'Mark lab as done' }))
    const after = loadState()
    expect(Object.keys(after.modules.m1?.itemsDone ?? {})).toEqual([lab.key])
    const expected = structuredClone(before)
    expected.modules.m1 = { completedOutcomes: [], itemsDone: { [lab.key]: after.modules.m1!.itemsDone![lab.key]! } }
    expect(after).toEqual(expected)
    expect(here).toBe(lab.route)
    expect(screen.queryByRole('button', { name: 'Mark lab as done' })).toBeNull()
    expect(screen.getByRole('link', { name: /Go to next item/ })).toHaveAttribute('href', find(m1, 'lo2/quiz').route)
    expect(sims.mounts).toHaveLength(1)
  })

  // Added (4.7): "Mark lab as done" is a button and "Go to next item" a link, so the press
  // replaced the element focus was on and the keyboard fell to the page body.
  it('after "Mark lab as done", focus is on the "Go to next item" that replaced it', () => {
    preTest('m1')
    renderApp(find(m1, 'lo2/lab1').route)
    const mark = screen.getByRole('button', { name: 'Mark lab as done' })
    mark.focus()
    fireEvent.click(mark, { detail: 0 })
    expect(document.activeElement).toBe(screen.getByRole('link', { name: /Go to next item/ }))
  })

  it('the lab gets exactly the simId, config and moduleId of its block', () => {
    preTest('m1')
    renderApp(find(m1, 'lo3/lab1').route)
    const o = m1.outcomes.find(x => x.id === 'lo3')!
    const lab = outcomeItems(o).find(i => i.id === 'lab1')
    if (!lab || lab.kind !== 'lab') throw new Error('no lab')
    expect(sims.requested).toEqual([lab.simId])
    expect(sims.mounts).toEqual([{ moduleId: 'm1', config: lab.config }])
  })

  it('an unsubmitted quiz offers a quiet "Skip for now", which writes nothing', () => {
    preTest('m1')
    renderApp(find(m1, 'lo1/quiz').route)
    expect(screen.queryByRole('link', { name: /Go to next item/ })).toBeNull()
    const before = JSON.stringify(loadState())
    fireEvent.click(screen.getByRole('link', { name: 'Skip for now' }))
    expect(here).toBe(find(m1, 'lo2/r1').route)
    expect(JSON.stringify(loadState())).toBe(before)
  })

  /** Answers every question of an outcome's quiz with its key, then presses "Check answers". */
  function submitQuiz(m: Module, outcomeId: string) {
    for (const q of m.outcomes.find(o => o.id === outcomeId)!.quiz) {
      const g = screen.getByRole('group', { name: q.stem })
      if (q.kind === 'mcq') fireEvent.click(within(g).getAllByRole('radio')[q.answer]!)
      else if (q.kind === 'truefalse') fireEvent.click(within(g).getByRole('radio', { name: q.answer ? 'True' : 'False' }))
      else for (const s of q.steps) fireEvent.click(within(g).getByRole('button', { name: s }))
    }
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
  }

  it('a submitted quiz: "Go to next item" completes the outcome, writes no attempt, moves on and lands the tick', () => {
    preTest('m2')
    const quiz = find(m2, 'lo1/quiz')
    renderApp(quiz.route)
    expect(screen.queryByRole('link', { name: /Go to next item/ })).toBeNull()
    submitQuiz(m2, 'lo1')
    expect(screen.queryByRole('link', { name: 'Skip for now' })).toBeNull()
    const before = loadState()
    expect(before.modules.m2).toBeUndefined()

    fireEvent.click(screen.getByRole('link', { name: /Go to next item/ }), { detail: 1 })

    const after = loadState()
    expect(after.attempts).toEqual(before.attempts)
    expect(after.modules.m2?.completedOutcomes).toEqual(['lo1'])
    expect(after.modules.m2?.itemsDone).toBeUndefined()
    expect(here).toBe(find(m2, 'lo2/r1').route)
    expect(document.querySelectorAll('.scale i.land')).toHaveLength(1)
  })

  it('a submitted quiz left and opened again is a fresh quiz: no answers, "Skip for now", no finish', () => {
    preTest('m2')
    const quiz = find(m2, 'lo1/quiz')
    renderApp(quiz.route)
    submitQuiz(m2, 'lo1')
    expect(screen.getByRole('link', { name: /Go to next item/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Previous item' }))
    expect(here).not.toBe(quiz.route)
    go(quiz.route)

    expect(here).toBe(quiz.route)
    expect(screen.getByRole('button', { name: 'Check answers' })).toBeDisabled()
    expect(screen.queryByRole('link', { name: /Go to next item/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Skip for now' })).toBeInTheDocument()
    expect(loadState().modules.m2?.completedOutcomes ?? []).toEqual([])
  })

  it('a submitted quiz does not carry its finish into the next quiz', () => {
    preTest('m2')
    renderApp(find(m2, 'lo1/quiz').route)
    submitQuiz(m2, 'lo1')
    const b = find(m2, 'lo2/quiz')
    chooseRow(outlineNav(), b.route)
    expect(here).toBe(b.route)
    expect(screen.queryByRole('link', { name: /Go to next item/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Skip for now' })).toBeInTheDocument()
  })

  it('the player bar\'s count follows a lab marked in place', () => {
    preTest('m1')
    renderApp(find(m1, 'lo2/lab1').route)
    const bar = document.querySelector('.playerbar')!
    expect(bar.textContent).toMatch(/1 of \d+ items done/)
    fireEvent.click(screen.getByRole('button', { name: 'Mark lab as done' }))
    expect(bar.textContent).toMatch(/2 of \d+ items done/)
  })
})

describe('the outline drawer (below 1024 px)', () => {
  function open() {
    fireEvent.click(screen.getByRole('button', { name: 'Open the outline' }))
    return screen.getByRole('dialog', { name: 'Module outline' })
  }

  function focusables(dialog: HTMLElement): HTMLElement[] {
    return Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'))
      .filter(el => !el.closest('[hidden]'))
  }

  it('is not a dialog while closed', () => {
    preTest('m1')
    renderApp(find(m1, 'lo1/r1').route)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens as a modal dialog, moves focus to its close button and locks the page scroll', () => {
    preTest('m1')
    renderApp(find(m1, 'lo1/r1').route)
    const dialog = open()
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAttribute('id', 'outline')
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Hide the outline' }))
    expect(document.body.classList.contains('outline-open')).toBe(true)
  })

  it('traps focus: Tab from the last stop goes to the first, Shift+Tab from the first to the last', () => {
    preTest('m1')
    renderApp(find(m1, 'lo1/r1').route)
    const dialog = open()
    const stops = focusables(dialog)
    expect(stops.length).toBeGreaterThan(2)
    const first = stops[0]!
    const last = stops[stops.length - 1]!
    last.focus()
    fireEvent.keyDown(last, { key: 'Tab' })
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
  })

  it('pulls focus back in if it lands outside while open', () => {
    preTest('m1')
    renderApp(find(m1, 'lo1/r1').route)
    const dialog = open()
    act(() => { (document.querySelector('.brand') as HTMLElement).focus() })
    expect(dialog.contains(document.activeElement)).toBe(true)
  })

  it('Escape closes it, returns focus to the Outline button and releases the scroll', () => {
    preTest('m1')
    renderApp(find(m1, 'lo1/r1').route)
    const dialog = open()
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open the outline' }))
    expect(document.body.classList.contains('outline-open')).toBe(false)
  })

  it('the close button and the scrim close it too', () => {
    preTest('m1')
    renderApp(find(m1, 'lo1/r1').route)
    let dialog = open()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hide the outline' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    dialog = open()
    fireEvent.click(document.querySelector('.scrim')!)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.classList.contains('outline-open')).toBe(false)
  })

  it('choosing an item closes it and focuses the new item\'s h1', () => {
    preTest('m1')
    renderApp(find(m1, 'lo1/r1').route)
    const dialog = open()
    const b = find(m1, 'lo2/r1')
    chooseRow(dialog, b.route)
    expect(here).toBe(b.route)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.classList.contains('outline-open')).toBe(false)
    expect(document.activeElement).toBe(h1())
  })

  it('leaving the player releases the scroll lock', () => {
    preTest('m1')
    const view = renderApp(find(m1, 'lo1/r1').route)
    open()
    view.unmount()
    expect(document.body.classList.contains('outline-open')).toBe(false)
  })
})

describe('the outline itself', () => {
  it('names the module, shows the count and opens the current item\'s section', () => {
    preTest('m1')
    renderApp(find(m1, 'lo2/r1').route)
    const nav = outlineNav()
    expect(screen.getByRole('heading', { level: 2, name: m1.title })).toBeInTheDocument()
    const section = within(nav).getByRole('button', { name: new RegExp(esc(m1.outcomes[1]!.name ?? m1.outcomes[1]!.title)) })
    expect(section).toHaveAttribute('aria-expanded', 'true')
    // Below 1024 px the other sections start closed.
    const other = within(nav).getByRole('button', { name: new RegExp(esc(m1.outcomes[0]!.name ?? m1.outcomes[0]!.title)) })
    expect(other).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(other)
    expect(other).toHaveAttribute('aria-expanded', 'true')
  })

  it('a locked row is not a link and says why', () => {
    renderApp(find(m1, 'lo1/r1').route)
    const nav = outlineNav()
    const quizRoute = find(m1, 'lo1/quiz').route
    expect(nav.querySelector(`a[href="${quizRoute}"]`)).toBeNull()
    expect(within(nav).getAllByText('Opens after the pre-test').length).toBeGreaterThan(0)
  })
})

/** Every lab an outcome carries in the raw content, either shape, as the freeze test collects them. */
function pinnedLabs(o: unknown): string[] {
  type Loose = Record<string, unknown>
  const list = (v: unknown): Loose[] => (Array.isArray(v) ? (v as Loose[]) : [])
  const out: string[] = []
  for (const lesson of list((o as Loose).lessons)) {
    for (const b of list(lesson.blocks)) {
      if (b.kind === 'interactive') out.push(JSON.stringify({ simId: b.simId, config: b.config ?? null }))
    }
  }
  for (const i of list((o as Loose).items)) {
    if (i.kind === 'lab') out.push(JSON.stringify({ simId: i.simId, config: i.config ?? null }))
  }
  return out.sort()
}

describe('the lab item and its frame (task 4.3)', () => {
  it('every lab in the course gets the simId, config and moduleId of the pinned list', () => {
    let seen = 0
    for (const m of MODULES) {
      preTest(m.id)
      for (const o of m.outcomes) {
        const served: string[] = []
        for (const lab of items(m).filter(i => i.kind === 'lab' && i.outcomeId === o.id)) {
          sims.requested.length = 0
          sims.mounts.length = 0
          const { unmount } = renderApp(lab.route)
          expect(new Set(sims.requested).size, lab.route).toBe(1)
          expect(sims.mounts, lab.route).toHaveLength(1)
          expect(sims.mounts[0]!.moduleId, lab.route).toBe(m.id)
          served.push(JSON.stringify({ simId: sims.requested[0], config: sims.mounts[0]!.config ?? null }))
          unmount()
        }
        expect(served.sort(), `${m.id}/${o.id}`).toEqual(pinnedLabs(o))
        seen += served.length
      }
    }
    expect(seen).toBe(18)
  }, 60_000)

  it('frames the lab under its name, with the saved-on-this-device line under the frame', () => {
    preTest('m1')
    renderApp(find(m1, 'lo2/lab1').route)
    const frame = screen.getByRole('region', { name: 'Multimeter lab' })
    expect(frame).toHaveClass('lab-frame')
    expect(within(frame).getByText('simulation probe')).toBeInTheDocument()
    expect(within(frame).getByRole('button', { name: 'Full screen' })).toBeInTheDocument()
    const note = screen.getByText('Your work in this lab is saved on this device.')
    expect(frame.contains(note)).toBe(false)
    expect(frame.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('full screen and back is a class on the same mounted frame and never remounts the lab', () => {
    preTest('m1')
    const lab = find(m1, 'lo2/lab1')
    renderApp(lab.route)
    const frame = document.querySelector<HTMLElement>('.lab-frame')!
    expect(sims.mounts).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
    expect(document.querySelector('.lab-frame')).toBe(frame)
    expect(frame).toHaveClass('is-fullscreen')
    expect(document.body).toHaveClass('lab-fullscreen')
    expect(screen.queryByRole('button', { name: 'Full screen' })).toBeNull()
    const exit = screen.getByRole('button', { name: 'Exit full screen' })
    expect(sims.mounts).toHaveLength(1)
    expect(sims.unmounts).toBe(0)

    // Escape returns.
    fireEvent.keyDown(exit, { key: 'Escape' })
    expect(frame).not.toHaveClass('is-fullscreen')
    expect(document.body).not.toHaveClass('lab-fullscreen')

    // And so does the button.
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
    expect(frame).toHaveClass('is-fullscreen')
    fireEvent.click(screen.getByRole('button', { name: 'Exit full screen' }))
    expect(frame).not.toHaveClass('is-fullscreen')

    expect(document.querySelector('.lab-frame')).toBe(frame)
    expect(sims.mounts).toHaveLength(1)
    expect(sims.unmounts).toBe(0)
    expect(here).toBe(lab.route)
  })

  it('while full screen, focus that leaves the frame is brought back to it', () => {
    preTest('m1')
    renderApp(find(m1, 'lo2/lab1').route)
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
    const exit = screen.getByRole('button', { name: 'Exit full screen' })
    screen.getByRole('button', { name: 'Mark lab as done' }).focus()
    expect(document.activeElement).toBe(exit)
    fireEvent.click(exit)
    // Not once it is back in the page.
    const mark = screen.getByRole('button', { name: 'Mark lab as done' })
    mark.focus()
    expect(document.activeElement).toBe(mark)
  })

  it('full screen does not survive a move to another lab, and leaves no scroll lock behind', () => {
    preTest('m1')
    renderApp(find(m1, 'lo2/lab1').route)
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
    expect(document.body).toHaveClass('lab-fullscreen')
    go(find(m1, 'lo3/lab1').route)
    expect(sims.mounts).toHaveLength(2)
    expect(document.querySelector('.lab-frame')).not.toHaveClass('is-fullscreen')
    expect(document.body).not.toHaveClass('lab-fullscreen')
    expect(screen.getByRole('button', { name: 'Full screen' })).toBeInTheDocument()
  })
})
