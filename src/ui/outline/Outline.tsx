import { CaretDown, X } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import type { OutlineRow, PlayerView } from '../../lib/course'
import { ProgressBar } from '../kit'
import { OutlineRows } from './OutlineRows'

const WIDE = '(min-width: 1024px)'

function matches(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches
}

/** Whether the player is at its two-column width (1024 px and up). False where `matchMedia` is missing. */
export function useWide(): boolean {
  const [wide, setWide] = useState(() => matches(WIDE))
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(WIDE)
    const on = () => setWide(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

function stops(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => !el.closest('[hidden]'))
}

/**
 * The module's outline beside the item (design-system.md 7.3), and below 1024 px the
 * same element as a modal drawer (7.4). It draws `playerView`'s sections and adds no
 * order of its own: a table of contents, never an answer pool.
 *
 * - `drawer`: below 1024 px. Then `open` makes it a modal dialog that traps focus, closes
 *   on Escape and on the scrim, and locks the page's scroll; `onClose(true)` asks the
 *   caller to return focus to the Outline button.
 * - From 1024 px it is a pinned column; its close button hides it (`onClose`), and the
 *   caller shows "Show outline".
 */
export function Outline({ view, drawer, open, landedKey, onClose, onSelect, closeRef }: {
  view: PlayerView
  drawer: boolean
  open: boolean
  landedKey: string | null
  onClose: (returnFocus: boolean) => void
  onSelect: (row: OutlineRow) => void
  closeRef: RefObject<HTMLButtonElement | null>
}) {
  const asideRef = useRef<HTMLElement>(null)
  const modal = drawer && open

  // Which sections are open. From 1024 px all start open; below it only the current one.
  // Not item state: the current section is opened again below whenever the item moves.
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(view.sections.map(s => [s.id, !drawer || s.id === view.currentSection])),
  )
  useEffect(() => {
    if (view.currentSection) setExpanded(e => (e[view.currentSection] ? e : { ...e, [view.currentSection]: true }))
  }, [view.currentSection])

  // The drawer, while open: focus to its close button, the current row in view, the page held still,
  // and focus kept inside. Everything is undone when it closes or the player goes away.
  useEffect(() => {
    if (!modal) return
    const aside = asideRef.current
    closeRef.current?.focus()
    aside?.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView?.({ block: 'nearest' })
    document.body.classList.add('outline-open')
    const keepInside = (e: FocusEvent) => {
      if (aside && e.target instanceof Node && !aside.contains(e.target)) closeRef.current?.focus()
    }
    document.addEventListener('focusin', keepInside)
    return () => {
      document.removeEventListener('focusin', keepInside)
      document.body.classList.remove('outline-open')
    }
  }, [modal, closeRef])

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (!modal) return
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose(true)
      return
    }
    if (e.key !== 'Tab' || !asideRef.current) return
    const all = stops(asideRef.current)
    const first = all[0]
    const last = all[all.length - 1]
    if (!first || !last) return
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const dialog = modal ? { role: 'dialog', 'aria-modal': true, 'aria-label': 'Module outline' } as const : {}

  return (
    <>
      <aside id="outline" ref={asideRef} className={`outline${modal ? ' is-open' : ''}`} onKeyDown={onKeyDown}
        inert={drawer && !open} {...dialog}>
        <div className="outline-head">
          <div>
            <h2>{view.title}</h2>
            <p className="meta">{view.meta}</p>
          </div>
          <button ref={closeRef} type="button" className="iconbtn" aria-label="Hide the outline" onClick={() => onClose(true)}>
            <X size={24} aria-hidden="true" />
          </button>
        </div>
        <div className="outline-progress">
          <ProgressBar ticks={view.ticks} label="Module progress" />
          <p className="num">{view.words}</p>
        </div>
        <nav aria-label="Module outline">
          {view.sections.map(s => {
            const isOpen = expanded[s.id] ?? true
            const listId = `outline-${s.id}`
            return (
              <section key={s.id} className="outline-section">
                <h3>
                  <button type="button" className="outline-section-btn" aria-expanded={isOpen} aria-controls={listId}
                    onClick={() => setExpanded(e => ({ ...e, [s.id]: !isOpen }))}>
                    <span className="name">{s.name}</span>
                    {s.count && <span className="count num">{s.count}</span>}
                    <CaretDown size={16} aria-hidden="true" />
                  </button>
                </h3>
                <div id={listId} hidden={!isOpen}>
                  <OutlineRows rows={s.rows} className="outline-items" currentPrefix={null} landingKey={landedKey} onSelect={onSelect} />
                </div>
              </section>
            )
          })}
        </nav>
      </aside>
      {drawer && <div className={`scrim${modal ? ' is-open' : ''}`} aria-hidden="true" onClick={() => onClose(true)} />}
    </>
  )
}
