import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { useEffect, useState } from 'react'
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useRoutes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../src/App'
import { MODULES } from '../src/content'
import { TASKS } from '../src/content/tasks'
import { moduleOutline } from '../src/lib/course'
import { currentTab, playerModuleId, routeChrome } from '../src/lib/chrome'
import { loadState, markItemDone, markOutcomeComplete, moduleFacts, recordAttempt, saveState, setConsent } from '../src/lib/store'
import type { Attempt } from '../src/lib/store'
import { Shell } from '../src/ui/Shell'
import { useOutlineDrawer, useShellRefresh, useTestMode } from '../src/ui/chrome'

/**
 * The shell: the consent gate over every route, and the four chrome modes
 * (screens/shell.md, design-system.md 7.1 and 7.2).
 *
 * The gate is the reason this file exists. It lives in `Shell` because that
 * is the only place that covers every route; a gate on one screen once let a
 * deep link walk straight past it. So it is held two ways: through the app's
 * real route table, so a route added without `Shell` around it fails here,
 * and through a probe that counts mounts, so "nothing of the requested
 * screen mounts first" is a number, not an impression.
 */

// The update prompt reads a virtual module that resolves to a stub under
// test. Pinned to "no update" so the bar never takes part here.
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

/** The eight paths shell.md names, and the resistor lab's. Some are not routes until 3.2; the gate must hold them anyway. */
const GATED = [
  '/',
  '/m/m1',
  '/m/m1/lo/lo1/r1',
  '/m/m1/lo/lo1/quiz',
  '/m/m1/test/pre',
  '/m/m1/task/t1',
  '/labs/multimeter',
  '/labs/resistor',
  '/progress',
]

// The app's own route table, walked through `useRoutes` inside a MemoryRouter. A data
// router (`createMemoryRouter`) would be closer to `createHashRouter`, but under jsdom its
// navigations build a fetch Request whose AbortSignal undici rejects, so the redirect never
// lands. The table, the elements and the gate are the same either way.
let here = ''
function AppRoutes() {
  here = useLocation().pathname
  return useRoutes(routes)
}

function renderApp(path: string) {
  const view = render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
  return { router: { get pathname() { return here } }, ...view }
}

/** The key of a module's first reading, as the engine builds it. */
function firstReading(moduleId: string): string {
  const m = MODULES.find(x => x.id === moduleId)!
  const key = moduleOutline(m, TASKS, 3).flatMap(sec => sec.items).find(i => i.kind === 'reading')?.key
  if (!key) throw new Error(`no reading in ${moduleId}`)
  return key
}

function attempt(moduleId: string, context: Attempt['context'], runId: string): Attempt {
  return { itemId: `${moduleId}-${context}`, moduleId, competency: 'c', correct: true, at: '2026-01-01T00:00:00.000Z', context, runId }
}

let mounts: string[] = []
function Probe({ id }: { id: string }) {
  useEffect(() => { mounts.push(id) }, [id])
  return <p>requested screen</p>
}

/** Every path through `Shell` around a probe; `/consent` around a marker. */
function renderProbe(path: string, extra: React.ReactNode = null) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/consent" element={<Shell><p>consent screen</p>{extra}</Shell>} />
        <Route path="*" element={<Shell><Probe id={path} />{extra}</Shell>} />
      </Routes>
    </MemoryRouter>,
  )
}

/** The focusable elements in document order, as Tab would reach them. */
function focusables(root: ParentNode = document.body): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  ))
}

function navs() {
  return screen.queryAllByRole('navigation', { name: 'Main' })
}

beforeEach(() => {
  mounts = []
})

describe('the consent gate', () => {
  describe('through the real route table', () => {
    for (const path of GATED) {
      it(`sends ${path} to the consent screen`, async () => {
        const { router } = renderApp(path)
        expect(await screen.findByRole('heading', { level: 1, name: 'Before you start' })).toBeInTheDocument()
        expect(router.pathname).toBe('/consent')
        expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
      })
    }
  })

  describe('with a probe that counts mounts', () => {
    for (const path of GATED) {
      it(`never mounts ${path} before consent, not even once`, () => {
        renderProbe(path)
        expect(screen.getByText('consent screen')).toBeInTheDocument()
        expect(screen.queryByText('requested screen')).toBeNull()
        expect(mounts).toEqual([])
      })
    }

    it('mounts every path once consent is given, either way', () => {
      setConsent(undefined, false)
      for (const path of GATED) {
        const view = renderProbe(path)
        expect(screen.getByText('requested screen')).toBeInTheDocument()
        view.unmount()
      }
      expect(mounts).toEqual(GATED)
    })

    // As today: the consent screen itself, and the teacher's screen, which a
    // teacher opens on a student's phone before any student has answered.
    it('leaves /consent and /teacher open', () => {
      renderProbe('/teacher')
      expect(mounts).toEqual(['/teacher'])
      renderProbe('/consent')
      expect(screen.getByText('consent screen')).toBeInTheDocument()
    })

    it('does not treat a lookalike of an open path as open', () => {
      renderProbe('/teacherx')
      renderProbe('/consent/extra')
      expect(mounts).toEqual([])
    })
  })
})

describe('which chrome a route gets', () => {
  it('player on an item, the outcome redirect and a bench task', () => {
    expect(routeChrome('/m/m1/lo/lo1/r1')).toBe('player')
    expect(routeChrome('/m/m1/lo/lo1/quiz')).toBe('player')
    expect(routeChrome('/m/m1/lo/lo1')).toBe('player')
    expect(routeChrome('/m/m9/task/t8')).toBe('player')
    expect(routeChrome('/m/m1/lo/lo1/r1/')).toBe('player')
    expect(playerModuleId('/m/m4/lo/lo2/l1-lab1')).toBe('m4')
    expect(playerModuleId('/m/m2/task/t1')).toBe('m2')
  })

  it('bare on consent only', () => {
    expect(routeChrome('/consent')).toBe('bare')
    expect(routeChrome('/consent/')).toBe('bare')
    expect(routeChrome('/teacher')).toBe('app')
  })

  it('app everywhere else, including the test route before a sitting starts', () => {
    for (const p of ['/', '/m/m1', '/m/m1/', '/m/m1/test/pre', '/labs', '/labs/psu', '/progress', '/evaluate', '/teacher', '/tasks/t1', '/nothing']) {
      expect(routeChrome(p)).toBe('app')
      expect(playerModuleId(p)).toBeNull()
    }
  })

  it('matches the route, not words in it', () => {
    expect(routeChrome('/m/m1/lord')).toBe('app')
    expect(routeChrome('/m/m1/tasks/t1')).toBe('app')
    expect(routeChrome('/labs/lo')).toBe('app')
  })

  it('names the current tab', () => {
    const cases: [string, string | null][] = [
      ['/', 'learn'], ['/m/m1', 'learn'], ['/m/m1/lo/lo1/r1', 'learn'], ['/m/m1/test/pre', 'learn'],
      ['/tasks/t1', 'learn'],
      ['/labs', 'labs'], ['/labs/multimeter', 'labs'], ['/labs/', 'labs'],
      ['/progress', 'progress'], ['/evaluate', 'progress'], ['/teacher', 'progress'], ['/teacher/', 'progress'],
      ['/consent', null], ['/nothing', null], ['/labsx', null], ['/progressive', null],
    ]
    for (const [p, tab] of cases) expect(currentTab(p), p).toBe(tab)
  })
})

describe('the chrome', () => {
  beforeEach(() => setConsent(undefined, true))

  describe('app mode', () => {
    it('draws the brand, the three tabs, the code, the tab bar and one main', () => {
      renderProbe('/')
      const brand = screen.getByRole('link', { name: 'EPAS Grade 12' })
      expect(brand).toHaveAttribute('href', '/')
      const [tabs, tabbar] = navs()
      expect(tabs).toHaveClass('tabs')
      expect(tabbar).toHaveClass('tabbar')
      for (const nav of [tabs!, tabbar!]) {
        const links = within(nav).getAllByRole('link')
        expect(links.map(l => l.textContent)).toEqual(['Learn', 'Labs', 'Progress'])
        expect(links.map(l => l.getAttribute('href'))).toEqual(['/', '/labs', '/progress'])
      }
      expect(document.querySelectorAll('main')).toHaveLength(1)
      expect(document.querySelector('main')).toHaveAttribute('id', 'main')
      expect(document.querySelector('.topbar .code')?.textContent).toMatch(/^EPAS-[A-Z2-9]{6}$/)
    })

    it('has no Evaluate tab', () => {
      renderProbe('/evaluate')
      for (const nav of navs()) expect(within(nav).queryByRole('link', { name: 'Evaluate' })).toBeNull()
    })

    const current: [string, string][] = [
      ['/', 'Learn'], ['/m/m1', 'Learn'], ['/tasks/t1', 'Learn'], ['/m/m1/test/pre', 'Learn'],
      ['/labs', 'Labs'], ['/labs/multimeter', 'Labs'],
      ['/progress', 'Progress'], ['/evaluate', 'Progress'], ['/teacher', 'Progress'],
    ]
    for (const [path, tab] of current) {
      it(`marks ${tab} current on ${path}, in both tab rows, and nothing else`, () => {
        renderProbe(path)
        for (const nav of navs()) {
          const on = within(nav).getAllByRole('link').filter(l => l.getAttribute('aria-current') === 'page')
          expect(on.map(l => l.textContent)).toEqual([tab])
        }
      })
    }
  })

  describe('player mode', () => {
    it('has no tab bar, keeps the app bar for wide screens and adds the player bar', () => {
      renderProbe('/m/m1/lo/lo1/r1')
      expect(document.querySelector('.tabbar')).toBeNull()
      expect(document.querySelector('.topbar')).toHaveClass('topbar--player')
      const bar = document.querySelector<HTMLElement>('.playerbar')!
      expect(bar).not.toBeNull()
      expect(within(bar).getByText('Module 1')).toBeInTheDocument()
      expect(within(bar).getByText(/^0 of \d+ items done$/)).toBeInTheDocument()
      expect(within(bar).getByRole('link', { name: 'Back to the module' })).toHaveAttribute('href', '/m/m1')
      expect(document.querySelectorAll('main')).toHaveLength(1)
    })

    it('counts the items done from the store', () => {
      recordAttempt(attempt('m1', 'pretest', 'r'))
      markItemDone('m1', firstReading('m1'))
      renderProbe('/m/m1/lo/lo1/r1')
      expect(screen.getByText(/^2 of \d+ items done$/)).toBeInTheDocument()
    })

    it('re-reads the count when a page asks, without a route change', () => {
      function MarkButton() {
        const refresh = useShellRefresh()
        return <button onClick={() => { markOutcomeComplete('m1', 'lo1'); refresh() }}>mark</button>
      }
      renderProbe('/m/m1/lo/lo1/quiz', <MarkButton />)
      expect(screen.getByText(/^0 of \d+ items done$/)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'mark' }))
      expect(screen.getByText(/^1 of \d+ items done$/)).toBeInTheDocument()
    })

    it('shows the Outline button only while a page has an outline, and reports it pressed', () => {
      let seen: boolean[] = []
      function Drawer() {
        const { open, setOpen } = useOutlineDrawer()
        seen.push(open)
        return open ? <button onClick={() => setOpen(false)}>close drawer</button> : null
      }
      const view = renderProbe('/m/m1/lo/lo1/r1')
      expect(screen.queryByRole('button', { name: 'Open the outline' })).toBeNull()
      view.unmount()

      seen = []
      renderProbe('/m/m1/lo/lo1/r1', <Drawer />)
      const button = screen.getByRole('button', { name: 'Open the outline' })
      expect(button).toHaveAttribute('aria-expanded', 'false')
      expect(button).toHaveAttribute('aria-controls', 'outline')
      fireEvent.click(button)
      expect(button).toHaveAttribute('aria-expanded', 'true')
      expect(seen.at(-1)).toBe(true)
      fireEvent.click(screen.getByRole('button', { name: 'close drawer' }))
      expect(button).toHaveAttribute('aria-expanded', 'false')
    })

    it('falls back to app chrome for a module that does not exist', () => {
      renderProbe('/m/nope/lo/lo1/r1')
      expect(document.querySelector('.playerbar')).toBeNull()
      expect(navs()).toHaveLength(2)
    })
  })

  describe('test mode', () => {
    function Sitting({ onLeave }: { onLeave: () => void }) {
      useTestMode('Module 1 pre-test', onLeave)
      return <p>questions</p>
    }

    it('shows only the test bar while a sitting is in progress', () => {
      const onLeave = vi.fn()
      renderProbe('/m/m1/test/pre', <Sitting onLeave={onLeave} />)
      const bar = document.querySelector<HTMLElement>('.testbar')!
      expect(bar).not.toBeNull()
      expect(bar).toHaveTextContent('Module 1 pre-test')
      expect(document.querySelector('.topbar')).toBeNull()
      expect(document.querySelector('.playerbar')).toBeNull()
      expect(navs()).toHaveLength(0)
      expect(screen.queryByRole('link', { name: 'EPAS Grade 12' })).toBeNull()
      expect(document.querySelectorAll('main')).toHaveLength(1)

      fireEvent.click(within(bar).getByRole('button', { name: 'Leave' }))
      expect(onLeave).toHaveBeenCalledTimes(1)
    })

    it('calls the newest Leave handler without leaving test mode in between', () => {
      const first = vi.fn()
      const second = vi.fn()
      function Swapper() {
        const [n, setN] = useState(0)
        return <><Sitting onLeave={n === 0 ? first : second} /><button onClick={() => setN(1)}>swap</button></>
      }
      renderProbe('/m/m1/test/pre', <Swapper />)
      fireEvent.click(screen.getByRole('button', { name: 'swap' }))
      fireEvent.click(screen.getByRole('button', { name: 'Leave' }))
      expect(first).not.toHaveBeenCalled()
      expect(second).toHaveBeenCalledTimes(1)
    })

    it('returns to app chrome when the sitting unmounts', () => {
      function Host() {
        const navigate = useNavigate()
        return <><Sitting onLeave={() => {}} /><button onClick={() => navigate('/m/m1')}>away</button></>
      }
      render(
        <MemoryRouter initialEntries={['/m/m1/test/pre']}>
          <Routes>
            <Route path="/m/m1/test/pre" element={<Shell><Host /></Shell>} />
            <Route path="/m/m1" element={<Shell><p>module page</p></Shell>} />
          </Routes>
        </MemoryRouter>,
      )
      expect(document.querySelector('.testbar')).not.toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'away' }))
      expect(screen.getByText('module page')).toBeInTheDocument()
      expect(document.querySelector('.testbar')).toBeNull()
      expect(navs()).toHaveLength(2)
    })

    it('keeps app chrome on the test route when no sitting is in progress', () => {
      renderProbe('/m/m1/test/pre')
      expect(document.querySelector('.testbar')).toBeNull()
      expect(navs()).toHaveLength(2)
    })
  })

  describe('bare mode', () => {
    it('shows the brand alone on consent: no tabs, no code, no tab bar', () => {
      renderProbe('/consent')
      expect(screen.getByRole('link', { name: 'EPAS Grade 12' })).toBeInTheDocument()
      expect(navs()).toHaveLength(0)
      expect(document.querySelector('.code')).toBeNull()
      expect(document.querySelector('.tabbar')).toBeNull()
      expect(document.querySelectorAll('main')).toHaveLength(1)
    })
  })

  describe('the skip link', () => {
    function SittingNow() {
      useTestMode('Module 1 pre-test', () => {})
      return null
    }
    const modes: [string, string, React.ReactNode][] = [
      ['app', '/', null],
      ['player', '/m/m1/lo/lo1/r1', null],
      ['test', '/m/m1/test/pre', <SittingNow key="s" />],
      ['bare', '/consent', null],
    ]
    for (const [mode, path, extra] of modes) {
      it(`is the first focusable element in ${mode} mode, and moves focus to main`, () => {
        renderProbe(path, extra)
        const first = focusables()[0]!
        expect(first).toHaveTextContent('Skip to content')
        expect(first.tagName).toBe('A')
        act(() => { fireEvent.click(first) })
        expect(document.activeElement).toBe(document.querySelector('main'))
      })
    }

    // The hash router owns the hash, so following "#main" would be a route
    // change to a page that does not exist. A MemoryRouter cannot show that,
    // so the cancelled default is asserted directly.
    it('does not change the route when used', () => {
      const { router } = renderApp('/progress')
      const notCancelled = fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }))
      expect(notCancelled).toBe(false)
      expect(router.pathname).toBe('/progress')
    })
  })

  it('renders every routed screen inside one main, the shell\'s', async () => {
    for (const path of ['/', '/m/m1', '/progress', '/evaluate', '/teacher', '/labs', '/tasks/t1', '/consent', '/nothing']) {
      const view = renderApp(path)
      await screen.findAllByRole('heading', { level: 1 })
      expect(document.querySelectorAll('main'), path).toHaveLength(1)
      view.unmount()
    }
  })
})

describe('moduleFacts', () => {
  it('reads an empty module as nothing done', () => {
    expect(moduleFacts('m1')).toEqual({ preTaken: false, postTaken: false, completedOutcomes: [], itemsDone: {} })
  })

  it('reads the tests, the completed outcomes and the check marks of that module only', () => {
    recordAttempt(attempt('m1', 'pretest', 'r1'))
    recordAttempt(attempt('m2', 'posttest', 'r2'))
    recordAttempt(attempt('m1', 'formative', 'r3'))
    markOutcomeComplete('m1', 'lo2')
    markItemDone('m1', 'lo1/r1')
    markItemDone('m2', 'lo1/r1')
    const f = moduleFacts('m1')
    expect(f.preTaken).toBe(true)
    expect(f.postTaken).toBe(false)
    expect(f.completedOutcomes).toEqual(['lo2'])
    expect(Object.keys(f.itemsDone)).toEqual(['lo1/r1'])
    expect(moduleFacts('m2').postTaken).toBe(true)
    expect(moduleFacts('m2').preTaken).toBe(false)
  })

  it('survives a damaged module entry', () => {
    const s = loadState()
    ;(s as unknown as { modules: unknown }).modules = { m1: { completedOutcomes: 'lo1', itemsDone: 5 }, m2: null }
    saveState(s)
    expect(moduleFacts('m1')).toEqual({ preTaken: false, postTaken: false, completedOutcomes: [], itemsDone: {} })
    expect(moduleFacts('m2').completedOutcomes).toEqual([])
    expect(moduleFacts('constructor').completedOutcomes).toEqual([])
  })
})

describe('Shell.tsx source', () => {
  const src = readFileSync(join(__dirname, '..', 'src', 'ui', 'Shell.tsx'), 'utf8')

  it('has no prefers-color-scheme rule and no hex colour', () => {
    expect(src).not.toMatch(/prefers-color-scheme/)
    expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
  })
})

// Added (4.7, the Phase 4 review): a page opened from a link starts at the top. The router keeps
// the window's scroll across a navigation, so a link pressed low on one page (the last quiz's "Go
// to next item", Home's module list) opened the next page part way down, with the test page's
// back link under the top bar. Back and forward are left to the browser.
describe('a new page starts at the top', () => {
  beforeEach(() => setConsent(undefined, true))

  let nav: ReturnType<typeof useNavigate> = () => {}
  function Routed() {
    nav = useNavigate()
    return useRoutes(routes)
  }

  it('scrolls to the top on a link to another route, not on arrival, and not on going back', () => {
    const spy = vi.fn()
    const real = window.scrollTo
    window.scrollTo = spy as unknown as typeof window.scrollTo
    try {
      render(<MemoryRouter initialEntries={['/']}><Routed /></MemoryRouter>)
      expect(spy).not.toHaveBeenCalled()
      fireEvent.click(screen.getAllByRole('link', { name: 'Labs' })[0]!)
      expect(spy).toHaveBeenCalledWith(0, 0)
      expect(spy).toHaveBeenCalledTimes(1)
      act(() => { nav('/m/m1/test/pre') })
      expect(spy).toHaveBeenCalledTimes(2)
      act(() => { nav(-1) })
      expect(spy).toHaveBeenCalledTimes(2)
    } finally {
      window.scrollTo = real
    }
  })
})
