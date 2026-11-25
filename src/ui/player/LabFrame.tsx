import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowsInSimple, ArrowsOutSimple } from '@phosphor-icons/react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * The frame around a simulation (design-system.md 7.13): a head with the lab's name and
 * a quiet "Full screen" button, and the simulation itself, untouched, at full frame width.
 *
 * Full screen is a class on this same mounted element, never a route change and never a
 * second tree, so the simulation inside is not remounted and its run survives the trip.
 * The flag lives here, inside the item body the player keys by route, so it cannot
 * survive into another item either. While full screen the frame is a modal dialog:
 * Escape leaves, focus is kept inside, and the page under it does not scroll.
 */
export function LabFrame({ name, children }: { name: string; children: ReactNode }) {
  const [full, setFull] = useState(false)
  const frameRef = useRef<HTMLElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!full) return
    const frame = frameRef.current
    document.body.classList.add('lab-fullscreen')
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      e.preventDefault()
      setFull(false)
    }
    const keepInside = (e: FocusEvent) => {
      if (frame && e.target instanceof Node && !frame.contains(e.target)) buttonRef.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('focusin', keepInside)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('focusin', keepInside)
      document.body.classList.remove('lab-fullscreen')
    }
  }, [full])

  // Tab and Shift+Tab wrap inside the frame while it covers the page.
  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (!full || e.key !== 'Tab' || !frameRef.current) return
    const stops = [...frameRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    const first = stops[0]
    const last = stops[stops.length - 1]
    if (!first || !last) return
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const dialog = full ? { role: 'dialog', 'aria-modal': true } as const : {}

  return (
    <section ref={frameRef} className={`lab-frame${full ? ' is-fullscreen' : ''}`} aria-label={name}
      onKeyDown={onKeyDown} {...dialog}>
      <div className="lab-frame-head">
        <span className="lab-frame-name">{name}</span>
        <button ref={buttonRef} type="button" className="btn btn--quiet" onClick={() => setFull(f => !f)}>
          {full ? <ArrowsInSimple size={20} aria-hidden="true" /> : <ArrowsOutSimple size={20} aria-hidden="true" />}
          {full ? 'Exit full screen' : 'Full screen'}
        </button>
      </div>
      <div className="lab-frame-body">{children}</div>
    </section>
  )
}
