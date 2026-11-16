import { ChartBar, Flask, House, List, X, type Icon } from '@phosphor-icons/react'
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigationType } from 'react-router'
import { MODULES } from '../content'
import { bankFor } from '../content/bank'
import { TASKS } from '../content/tasks'
import { currentTab, playerModuleId, routeChrome, type TabId } from '../lib/chrome'
import { moduleOutline, moduleProgress } from '../lib/course'
import { hasConsented, loadState, moduleFacts } from '../lib/store'
import { ShellContext, type ShellChrome, type Sitting } from './chrome'
import { UpdatePrompt } from './UpdatePrompt'

const TABS: { id: TabId; to: string; label: string; icon: Icon }[] = [
  { id: 'learn', to: '/', label: 'Learn', icon: House },
  { id: 'labs', to: '/labs', label: 'Labs', icon: Flask },
  { id: 'progress', to: '/progress', label: 'Progress', icon: ChartBar },
]

/** Reachable before consent: the consent screen itself, and the teacher's screen. Exact paths only. */
const OPEN = ['/consent', '/teacher']

interface ActiveSitting {
  sitting: Sitting
  leave: { current: () => void }
}

/**
 * Wraps every route: the consent gate, the chrome for the route's mode and the update
 * prompt (screens/shell.md). The four modes are `app`, `player` and `bare`, decided by
 * the route in `src/lib/chrome.ts`, and `test`, entered by the screen holding a sitting
 * through `useTestMode`. The screens draw no bar of their own and render no `main`: the
 * one `main` is here, so the skip link always has somewhere to go.
 */
export function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [outlineOpen, setOutlineOpen] = useState(false)
  const [outlines, setOutlines] = useState(0)
  const [sitting, setSitting] = useState<ActiveSitting | null>(null)
  const [, setReads] = useState(0)
  const mainRef = useRef<HTMLElement>(null)
  const outlineButton = useRef<HTMLButtonElement>(null)

  const registerOutline = useCallback(() => {
    setOutlines(n => n + 1)
    return () => {
      setOutlines(n => n - 1)
      setOutlineOpen(false)
    }
  }, [])
  const enterTest = useCallback((s: Sitting, leave: ActiveSitting['leave']) => {
    const entry = { sitting: s, leave }
    setSitting(entry)
    return () => setSitting(current => (current === entry ? null : current))
  }, [])
  const refresh = useCallback(() => setReads(n => n + 1), [])
  const focusOutlineButton = useCallback(() => outlineButton.current?.focus(), [])
  const chrome = useMemo<ShellChrome>(
    () => ({ outlineOpen, setOutlineOpen, registerOutline, focusOutlineButton, enterTest, refresh }),
    [outlineOpen, registerOutline, focusOutlineButton, enterTest, refresh],
  )

  // A page opened from a link starts at the top. The router keeps the window's scroll across a
  // navigation, so a link pressed low on one page opened the next part way down, with the test
  // page's back link under the top bar. Back and forward (POP) are left to the browser. The
  // player and the test screen also scroll on their own moves inside one route.
  const navigationType = useNavigationType()
  const shownPath = useRef(pathname)
  useEffect(() => {
    if (shownPath.current === pathname) return
    shownPath.current = pathname
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [pathname, navigationType])

  // Every route is wrapped in the Shell, so this is the only place that can
  // gate all of them. Gating the module map alone let a typed or restored URL
  // reach a lesson or a test, and the test routes write attempt records, so a
  // student could have had data stored before consenting to anything. The
  // requested screen is never rendered here, so nothing of it mounts first.
  if (!OPEN.includes(pathname) && !hasConsented()) {
    return <Navigate to="/consent" replace />
  }

  const playerModule = MODULES.find(m => m.id === playerModuleId(pathname))
  const routeMode = routeChrome(pathname)
  // A player route for a module that does not exist gets app chrome and the screen's not-found card.
  const mode = sitting ? 'test' : routeMode === 'player' && !playerModule ? 'app' : routeMode
  const tab = currentTab(pathname)

  function skip(e: MouseEvent<HTMLAnchorElement>) {
    // The router owns the hash, so the link's own jump would be a route change.
    e.preventDefault()
    mainRef.current?.focus()
  }

  let playerBar: ReactNode = null
  if (mode === 'player' && playerModule) {
    const outline = moduleOutline(playerModule, TASKS, bankFor(playerModule.id, 'A').length)
    const { done, total } = moduleProgress(outline, moduleFacts(playerModule.id))
    playerBar = (
      <header className="playerbar">
        {outlines > 0 ? (
          <button ref={outlineButton} type="button" className="iconbtn iconbtn--label"
            aria-label="Open the outline" aria-expanded={outlineOpen} aria-controls="outline"
            onClick={() => setOutlineOpen(true)}>
            <List size={24} aria-hidden="true" /><span>Outline</span>
          </button>
        ) : <span className="iconbtn" aria-hidden="true" />}
        <p className="where">
          <span>Module {MODULES.indexOf(playerModule) + 1}</span>
          <small className="num">{done} of {total} items done</small>
        </p>
        <Link className="iconbtn" to={`/m/${playerModule.id}`} aria-label="Back to the module">
          <X size={24} aria-hidden="true" />
        </Link>
      </header>
    )
  }

  return (
    <ShellContext.Provider value={chrome}>
      <div className={`shell shell--${mode}`}>
        <a className="skip" href="#main" onClick={skip}>Skip to content</a>
        {mode === 'test' && sitting ? (
          <header className="testbar">
            <span className="testbar-name">{sitting.sitting.name}</span>
            <button type="button" className="btn btn--quiet" onClick={() => sitting.leave.current()}>Leave</button>
          </header>
        ) : (
          <header className={mode === 'player' ? 'topbar topbar--player' : 'topbar'}>
            <Link className="brand" to="/">EPAS <span>Grade 12</span></Link>
            {mode !== 'bare' && (
              <>
                <nav className="tabs" aria-label="Main">
                  {TABS.map(t => (
                    <Link key={t.id} className="tab" to={t.to} aria-current={tab === t.id ? 'page' : undefined}>
                      {t.label}
                    </Link>
                  ))}
                </nav>
                <span className="code">{loadState().participant.code}</span>
              </>
            )}
          </header>
        )}
        {playerBar}
        <UpdatePrompt />
        <main id="main" ref={mainRef} tabIndex={-1} className="shell-main">
          {children}
        </main>
        {mode === 'app' && (
          <nav className="tabbar" aria-label="Main">
            {TABS.map(t => {
              const TabIcon = t.icon
              const on = tab === t.id
              return (
                <Link key={t.id} to={t.to} aria-current={on ? 'page' : undefined}>
                  <TabIcon size={24} weight={on ? 'fill' : 'regular'} aria-hidden="true" />
                  {t.label}
                </Link>
              )
            })}
          </nav>
        )}
      </div>
    </ShellContext.Provider>
  )
}

/**
 * The page frame every screen had before the redesign: the old width and padding. The
 * shell's `main` no longer sets one, because the rebuilt screens bring their own
 * (`.page`, the player). `App.tsx` wraps each screen not yet rebuilt in this; a task
 * that rebuilds a screen drops the wrapper on its route, and 7.1 deletes this once
 * nothing uses it.
 */
export function LegacyPage({ children }: { children: ReactNode }) {
  return (
    <div className="wrap" style={{ paddingBlock: 'calc(var(--pitch) * 0.5) calc(var(--pitch) * 2)' }}>
      {children}
    </div>
  )
}
