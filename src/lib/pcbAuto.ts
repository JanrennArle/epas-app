import type { Board, Pt, Trace } from './pcb'

/**
 * The auto route's rules, kept apart from any layout: this file never holds or
 * imports one. The layouts live in src/pcb-auto/, which only the PCB-only
 * teaching file imports (see the note there).
 */

const samePoints = (a: Pt[], b: Pt[]): boolean =>
  a.length === b.length && a.every((p, i) => p.x === b[i]?.x && p.y === b[i]?.y)

/**
 * True when the board still holds any trace the auto route laid, matched by its
 * corners rather than its id, so it holds after a reload and after Undo. A
 * board like that is the auto route's work, not the student's, and its check
 * is never recorded.
 */
export function autoRouted(b: Board, auto: Board | undefined): boolean {
  if (!auto || auto.circuit !== b.circuit) return false
  return b.traces.some(t => auto.traces.some(a => samePoints(t.points, a.points)))
}

/** A fresh copy of the auto-routed board, never passed: it still has to be checked. */
export function withAutoRoute(auto: Board): Board {
  return {
    circuit: auto.circuit,
    placements: auto.placements.map(p => ({ ref: p.ref, rot: p.rot, at: { ...p.at } })),
    traces: auto.traces.map((t): Trace => ({ id: t.id, width: t.width, points: t.points.map(p => ({ ...p })) })),
    passed: false,
  }
}
