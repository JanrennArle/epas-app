/**
 * What counts as a tap on the 3D Workbench, as a pure state machine, and
 * which number marker a tap on empty ground means.
 *
 * A tap is a score in two of the Workbench's modes: in Put it back a tap on
 * the wrong part costs that step, and in Find the part the first tap is the
 * answer. So anything that is really a turn or a zoom must never become one:
 *
 * - A pointer that wanders more than its slop at any point in the press is a
 *   drag, even if it comes back to where it started. The scene used to
 *   compare only where the pointer went down with where it came up, so a
 *   student who turned the model and swung back picked a part.
 * - A second pointer at any time makes the whole gesture a pinch. Nothing
 *   lifting after it is a tap, so a pinch with one finger held still never
 *   picks the part under that finger.
 * - Only the primary mouse button taps. The right button pans the camera.
 * - A press held longer than `HOLD_MS` is not a tap: a student who rests a
 *   finger on the model to look is not choosing.
 * - A cancel (the browser taking the pointer, such as for a scroll) drops
 *   the gesture.
 *
 * Touch gets a wider slop than a mouse: a fingertip rolls a few pixels on a
 * tap that a mouse never moves.
 */

export const SLOP_MOUSE = 6
export const SLOP_TOUCH = 12
export const HOLD_MS = 600

export type PointerKind = 'mouse' | 'touch' | 'pen'

export interface TapEvent {
  type: 'down' | 'move' | 'up' | 'cancel'
  id: number
  x: number
  y: number
  /** Milliseconds, from any clock that only moves forward. */
  t: number
  kind: PointerKind
  /** The mouse button for a down; 0 is the primary button. Ignored for touch and pen. */
  button?: number
}

export type TapState =
  | { kind: 'idle' }
  /** One pointer down that may still be a tap. */
  | { kind: 'press'; id: number; x: number; y: number; t: number; slop: number }
  /** Not a tap any more; waits for every pointer in `ids` to lift. */
  | { kind: 'spent'; ids: number[] }

export const IDLE_TAP: TapState = { kind: 'idle' }

export function slopFor(kind: PointerKind): number {
  return kind === 'mouse' ? SLOP_MOUSE : SLOP_TOUCH
}

/** Feeds one pointer event in; `tap` is where a finished tap landed, else null. */
export function stepTap(s: TapState, e: TapEvent): { state: TapState; tap: { x: number; y: number } | null } {
  const none = (state: TapState) => ({ state, tap: null })

  if (e.type === 'cancel') {
    if (s.kind === 'press' && s.id === e.id) return none(IDLE_TAP)
    if (s.kind === 'spent') {
      const ids = s.ids.filter(id => id !== e.id)
      return none(ids.length ? { kind: 'spent', ids } : IDLE_TAP)
    }
    return none(s)
  }

  switch (s.kind) {
    case 'idle': {
      if (e.type !== 'down') return none(s)
      if (e.kind === 'mouse' && (e.button ?? 0) !== 0) return none({ kind: 'spent', ids: [e.id] })
      return none({ kind: 'press', id: e.id, x: e.x, y: e.y, t: e.t, slop: slopFor(e.kind) })
    }
    case 'press': {
      if (e.id !== s.id) {
        // A second pointer: a pinch from here on, and nothing in it taps.
        if (e.type === 'down') return none({ kind: 'spent', ids: [s.id, e.id] })
        return none(s)
      }
      if (e.type === 'down') return none(s)
      const far = Math.hypot(e.x - s.x, e.y - s.y) > s.slop
      if (e.type === 'move') return none(far ? { kind: 'spent', ids: [s.id] } : s)
      // Lifted.
      if (far || e.t - s.t > HOLD_MS) return none(IDLE_TAP)
      return { state: IDLE_TAP, tap: { x: e.x, y: e.y } }
    }
    case 'spent': {
      if (e.type === 'down') return none(s.ids.includes(e.id) ? s : { kind: 'spent', ids: [...s.ids, e.id] })
      if (e.type === 'up') {
        const ids = s.ids.filter(id => id !== e.id)
        return none(ids.length ? { kind: 'spent', ids } : IDLE_TAP)
      }
      return none(s)
    }
  }
}

/**
 * The marker a tap on empty ground was aimed at: the nearest one whose centre
 * is within `radius` px of the tap, or null. Only for a tap that hit no part,
 * so a tap that lands on a part is never moved onto a neighbour's number.
 */
export function nearestMarker(
  markers: ReadonlyArray<{ id: string; x: number; y: number }>,
  x: number,
  y: number,
  radius: number,
): string | null {
  let best: string | null = null
  let bestD = radius
  for (const m of markers) {
    const d = Math.hypot(m.x - x, m.y - y)
    if (d <= bestD) {
      best = m.id
      bestD = d
    }
  }
  return best
}
