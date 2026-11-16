import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, useRoutes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../src/App'
import { MODULES } from '../src/content'
import { bankFor } from '../src/content/bank'
import { TASKS } from '../src/content/tasks'
import { moduleOutline } from '../src/lib/course'
import { markItemDone, recordAttempt, setConsent } from '../src/lib/store'
import type { Attempt } from '../src/lib/store'

/**
 * Task 3.4: the module page through the app's real route table. What it says is
 * decided in `moduleView` (tests/module-view.test.ts); this holds what only the
 * screen can get wrong: a locked row that is still a link, one primary button,
 * rows that do not follow the engine's order, a competency line that is not the
 * Budget of Work wording, and the page staying put when the pre-test is sat.
 */

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

function AppRoutes() {
  return useRoutes(routes)
}
function renderPage(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
}

function takePre(moduleId: string) {
  const a: Attempt = { itemId: `${moduleId}-pre`, moduleId, competency: 'C', correct: true, at: '2026-01-01T00:00:00.000Z', context: 'pretest', runId: 'r' }
  recordAttempt(a)
}

const outline = (i: number) => moduleOutline(MODULES[i]!, TASKS, bankFor(MODULES[i]!.id, 'A').length)
const items = (i: number) => outline(i).flatMap(s => s.items)

beforeEach(() => {
  localStorage.clear()
  setConsent(undefined, false)
})

describe('module page: fresh data, Module 1', () => {
  it('has one h1, one primary "Start the pre-test" to the pre-test, and a lock reason on every locked row', () => {
    renderPage('/m/m1')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(MODULES[0]!.title)
    const primary = document.querySelectorAll('.btn--primary')
    expect(primary).toHaveLength(1)
    expect(primary[0]!.textContent).toBe('Start the pre-test')
    expect(primary[0]!.getAttribute('href')).toBe('/m/m1/test/pre')

    const locked = document.querySelectorAll('.outline-item.is-locked')
    const mustLock = items(0).filter(i => i.kind !== 'pretest' && i.kind !== 'task')
    expect(locked).toHaveLength(mustLock.length)
    for (const row of locked) {
      expect(row.getAttribute('aria-disabled')).toBe('true')
      expect(row.tagName).not.toBe('A')
      expect(row.querySelector('a')).toBeNull()
      expect(row.textContent).toContain('Opens after the pre-test')
    }
  })

  it('the only open row is the pre-test, and it is the current one', () => {
    renderPage('/m/m1')
    const links = [...document.querySelectorAll('a.outline-item')]
    expect(links.map(a => a.getAttribute('href'))).toEqual(['/m/m1/test/pre'])
    expect(links[0]!.getAttribute('aria-current')).toBe('true')
  })

  it('lists Tasks 1 and 2 under "This module prepares you for", as links to the task sheets', () => {
    renderPage('/m/m1')
    const h = screen.getByRole('heading', { name: 'This module prepares you for' })
    const list = h.closest('section')!.querySelector('ul')!
    const links = within(list).getAllByRole('link')
    expect(links.map(a => a.getAttribute('href'))).toEqual(['/tasks/t1', '/tasks/t2'])
    expect(list.textContent).toContain('in Module 2')
    // Module 1 itself holds no task row.
    expect(document.querySelectorAll('a[href^="/m/m1/task/"]')).toHaveLength(0)
  })
})

describe('module page: Module 2', () => {
  it('shows Tasks 1 and 2 under "Finish the module", open, and no "prepares you for" section', () => {
    renderPage('/m/m2')
    const finish = screen.getByRole('heading', { name: 'Finish the module' }).closest('section')!
    const hrefs = [...finish.querySelectorAll('a.outline-item')].map(a => a.getAttribute('href'))
    expect(hrefs).toEqual(['/m/m2/task/t1', '/m/m2/task/t2'])
    expect(finish.querySelectorAll('.outline-item.is-locked')).toHaveLength(1)
    expect(screen.queryByRole('heading', { name: 'This module prepares you for' })).toBeNull()
  })
})

describe('module page: after the pre-test', () => {
  it('opens every lesson row, and the primary becomes "Start the first lesson"', () => {
    takePre('m1')
    renderPage('/m/m1')
    expect(document.querySelectorAll('.outline-item.is-locked')).toHaveLength(0)
    const primary = document.querySelectorAll('.btn--primary')
    expect(primary).toHaveLength(1)
    expect(primary[0]!.textContent).toBe('Start the first lesson')
    const first = items(0).find(i => i.kind === 'reading')!
    expect(primary[0]!.getAttribute('href')).toBe(first.route)
    expect(document.querySelector('a[aria-current="true"]')!.getAttribute('href')).toBe(first.route)
    expect(screen.getByText('Test • Done')).toBeTruthy()
  })
})

describe('module page: in progress and complete', () => {
  it('in progress: "Continue", the words and the scale agree', () => {
    takePre('m1')
    markItemDone('m1', items(0).find(i => i.kind === 'reading')!.key)
    renderPage('/m/m1')
    expect(document.querySelectorAll('.btn--primary')[0]!.textContent).toBe('Continue')
    const bar = screen.getByRole('progressbar', { name: 'Module progress' })
    expect(bar.getAttribute('aria-valuenow')).toBe('2')
    expect(screen.getByText(/^2 of \d+ items done • about \d+ min left$/)).toBeTruthy()
  })

  it('complete: no primary button, a secondary "Review the module", "Complete" and a long green scale', () => {
    takePre('m1')
    const m = MODULES[0]!
    for (const i of items(0)) if (i.kind === 'reading' || i.kind === 'lab') markItemDone('m1', i.key)
    // Quizzes complete through completedOutcomes; the post-test through an attempt.
    const raw = JSON.parse(localStorage.getItem('epas.v1')!)
    raw.modules.m1.completedOutcomes = m.outcomes.map(o => o.id)
    localStorage.setItem('epas.v1', JSON.stringify(raw))
    recordAttempt({ itemId: 'm1-post', moduleId: 'm1', competency: 'C', correct: true, at: '2026-01-02T00:00:00.000Z', context: 'posttest', runId: 'p' })
    renderPage('/m/m1')
    expect(document.querySelectorAll('.btn--primary')).toHaveLength(0)
    const review = screen.getByRole('link', { name: /Review the module/ })
    expect(review.className).toContain('btn--secondary')
    expect(screen.getByText('Complete')).toBeTruthy()
    expect(document.querySelector('.scale.is-complete')).not.toBeNull()
    expect(document.querySelectorAll('a[aria-current="true"]')).toHaveLength(0)
  })
})

describe('module page: rows and competency lines', () => {
  it('the rows are the outline, in its order, on every module', () => {
    for (let i = 0; i < MODULES.length; i++) {
      localStorage.clear()
      setConsent(undefined, false)
      takePre(MODULES[i]!.id)
      // A done row ahead of open ones in one section: a page that sorts by state would move it.
      markItemDone(MODULES[i]!.id, items(i).find(x => x.kind === 'reading')!.key)
      const { unmount } = renderPage(`/m/${MODULES[i]!.id}`)
      const shown = [...document.querySelectorAll('.outline-item')].map(el => el.querySelector('.ti')!.textContent!.replace(/^(Done\. )?(Up next\. )?/, ''))
      expect(shown, MODULES[i]!.id).toEqual(items(i).map(x => x.title))
      unmount()
    }
  })

  it('prints each competency line character for character from the module, and nothing else', () => {
    for (let i = 0; i < MODULES.length; i++) {
      const m = MODULES[i]!
      const { unmount } = renderPage(`/m/${m.id}`)
      const lines = [...document.querySelectorAll('.index-foot')].map(p => p.textContent!)
      for (const l of lines) {
        expect(l.startsWith('Competency: '), l).toBe(true)
        expect(m.competencies, `${m.id}: ${l}`).toContain(l.slice('Competency: '.length))
      }
      unmount()
    }
  })

  it('carries no dash in the chrome it adds', () => {
    renderPage('/m/m1')
    expect(document.body.textContent).not.toMatch(/[—–]/)
  })
})

describe('module page: an unknown module', () => {
  it('shows the not-found card with a way home, and no module chrome', () => {
    renderPage('/m/nope')
    expect(screen.getByRole('heading', { name: 'Not found' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Back to home' }).getAttribute('href')).toBe('/')
    expect(document.querySelector('.outline-item')).toBeNull()
  })

  it('does not inherit a prototype key as a module', () => {
    renderPage('/m/constructor')
    expect(screen.getByRole('heading', { name: 'Not found' })).toBeTruthy()
  })
})
