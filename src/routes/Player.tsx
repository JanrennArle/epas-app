import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { List, LockSimple } from '@phosphor-icons/react'
import { MODULES, getModule } from '../content'
import { bankFor } from '../content/bank'
import { TASKS } from '../content/tasks'
import {
  moduleOutline,
  outcomeEntry,
  outcomeItem,
  outcomeItems,
  playerView,
  taskItem,
  type CourseItem,
  type CourseSection,
  type OutlineRow,
  type PlayerAction,
} from '../lib/course'
import { markItemDone, markOutcomeComplete, moduleFacts } from '../lib/store'
import type { Module } from '../lib/types'
import { LabBody } from '../ui/player/LabBody'
import { ReadingBody } from '../ui/player/ReadingBody'
import { useOutlineDrawer, useShellRefresh } from '../ui/chrome'
import { ButtonLink, Card } from '../ui/kit'
import { NotFound } from '../ui/NotFound'
import { Outline, useWide } from '../ui/outline/Outline'
import { NextBar } from '../ui/player/NextBar'
import { QuizBody } from '../ui/player/QuizBody'
import TaskSheet from './TaskSheet'

/**
 * The course player (screens/player.md): one item at a time, the module's outline
 * beside it (a drawer below 1024 px), and one way forward in the next-item bar.
 *
 * Three things here are traps that have each cost this project a release, and are
 * held by `tests/player.test.tsx` and `tests/routes.test.tsx`:
 *
 * - The item is looked up from the route params on every render; nothing is copied
 *   from a param into state. The router keeps this component mounted when only the
 *   params change, and the frame below survives the move on purpose (the outline's
 *   open sections, the drawer), so the body is keyed by the item's route: the old
 *   item's quiz answers or lab run are thrown away, never shown under the new item.
 * - A locked item renders the lock card and nothing of itself, so a deep link cannot
 *   read a lesson or run a lab before the module's pre-test.
 * - An outcome route only ever serves that outcome's readings, labs and quiz, and a
 *   task route only a task that lives in this module (`outcomeItem`, `taskItem`).
 */

function outlineOf(m: Module) {
  return moduleOutline(m, TASKS, bankFor(m.id, 'A').length)
}

/**
 * Whether the outline column is hidden from 1024 px. Remembered for the session only
 * (design-system.md 7.3): until the page is reloaded, never stored.
 */
let outlineHiddenThisSession = false

/** `/m/:moduleId/lo/:outcomeId`: replace the address with the outcome's first item not done, or its first item. */
export function OutcomeRedirect() {
  const { moduleId = '', outcomeId = '' } = useParams()
  const m = getModule(moduleId)
  const entry = m ? outcomeEntry(outlineOf(m), outcomeId, moduleFacts(m.id)) : null
  if (!m || !entry) return <NotFound module={m} />
  return <Navigate to={entry.route} replace />
}

/** `/m/:moduleId/lo/:outcomeId/:itemId` and `/m/:moduleId/task/:taskId`. */
export default function Player() {
  const { moduleId = '', outcomeId = '', itemId = '', taskId } = useParams()
  const m = getModule(moduleId)
  const outline = m ? outlineOf(m) : []
  const item = taskId === undefined ? outcomeItem(outline, outcomeId, itemId) : taskItem(outline, taskId)
  if (!m || !item) return <NotFound module={m} />
  return <PlayerFrame module={m} outline={outline} item={item} />
}

/** The item a navigation from the next-item bar says was just finished, or null. */
function landedFrom(state: unknown): string | null {
  if (typeof state !== 'object' || state === null) return null
  const landed = (state as { landed?: unknown }).landed
  return typeof landed === 'string' ? landed : null
}

function PlayerFrame({ module: m, outline, item }: { module: Module; outline: CourseSection[]; item: CourseItem }) {
  const navigate = useNavigate()
  const location = useLocation()
  const refreshShell = useShellRefresh()
  const drawer = useOutlineDrawer()
  const { setOpen, focusButton } = drawer
  const wide = useWide()
  const [, setReads] = useState(0)
  const [hidden, setHidden] = useState(outlineHiddenThisSession)
  const [labLanded, setLabLanded] = useState<{ route: string; key: string } | null>(null)
  // The route of a practice quiz submitted in its current mount. Cleared on every item change,
  // and compared with the route, so a quiz left and opened again (a fresh mount, unsubmitted)
  // never offers the bar's finish before its own "Check answers".
  const [quizSubmitted, setQuizSubmitted] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const showRef = useRef<HTMLButtonElement>(null)
  const articleRef = useRef<HTMLElement>(null)
  const pendingFocus = useRef<'outline-button' | 'show' | 'close' | null>(null)
  // "Mark lab as done" is a button and the "Go to next item" that replaces it is a link, so
  // the press removes the element the keyboard was on. Once the bar has changed, focus goes
  // to the new primary rather than to the page body.
  const primaryRef = useRef<HTMLElement>(null)
  const focusPrimary = useRef(false)
  // The history state this page was opened with. A reload restores it, and an old
  // "landed" must not play again then: only a state set by a move made here counts.
  const arrivedWith = useRef(location.state)

  const facts = moduleFacts(m.id)
  const fromMove = location.state !== arrivedWith.current ? landedFrom(location.state) : null
  const landedKey = labLanded && labLanded.route === item.route ? labLanded.key : fromMove
  const view = playerView(m, MODULES, outline, facts, item, landedKey, quizSubmitted === item.route)
  const locked = view.state === 'locked'
  const isLab = item.kind === 'lab'

  // Changing item: the drawer closes, the page starts at the top, focus moves to the new h1.
  // Not on the first arrival, which keeps the browser's own focus start.
  const shownRoute = useRef(item.route)
  useEffect(() => {
    if (shownRoute.current === item.route) return
    shownRoute.current = item.route
    setQuizSubmitted(null)
    setOpen(false)
    window.scrollTo(0, 0)
    const h = articleRef.current?.querySelector('h1')
    if (h) {
      if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1')
      h.focus({ preventScroll: true })
    }
  }, [item.route, setOpen])

  // The drawer is a phone and tablet thing: at two columns it is simply the outline.
  useEffect(() => { if (wide) setOpen(false) }, [wide, setOpen])

  // Focus that has to wait for a render: back to the Outline button once the drawer has
  // closed (and stopped holding focus), to "Show outline" once it exists, to the outline's
  // close button once the outline is back.
  useEffect(() => {
    const want = pendingFocus.current
    if (want === 'outline-button' && !drawer.open) focusButton()
    else if (want === 'show' && hidden) showRef.current?.focus()
    else if (want === 'close' && !hidden) closeRef.current?.focus()
    else return
    pendingFocus.current = null
  }, [drawer.open, hidden, focusButton])

  const primaryEffect = view.primary?.effect
  useEffect(() => {
    if (!focusPrimary.current) return
    focusPrimary.current = false
    primaryRef.current?.focus()
  }, [primaryEffect])

  function closeOutline(returnFocus: boolean) {
    if (wide) {
      outlineHiddenThisSession = true
      pendingFocus.current = 'show'
      setHidden(true)
    } else {
      if (returnFocus) pendingFocus.current = 'outline-button'
      setOpen(false)
    }
  }

  function showOutline() {
    outlineHiddenThisSession = false
    pendingFocus.current = 'close'
    setHidden(false)
  }

  function onSelect(row: OutlineRow) {
    // A move to another item focuses its h1; choosing the item already on screen just closes.
    if (row.to === item.route) closeOutline(true)
    else setOpen(false)
  }

  function onAction(action: PlayerAction, e: MouseEvent) {
    const pointer = e.detail > 0
    if (action.effect === 'mark') {
      markItemDone(m.id, item.key)
      if (pointer) setLabLanded({ route: item.route, key: item.key })
      focusPrimary.current = true
      setReads(n => n + 1)
      refreshShell()
      return
    }
    e.preventDefault()
    let landed: string | null = null
    if (action.effect === 'mark-and-go') {
      markItemDone(m.id, item.key)
      if (pointer) landed = item.key
      refreshShell()
    } else if (action.effect === 'complete-and-go' && item.outcomeId !== undefined) {
      // Today's "Mark this outcome complete": completes the outcome and writes no attempt.
      markOutcomeComplete(m.id, item.outcomeId)
      if (pointer) landed = item.key
      refreshShell()
    }
    navigate(action.to, landed ? { state: { landed } } : undefined)
  }

  return (
    <div className={`player${hidden ? ' is-outline-hidden' : ''}`}>
      <Outline view={view} drawer={!wide} open={drawer.open} landedKey={landedKey}
        onClose={closeOutline} onSelect={onSelect} closeRef={closeRef} />
      <div className="player-main">
        {hidden && (
          <button ref={showRef} type="button" className="btn btn--secondary show-outline" onClick={showOutline}>
            <List aria-hidden="true" />Show outline
          </button>
        )}
        <article ref={articleRef} className={`reading${isLab ? ' reading--wide' : ''}`}>
          {item.kind !== 'task' && (
            <div className={isLab ? 'narrow' : undefined}>
              <h1>{item.title}</h1>
              <p className="item-meta">{item.meta}</p>
            </div>
          )}
          {locked
            ? <Locked moduleId={m.id} />
            : <ItemBody key={item.route} module={m} item={item}
              onQuizSubmitted={() => setQuizSubmitted(item.route)}
              onTaskMarked={() => { setReads(n => n + 1); refreshShell() }} />}
        </article>
        {!locked && (
          <NextBar prev={view.prev} primary={view.primary} quiet={view.quiet} wide={isLab} onAction={onAction}
            primaryRef={primaryRef} />
        )}
      </div>
    </div>
  )
}

function Locked({ moduleId }: { moduleId: string }) {
  return (
    <Card className="lock-card">
      <LockSimple size={28} aria-hidden="true" />
      <p>This opens after the pre-test</p>
      <ButtonLink variant="primary" to={`/m/${moduleId}/test/pre`}>Take the pre-test</ButtonLink>
    </Card>
  )
}

/** One item's body. Mounted fresh for every item (see the key above), so a lab's run and its full-screen flag end with it. */
function ItemBody({ module: m, item, onQuizSubmitted, onTaskMarked }: {
  module: Module
  item: CourseItem
  onQuizSubmitted: () => void
  onTaskMarked: () => void
}) {
  if (item.kind === 'task') return <TaskSheet onMarked={onTaskMarked} />

  const outcome = m.outcomes.find(o => o.id === item.outcomeId)
  if (!outcome) return null

  if (item.kind === 'quiz') {
    return <QuizBody items={outcome.quiz} moduleId={m.id} onSubmit={onQuizSubmitted} />
  }

  const body = outcomeItems(outcome).find(i => `${outcome.id}/${i.id}` === item.key)
  if (!body) return null
  if (body.kind === 'reading') return <ReadingBody reading={body} moduleId={m.id} />
  return <LabBody lab={body} moduleId={m.id} />
}
