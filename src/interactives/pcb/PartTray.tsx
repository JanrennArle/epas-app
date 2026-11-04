import { useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { PartDef, Pt } from '../../lib/pcb'
import { initialGesture, step } from '../../lib/pcbGesture'
import type { GestureState } from '../../lib/pcbGesture'

export interface PartTrayProps {
  parts: PartDef[]
  /** The part waiting for a tap on the board, if any. */
  armed: string | null
  dragging: string | null
  onArm: (ref: string | null) => void
  /** A drag out of the tray, in client (viewport) pixels. */
  onDrag: (ref: string, client: Pt) => void
  onDrop: (ref: string, client: Pt) => void
  onCancel: () => void
}

/**
 * The parts not yet on the board. Drag one onto the board, or tap it and
 * then tap the board. Each chip runs the same gesture rules as the board, so
 * a second finger, or the browser taking the pointer, drops nothing.
 */
export function PartTray({ parts, armed, dragging, onArm, onDrag, onDrop, onCancel }: PartTrayProps) {
  const gesture = useRef<{ ref: string; s: GestureState } | null>(null)

  function feed(ref: string, type: 'down' | 'move' | 'up' | 'cancel', e: ReactPointerEvent<HTMLButtonElement>) {
    if (type === 'down') {
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* a synthetic pointer cannot be captured */ }
      if (!gesture.current || gesture.current.ref !== ref) gesture.current = { ref, s: initialGesture() }
    }
    const g = gesture.current
    if (!g || g.ref !== ref) return
    const p = { x: e.clientX, y: e.clientY }
    const r = step(g.s, { type, id: e.pointerId, p })
    g.s = r.state
    const a = r.action
    if (a.kind === 'segment') {
      if (a.final) onDrop(ref, a.to)
      else onDrag(ref, a.to)
    } else if (a.kind === 'tap') {
      onArm(armed === ref ? null : ref)
    } else if (dragging === ref && r.state.kind !== 'drag') {
      onCancel()
    }
    if (r.state.kind === 'idle') gesture.current = null
  }

  if (parts.length === 0) {
    return <p style={{ margin: 0, color: 'var(--ink-2)' }}>Every part is on the board.</p>
  }
  return (
    <ul className="pcb-tray" aria-label="Parts still to place">
      {parts.map(p => (
        <li key={p.ref}>
          <button
            type="button"
            className="pcb-part"
            aria-pressed={armed === p.ref}
            data-dragging={dragging === p.ref}
            onPointerDown={e => feed(p.ref, 'down', e)}
            onPointerMove={e => feed(p.ref, 'move', e)}
            onPointerUp={e => feed(p.ref, 'up', e)}
            onPointerCancel={e => feed(p.ref, 'cancel', e)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onArm(armed === p.ref ? null : p.ref)
              }
            }}
          >
            <b>{p.ref}</b>
            <span>{p.value}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
