/**
 * The PCB layout screen's pointer rules, as a pure state machine.
 *
 * Coordinates are screen pixels; the screen converts them to board
 * millimetres itself. The machine only decides what a stream of pointer
 * events means:
 *
 * - One pointer pressed and released without moving more than `SLOP` px is a
 *   tap.
 * - One pointer that moves more than `SLOP` px is a segment: a drag from where
 *   it went down to where it is now, committed (`final: true`) when it lifts.
 * - A second pointer, at any time, turns the gesture into pan and zoom and
 *   throws the segment away. Nothing a pinch does ever becomes a segment or a
 *   tap, including the last finger lifting after it, so a student who pinches
 *   mid-route never lays a stray corner.
 * - A cancel (the browser taking the pointer away) discards everything.
 */

import type { Pt } from './pcb'

/** How far a pointer may wander, in px, and still be a tap. */
export const SLOP = 6

export type GestureState =
  | { kind: 'idle' }
  /** One pointer down, not yet moved past the slop. */
  | { kind: 'press'; id: number; start: Pt; last: Pt }
  /** One pointer dragging: a segment from `start`. */
  | { kind: 'drag'; id: number; start: Pt; last: Pt }
  /**
   * Two or more pointers have been down. Stays here, doing nothing for a lone
   * finger, until every pointer has lifted. `pts` is each pointer's last
   * position, in the order they went down.
   */
  | { kind: 'pinch'; pts: Array<{ id: number; p: Pt }> }

export type GestureAction =
  | { kind: 'none' }
  | { kind: 'segment'; from: Pt; to: Pt; final: boolean }
  /**
   * Apply as: pan by (dx, dy), then scale by `scale` about `about`. Together
   * that keeps the board point under the fingers' old centre under their new
   * centre, grown by the change in their spread.
   */
  | { kind: 'panzoom'; dx: number; dy: number; scale: number; about: Pt }
  | { kind: 'tap'; p: Pt }

export type GestureEvent = { type: 'down' | 'move' | 'up' | 'cancel'; id: number; p: Pt }

const IDLE: GestureState = { kind: 'idle' }
const NONE: GestureAction = { kind: 'none' }

export function initialGesture(): GestureState {
  return IDLE
}

const copy = (p: Pt): Pt => ({ x: p.x, y: p.y })
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y)
const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

/** The pan and zoom from the first two pointers' old positions to their new ones. */
function panzoom(before: Array<{ id: number; p: Pt }>, after: Array<{ id: number; p: Pt }>): GestureAction {
  const a0 = before[0]
  const b0 = before[1]
  const a1 = after[0]
  const b1 = after[1]
  if (!a0 || !b0 || !a1 || !b1 || a0.id !== a1.id || b0.id !== b1.id) return NONE
  const c0 = mid(a0.p, b0.p)
  const c1 = mid(a1.p, b1.p)
  const d0 = dist(a0.p, b0.p)
  const d1 = dist(a1.p, b1.p)
  const scale = d0 > 0 && d1 > 0 ? d1 / d0 : 1
  return { kind: 'panzoom', dx: c1.x - c0.x, dy: c1.y - c0.y, scale, about: c1 }
}

export function step(s: GestureState, e: GestureEvent): { state: GestureState; action: GestureAction } {
  const p = copy(e.p)
  if (e.type === 'cancel') {
    // A pointer we are not tracking cannot cancel anything.
    if (s.kind === 'idle') return { state: s, action: NONE }
    if ((s.kind === 'press' || s.kind === 'drag') && s.id !== e.id) return { state: s, action: NONE }
    if (s.kind === 'pinch' && !s.pts.some(x => x.id === e.id)) return { state: s, action: NONE }
    // Back to idle. Any finger still down is no longer tracked, so its moves
    // and its lift are ignored rather than read as a fresh drag.
    return { state: IDLE, action: NONE }
  }

  switch (s.kind) {
    case 'idle':
      if (e.type === 'down') return { state: { kind: 'press', id: e.id, start: p, last: p }, action: NONE }
      return { state: s, action: NONE }

    case 'press':
    case 'drag': {
      if (e.id !== s.id) {
        if (e.type !== 'down') return { state: s, action: NONE }
        // A second finger: pan and zoom from here on, and the segment is gone.
        // The zero pan tells the screen to drop its preview now, not on the
        // next move.
        const pts = [{ id: s.id, p: copy(s.last) }, { id: e.id, p }]
        return { state: { kind: 'pinch', pts }, action: { kind: 'panzoom', dx: 0, dy: 0, scale: 1, about: mid(s.last, p) } }
      }
      if (e.type === 'down') return { state: s, action: NONE }
      if (s.kind === 'press') {
        if (e.type === 'move') {
          if (dist(p, s.start) <= SLOP) return { state: { ...s, last: p }, action: NONE }
          return {
            state: { kind: 'drag', id: s.id, start: s.start, last: p },
            action: { kind: 'segment', from: copy(s.start), to: p, final: false },
          }
        }
        // Lifted within the slop.
        return { state: IDLE, action: { kind: 'tap', p } }
      }
      if (e.type === 'move') {
        return { state: { ...s, last: p }, action: { kind: 'segment', from: copy(s.start), to: p, final: false } }
      }
      return { state: IDLE, action: { kind: 'segment', from: copy(s.start), to: p, final: true } }
    }

    case 'pinch': {
      const i = s.pts.findIndex(x => x.id === e.id)
      if (e.type === 'down') {
        if (i >= 0) return { state: s, action: NONE }
        return { state: { kind: 'pinch', pts: [...s.pts, { id: e.id, p }] }, action: NONE }
      }
      if (i < 0) return { state: s, action: NONE }
      if (e.type === 'up') {
        const pts = s.pts.filter(x => x.id !== e.id)
        return { state: pts.length === 0 ? IDLE : { kind: 'pinch', pts }, action: NONE }
      }
      // A move: compare the first two pointers before and after it.
      const pts = s.pts.map(x => (x.id === e.id ? { id: x.id, p } : x))
      return { state: { kind: 'pinch', pts }, action: panzoom(s.pts, pts) }
    }
  }
}

/**
 * One gesture shared by every surface of the lab: the board and each chip in
 * the parts tray. Every pointer, wherever it lands, feeds the same machine, so
 * a second finger anywhere (another chip, the board during a tray drag) is a
 * second pointer and turns the gesture into pan and zoom, never a second drag.
 * `source` is where the first pointer of the gesture went down; it says what
 * the gesture's segment or tap belongs to, and clears when every pointer is
 * up. Events must all be in one coordinate frame (the viewport's).
 */
export interface SharedGesture<S> {
  g: GestureState
  source: S | null
}

export function initialShared<S>(): SharedGesture<S> {
  return { g: IDLE, source: null }
}

export function sharedStep<S>(
  s: SharedGesture<S>,
  e: GestureEvent,
  from: S,
): { state: SharedGesture<S>; action: GestureAction; source: S | null } {
  const source = s.g.kind === 'idle' && e.type === 'down' ? from : s.source
  const r = step(s.g, e)
  return {
    state: { g: r.state, source: r.state.kind === 'idle' ? null : source },
    action: r.action,
    source,
  }
}
