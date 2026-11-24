import { act, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate, useRoutes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../src/App'
import { MODULES } from '../src/content'
import { bankFor } from '../src/content/bank'
import { TASKS } from '../src/content/tasks'
import { moduleOutline, outcomeItems, type CourseItem } from '../src/lib/course'
import { markItemDone, recordAttempt, setConsent, loadState } from '../src/lib/store'
import type { Module } from '../src/lib/types'

/**
 * Task 3.2: the player routes and the outcome redirect, walked through the
 * app's real route table (as `tests/shell.test.tsx` does, and for the same
 * reason: a data router's navigation does not land under jsdom).
 *
 * The player is a placeholder until 4.1, but three things about it are held
 * here already because they are the traps CLAUDE.md names: the item is looked
 * up from the params on every render and its body is keyed by the item, so a
 * mounted router moving between items cannot carry one item's state into the
 * next; a locked item mounts nothing of itself, so a deep link cannot read a
 * lesson or run a lab before the pre-test; and an outcome route can never
 * serve a bench task or a test.
 */

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

// Every simulation is replaced by one shared probe, so a lab's mount is a number and what it was
// passed can be read back. One component type for every `simId`: the keying test below only means
// something if two different labs would otherwise be the same element in the same place.
const sims = vi.hoisted(() => ({
  requested: [] as string[],
  mounts: [] as { moduleId: string; config: unknown }[],
}))
vi.mock('../src/interactives/registry', async importOriginal => {
  const real = await importOriginal<typeof import('../src/interactives/registry')>()
  const { createElement, useEffect: useMountEffect } = await import('react')
  function SimProbe({ moduleId, config }: { moduleId: string; config?: unknown }) {
    // Empty deps on purpose: a reused instance does not count again.
    useMountEffect(() => { sims.mounts.push({ moduleId, config }) }, [])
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
let goTo: (to: string | number) => void = () => {}
function AppRoutes() {
  here = useLocation().pathname
  const navigate = useNavigate()
  goTo = to => (typeof to === 'number' ? navigate(to) : navigate(to))
  return useRoutes(routes)
}

function renderApp(entries: string[], index = entries.length - 1) {
  return render(<MemoryRouter initialEntries={entries} initialIndex={index}><AppRoutes /></MemoryRouter>)
}

function go(to: string | number) {
  act(() => { goTo(to) })
}

function mod(id: string): Module {
  const m = MODULES.find(x => x.id === id)
  if (!m) throw new Error(`no module ${id}`)
  return m
}

function outline(m: Module) {
  return moduleOutline(m, TASKS, bankFor(m.id, 'A').length)
}

function items(m: Module): CourseItem[] {
  return outline(m).flatMap(s => s.items)
}

function preTest(moduleId: string) {
  recordAttempt({ itemId: `${moduleId}-x`, moduleId, competency: 'c', correct: true, at: '2026-01-01T00:00:00.000Z', context: 'pretest', runId: 'run' })
}

function h1(): string {
  const all = screen.getAllByRole('heading', { level: 1 })
  expect(all).toHaveLength(1)
  return all[0]!.textContent ?? ''
}

const NOT_FOUND = 'Not found'
/** The player's not-found card, and the catch-all route's heading: neither is a resolved item. */
const MISSING = [NOT_FOUND, 'Not built yet']

/** A module with at least two labs, and its first two lab items. */
const labModule = MODULES.find(m => items(m).filter(i => i.kind === 'lab').length >= 2)!
const [labA, labB] = items(labModule).filter(i => i.kind === 'lab') as [CourseItem, CourseItem]

/** The first text block of an outcome's first reading: text a locked deep link must never show. */
function firstText(m: Module, outcomeIndex: number): { route: string; text: string } {
  const o = m.outcomes[outcomeIndex]!
  const reading = outcomeItems(o).find(i => i.kind === 'reading')
  if (!reading || reading.kind !== 'reading') throw new Error('no reading')
  const block = reading.blocks.find(b => b.kind === 'text')
  if (!block || block.kind !== 'text') throw new Error('no text block')
  return { route: `/m/${m.id}/lo/${o.id}/${reading.id}`, text: block.md }
}

beforeEach(() => {
  sims.requested.length = 0
  sims.mounts.length = 0
  setConsent(undefined, false)
})

describe('/m/:moduleId/lo/:outcomeId redirects to an item', () => {
  it('lands on the outcome\'s first item on fresh data', () => {
    const m = mod('m1')
    const o = m.outcomes[0]!
    renderApp([`/m/m1/lo/${o.id}`])
    const first = outcomeItems(o)[0]?.id
    expect(first).toBeTruthy()
    expect(here).toBe(`/m/m1/lo/${o.id}/${first}`)
  })

  it('lands on the first item of that outcome that is not done', () => {
    const m = mod('m1')
    const o = m.outcomes[0]!
    const own = items(m).filter(i => i.outcomeId === o.id)
    expect(own.length).toBeGreaterThan(1)
    preTest('m1')
    markItemDone('m1', own[0]!.key)
    renderApp([`/m/m1/lo/${o.id}`])
    expect(here).toBe(own[1]!.route)
  })

  it('replaces the history entry, so Back does not bounce into the redirect again', () => {
    renderApp(['/progress', '/m/m1/lo/lo1'])
    expect(here).toMatch(/^\/m\/m1\/lo\/lo1\/[^/]+$/)
    go(-1)
    expect(here).toBe('/progress')
  })

  it('works for every outcome of every module, landing inside that outcome on a player item', () => {
    for (const m of MODULES) {
      for (const o of m.outcomes) {
        const view = renderApp([`/m/${m.id}/lo/${o.id}`])
        expect(here.startsWith(`/m/${m.id}/lo/${o.id}/`), `${m.id}/${o.id} went to ${here}`).toBe(true)
        expect(MISSING).not.toContain(h1())
        view.unmount()
      }
    }
  }, 30_000)

  it('shows the not-found card, not a redirect, for an unknown outcome or module', () => {
    for (const path of ['/m/m1/lo/nope', '/m/m1/lo/start', '/m/m1/lo/finish', '/m/m1/lo/task', '/m/zz/lo/lo1']) {
      const view = renderApp([path])
      expect(here, path).toBe(path)
      expect(h1(), path).toBe(NOT_FOUND)
      view.unmount()
    }
  })
})

describe('the player routes', () => {
  it('every reading, lab, quiz and bench task the outline names has a route that resolves', () => {
    preTest('m1')
    for (const m of MODULES) {
      for (const i of items(m).filter(x => x.kind !== 'pretest' && x.kind !== 'posttest')) {
        const view = renderApp([i.route])
        expect(here, i.key).toBe(i.route)
        expect(MISSING, `${m.id} ${i.key}`).not.toContain(h1())
        view.unmount()
      }
    }
    // Every item of all nine modules, each with the module's outline beside it since 4.1:
    // slower than the default 5 s when the whole suite runs in parallel.
  }, 30_000)

  it('names the item in its heading', () => {
    preTest('m1')
    const reading = items(mod('m1')).find(i => i.kind === 'reading')!
    renderApp([reading.route])
    expect(h1()).toBe(reading.title)
    // The outline beside it prints every row's meta too (task 4.1), so the item's own line is read.
    expect(document.querySelector('.item-meta')).toHaveTextContent(reading.meta)
  })

  it('renders a reading\'s text once the pre-test is in', () => {
    preTest('m1')
    const { route, text } = firstText(mod('m1'), 0)
    renderApp([route])
    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('passes a lab exactly the simId, config and moduleId of its interactive block', () => {
    preTest(labModule.id)
    renderApp([labA.route])
    const o = labModule.outcomes.find(x => x.id === labA.outcomeId)!
    const lab = outcomeItems(o).find(i => `${o.id}/${i.id}` === labA.key)
    if (!lab || lab.kind !== 'lab') throw new Error('no lab')
    expect(sims.requested).toEqual([lab.simId])
    expect(sims.mounts).toEqual([{ moduleId: labModule.id, config: lab.config }])
  })

  it('renders the practice quiz on the quiz route', () => {
    preTest('m2')
    renderApp(['/m/m2/lo/lo1/quiz'])
    expect(h1()).toBe('Practice quiz')
    expect(screen.getByRole('button', { name: 'Check answers' })).toBeInTheDocument()
  })

  it('renders a bench task sheet in the task\'s home module', () => {
    const t1 = TASKS.find(t => t.id === 't1')!
    const home = t1.modules[t1.modules.length - 1]!
    renderApp([`/m/${home}/task/t1`])
    expect(h1()).toBe(t1.title)
  })

  it('shows the not-found card, with a link to the module page, for an unknown item', () => {
    renderApp(['/m/m1/lo/lo1/nope'])
    expect(h1()).toBe(NOT_FOUND)
    expect(screen.getByRole('link', { name: 'Back to the module page' })).toHaveAttribute('href', '/m/m1')
  })

  it('shows the not-found card for an unknown module, with a link home', () => {
    renderApp(['/m/zz/lo/lo1/r1'])
    expect(h1()).toBe(NOT_FOUND)
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
  })

  it('never serves a bench task or a test through an outcome route', () => {
    const t1 = TASKS.find(t => t.id === 't1')!
    const home = t1.modules[t1.modules.length - 1]!
    preTest(home)
    for (const path of [`/m/${home}/lo/task/t1`, `/m/${home}/lo/start/pre`, `/m/${home}/lo/finish/post`]) {
      const view = renderApp([path])
      expect(h1(), path).toBe(NOT_FOUND)
      view.unmount()
    }
  })

  it('serves a bench task only in its home module', () => {
    const t1 = TASKS.find(t => t.id === 't1')!
    expect(t1.modules.length).toBeGreaterThan(1)
    renderApp([`/m/${t1.modules[0]}/task/t1`])
    expect(h1()).toBe(NOT_FOUND)
  })
})

describe('a locked item mounts nothing of itself', () => {
  it('a reading before the pre-test shows the lock card and none of its text', () => {
    const { route, text } = firstText(mod('m1'), 0)
    renderApp([route])
    expect(screen.getByText('This opens after the pre-test')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Take the pre-test' })).toHaveAttribute('href', '/m/m1/test/pre')
    expect(screen.queryByText(text)).toBeNull()
  })

  it('a lab before the pre-test is never mounted, nor even looked up', () => {
    renderApp([labA.route])
    expect(screen.getByText('This opens after the pre-test')).toBeInTheDocument()
    expect(sims.requested).toEqual([])
    expect(sims.mounts).toEqual([])
  })

  it('a quiz before the pre-test shows no question', () => {
    renderApp(['/m/m2/lo/lo1/quiz'])
    expect(screen.getByText('This opens after the pre-test')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Check answers' })).toBeNull()
    expect(screen.queryAllByRole('radio')).toEqual([])
  })

  it('a done item stays open without the pre-test', () => {
    const { route, text } = firstText(mod('m1'), 0)
    const key = route.replace('/m/m1/lo/', '')
    markItemDone('m1', key)
    renderApp([route])
    expect(screen.queryByText('This opens after the pre-test')).toBeNull()
    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('a bench task is never locked', () => {
    const t1 = TASKS.find(t => t.id === 't1')!
    renderApp([`/m/${t1.modules[t1.modules.length - 1]}/task/t1`])
    expect(h1()).toBe(t1.title)
    expect(screen.queryByText('This opens after the pre-test')).toBeNull()
  })
})

describe('moving between items in one mounted router', () => {
  it('remounts the body: a lab\'s state never survives into the next lab', () => {
    preTest(labModule.id)
    renderApp([labA.route])
    expect(sims.mounts).toHaveLength(1)
    go(labB.route)
    expect(here).toBe(labB.route)
    expect(h1()).toBe(labB.title)
    expect(sims.mounts).toHaveLength(2)
  })

  it('shows the second item\'s text and heading, not the first\'s', () => {
    preTest('m1')
    const a = firstText(mod('m1'), 0)
    const b = firstText(mod('m1'), 1)
    renderApp([a.route])
    go(b.route)
    expect(screen.getByText(b.text)).toBeInTheDocument()
    expect(screen.queryByText(a.text)).toBeNull()
  })

  it('locks the second item when it is locked, after an open first one', () => {
    const a = firstText(mod('m1'), 0)
    const b = firstText(mod('m1'), 1)
    markItemDone('m1', a.route.replace('/m/m1/lo/', ''))
    renderApp([a.route])
    expect(screen.getByText(a.text)).toBeInTheDocument()
    go(b.route)
    expect(screen.getByText('This opens after the pre-test')).toBeInTheDocument()
    expect(screen.queryByText(b.text)).toBeNull()
  })

  it('opening an item writes nothing to the store', () => {
    preTest('m1')
    const before = JSON.stringify(loadState())
    const view = renderApp([firstText(mod('m1'), 0).route])
    view.unmount()
    renderApp(['/m/m1/lo/lo1'])
    expect(JSON.stringify(loadState())).toBe(before)
  })
})

describe('the old URLs', () => {
  it('keep the test, the standalone task sheet and the labs where they were', () => {
    const t1 = TASKS.find(t => t.id === 't1')!
    for (const [path, heading] of [
      // 4.5: the test's heading is "Module 1 pre-test" (it was "Pre-test: <module>"); the
      // post-test before a pre-test shows its lock under "Module 1 post-test".
      ['/m/m1/test/pre', /pre-test/i],
      ['/m/m1/test/post', /post-test/i],
      ['/tasks/t1', new RegExp(t1.title)],
      ['/labs', /./],
      ['/m/m1', /./],
    ] as const) {
      const view = renderApp([path])
      expect(here).toBe(path)
      expect(h1(), path).toMatch(heading)
      expect(MISSING, path).not.toContain(h1())
      view.unmount()
    }
  })
})

