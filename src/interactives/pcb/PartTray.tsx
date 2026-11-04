import type { PointerEvent as ReactPointerEvent } from 'react'
import type { PartDef } from '../../lib/pcb'
import type { GestureEvent } from '../../lib/pcbGesture'

export interface PartTrayProps {
  parts: PartDef[]
  /** The part waiting for a tap on the board, if any. */
  armed: string | null
  /** The part marked from the schematic, if it is still in the tray. */
  highlight: string | null
  dragging: string | null
  /** From the keyboard: arm a part, or put it back. */
  onArm: (ref: string | null) => void
  /**
   * Every pointer on a chip, in viewport pixels. The lab feeds these and the
   * board's into one gesture, so a second chip or a finger on the board is a
   * second pointer, never a second drag.
   */
  onPointer: (ref: string, e: GestureEvent) => void
}

/**
 * The parts not yet on the board. Drag one onto the board, or tap it and
 * then tap the board.
 */
export function PartTray({ parts, armed, highlight, dragging, onArm, onPointer }: PartTrayProps) {
  function feed(ref: string, type: GestureEvent['type'], e: ReactPointerEvent<HTMLButtonElement>) {
    if (type === 'down') {
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* a synthetic pointer cannot be captured */ }
    }
    onPointer(ref, { type, id: e.pointerId, p: { x: e.clientX, y: e.clientY } })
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
            data-highlight={highlight === p.ref}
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
