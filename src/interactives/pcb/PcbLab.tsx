import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  ArrowCounterClockwise, ArrowsIn, ArrowClockwise, MagicWand, MagnifyingGlassMinus, MagnifyingGlassPlus, Trash, X,
} from '@phosphor-icons/react'
import { CIRCUITS, CIRCUIT_ORDER } from '../../content/pcb/circuits'
import { applyEdit, circuitOf, connectionsToMake, emptyBoard, ratLines } from '../../lib/pcb'
import type { Board, BoardCircuitId, CircuitId, Placement, Pt } from '../../lib/pcb'
import { editDesign } from '../../lib/design'
import type { DesignEdit } from '../../lib/design'
import { checkBoard, nextAttempt, pcbEvidence } from '../../lib/pcbCheck'
import { autoRouted, withAutoRoute } from '../../lib/pcbAuto'
import { boardPdf } from '../../lib/pcbPdf'
import type { CheckResult } from '../../lib/pcbCheck'
import { initialShared, sharedStep } from '../../lib/pcbGesture'
import type { GestureAction, GestureEvent, SharedGesture } from '../../lib/pcbGesture'
import {
  beginRoute, commitLift, footprintOf, forHistory, nearestCopper, originFor, partAt, partBox, placeCentred, planLift, rotateInPlace,
  settleLoaded,
} from '../../lib/pcbTouch'
import type { Lift, Route } from '../../lib/pcbTouch'
import { clearBoard, loadBoard, loadState, recordSim, saveBoard } from '../../lib/store'
import { PlateButton } from '../../ui/board/Plate'
import { downloadPdf } from '../../ui/download'
import type { InteractiveProps } from '../types'
import { BoardView } from './BoardView'
import type { Marker, View } from './BoardView'
import { PartTray } from './PartTray'
import { SchematicEditor } from './SchematicEditor'
import { SchematicView } from './SchematicView'

type Mode = 'place' | 'route' | 'schematic'
const MODES: { id: Mode; label: string }[] = [
  { id: 'place', label: 'Place' },
  { id: 'route', label: 'Route' },
  { id: 'schematic', label: 'Schematic' },
]

/**
 * How near copper a finger must land to start a route, in screen px: a 44 px
 * target round the copper, whatever the zoom. At whole-board zoom on a phone
 * a pad is 11 to 20 px across, smaller than a thumb, so the reach is what
 * makes a trace startable; the nearest copper wins, and the route visibly
 * starts from that pad's centre. The same reach picks a part to move or a
 * trace to select.
 */
const START_PX = 22
/**
 * How near copper a lift must be to end the route there, in px. Much tighter
 * than the start, because the magnifier shows the finger exactly where it is,
 * and a loose end would capture corners meant to pass beside a pad.
 */
const LAND_PX = 8
/** Undo keeps this many earlier boards. */
const UNDO = 100
/** Where a pointer went down: the board, or one chip of the tray. */
type Source = { kind: 'board' } | { kind: 'tray'; ref: string }
const BOARD: Source = { kind: 'board' }

/** Saves are at most this often, in ms. */
const SAVE_MS = 1000

type Drag =
  | { kind: 'route'; route: Route; lift: Lift; finger: Pt }
  | { kind: 'move'; ref: string; grab: Pt; centre: Pt }
  | { kind: 'pan'; last: Pt }
  | { kind: 'tray'; ref: string; centre: Pt | null }

interface Checked {
  result: CheckResult
  /** The exact board the check ran on, so a later edit shows the list is out of date. */
  board: Board
}

interface LabState {
  id: BoardCircuitId
  board: Board
  history: Board[]
  mode: Mode
  view: View | null
  /** True once the student has panned or zoomed, so a resize keeps their view. */
  moved: boolean
  size: { w: number; h: number } | null
  drag: Drag | null
  route: Route | null
  armed: string | null
  selPart: string | null
  selTrace: string | null
  checked: Checked | null
  focusErr: number | null
  saveFailed: boolean
  confirmClear: boolean
  note: string | null
  /**
   * The part last tapped in the schematic, marked on the board or in the tray.
   * It only marks: nothing about it moves, places or routes a part.
   */
  highlight: string | null
}

/**
 * The saved board, or an empty one. A saved board that a recorded Check of
 * this circuit passed, and that still passes, is passed again silently, so
 * coming back to it does not mean another Check (and another attempt) to
 * print it. Every record is read, unfiltered.
 */
function boardFor(id: BoardCircuitId): Board {
  const saved = loadBoard(id)
  return saved ? settleLoaded(saved, loadState().sims) : emptyBoard(id)
}

function fresh(id: BoardCircuitId): LabState {
  const board = boardFor(id)
  // A free design with nothing drawn yet opens on its schematic: that is where it starts.
  const mode: Mode = id === 'free' && (board.design?.parts.length ?? 0) === 0 ? 'schematic' : 'place'
  return {
    id, board, history: [], mode, view: null, moved: false, size: null, drag: null, route: null,
    armed: null, selPart: null, selTrace: null, checked: null, focusErr: null, saveFailed: false, confirmClear: false, note: null,
    highlight: null,
  }
}

/** The whole board in view, with a little margin round it. */
function fit(b: Board, w: number, h: number): View {
  const c = circuitOf(b) ?? CIRCUITS.starter
  const margin = 3
  const s = Math.min(w / (c.board.w + 2 * margin), h / (c.board.h + 2 * margin))
  return { s, tx: (w - c.board.w * s) / 2, ty: (h - c.board.h * s) / 2 }
}

/** Today as YYYY-MM-DD in the phone's own time zone, for the print file's header. */
function today(): string {
  const d = new Date()
  const two = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

let traceCount = 0
function newTraceId(b: Board): string {
  let id = ''
  do id = `t${Date.now().toString(36)}${(traceCount++).toString(36)}`
  while (b.traces.some(t => t.id === id))
  return id
}

/** The parts of a board a save keeps, in a fixed form: a free board's design included. */
function canon(b: Board): string {
  return JSON.stringify([
    b.placements.map(p => [p.ref, p.at.x, p.at.y, p.rot]),
    b.traces.map(t => [t.id, t.width, t.points.map(q => [q.x, q.y])]),
    b.design ?? null,
  ])
}

/** True when the saved copy reads back as this board: a full or blocked storage drops the write silently. */
function savedAs(b: Board): boolean {
  const back = loadBoard(b.circuit)
  return !!back && canon(back) === canon(b)
}

/**
 * `autoRoutes` is passed only by src/pcb-main.tsx, the PCB-only teaching file.
 * The registry passes InteractiveProps alone, so in the app the lab has no
 * auto route and no layout reaches its bundle.
 */
export function PcbLab({ onEvent, autoRoutes }: InteractiveProps & { autoRoutes?: Partial<Record<CircuitId, Board>> }) {
  const [initial] = useState(() => fresh('starter'))
  const st = useRef<LabState>(initial)
  const [, render] = useReducer((n: number) => n + 1, 0)
  const gesture = useRef<SharedGesture<Source>>(initialShared())
  const svgRef = useRef<SVGSVGElement | null>(null)
  const save = useRef<{ timer: number | null; last: number; dirty: boolean }>({ timer: null, last: 0, dirty: false })

  function set(patch: Partial<LabState>) {
    st.current = { ...st.current, ...patch }
    render()
  }

  function flush() {
    const sv = save.current
    if (sv.timer !== null) {
      window.clearTimeout(sv.timer)
      sv.timer = null
    }
    if (!sv.dirty) return
    const b = st.current.board
    saveBoard(b)
    sv.dirty = false
    sv.last = Date.now()
    const ok = savedAs(b)
    if (ok !== !st.current.saveFailed) set({ saveFailed: !ok })
  }

  function scheduleSave() {
    const sv = save.current
    sv.dirty = true
    if (sv.timer !== null) return
    const wait = Math.max(0, SAVE_MS - (Date.now() - sv.last))
    sv.timer = window.setTimeout(flush, wait)
  }

  // Save on leaving: unmounting, the tab going to the background, or the page closing.
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', hide)
      flush()
    }
    // flush reads everything through refs, so the listeners never go stale.
  }, [])

  /** Replaces the board with an edited one: one undo step, a save soon. */
  function commit(next: Board, patch: Partial<LabState> = {}) {
    const s = st.current
    if (next === s.board) {
      set(patch)
      return
    }
    // A pass belongs to the board it was checked on: Undo never brings one back.
    set({ board: next, history: [...s.history, forHistory(s.board)].slice(-UNDO), note: null, ...patch })
    scheduleSave()
  }

  function undo() {
    const s = st.current
    const prev = s.history[s.history.length - 1]
    if (!prev) return
    gesture.current = initialShared()
    // A route in progress carries on from its trace's last corner, if that trace survived.
    let route: Route | null = null
    if (s.route?.traceId) {
      const t = prev.traces.find(x => x.id === s.route?.traceId)
      const last = t?.points[t.points.length - 1]
      if (t && last) route = { ...s.route, anchor: last }
    }
    set({
      board: prev, history: s.history.slice(0, -1), route, drag: null, note: null,
      selPart: prev.placements.some(p => p.ref === s.selPart) ? s.selPart : null,
      selTrace: prev.traces.some(t => t.id === s.selTrace) ? s.selTrace : null,
    })
    scheduleSave()
  }

  function switchCircuit(id: BoardCircuitId) {
    if (id === st.current.id) return
    flush()
    const size = st.current.size
    const next = fresh(id)
    gesture.current = initialShared()
    // A free design keeps the mode `fresh` chose for it; a fixed circuit keeps the student's.
    const mode = id === 'free' ? next.mode : st.current.mode === 'schematic' && st.current.id === 'free' ? 'place' : st.current.mode
    st.current = { ...next, mode, size, view: size ? fit(next.board, size.w, size.h) : null, moved: false }
    render()
  }

  function switchMode(mode: Mode) {
    gesture.current = initialShared()
    set({ mode, drag: null, route: null, armed: null, selPart: null, selTrace: null })
  }

  // ---- the view --------------------------------------------------------------

  function clampView(v: View): View {
    const s = st.current
    const size = s.size
    if (!size) return v
    const base = fit(s.board, size.w, size.h)
    const c = (circuitOf(s.board) ?? CIRCUITS.starter).board
    const sc = Math.min(Math.max(v.s, base.s * 0.6), Math.max(base.s * 10, 60))
    const keep = 40
    return {
      s: sc,
      tx: Math.min(size.w - keep, Math.max(keep - c.w * sc, v.tx)),
      ty: Math.min(size.h - keep, Math.max(keep - c.h * sc, v.ty)),
    }
  }

  function zoomAbout(v: View, k: number, about: Pt): View {
    const target = clampView({ ...v, s: v.s * k })
    const kk = target.s / v.s
    return clampView({ s: target.s, tx: about.x - kk * (about.x - v.tx), ty: about.y - kk * (about.y - v.ty) })
  }

  function onSize(w: number, h: number) {
    const s = st.current
    if (w <= 0 || h <= 0) return
    if (s.size && Math.abs(s.size.w - w) < 1 && Math.abs(s.size.h - h) < 1) return
    // Untouched, the whole board stays in view. Once the student has panned
    // or zoomed (a phone turned on its side mid-route), keep their zoom and
    // keep the board point at the middle of the view in the middle.
    if (!s.moved || !s.view || !s.size) {
      set({ size: { w, h }, view: fit(s.board, w, h) })
      return
    }
    const v = s.view
    const next = { s: v.s, tx: v.tx + (w - s.size.w) / 2, ty: v.ty + (h - s.size.h) / 2 }
    st.current = { ...s, size: { w, h } }
    set({ view: clampView(next) })
  }

  function onWheel(p: Pt, deltaY: number) {
    const v = st.current.view
    if (!v) return
    set({ view: zoomAbout(v, Math.exp(-deltaY * 0.0015), local(p)), moved: true })
  }

  function zoomBy(k: number) {
    const s = st.current
    if (!s.view || !s.size) return
    set({ view: zoomAbout(s.view, k, { x: s.size.w / 2, y: s.size.h / 2 }), moved: true })
  }

  function toWorld(p: Pt): Pt {
    const v = st.current.view ?? { s: 1, tx: 0, ty: 0 }
    return { x: (p.x - v.tx) / v.s, y: (p.y - v.ty) / v.s }
  }
  const px = (n: number): number => n / (st.current.view?.s ?? 1)
  /** A viewport point in the board view's own pixels. */
  function local(p: Pt): Pt {
    const r = svgRef.current?.getBoundingClientRect()
    return r ? { x: p.x - r.left, y: p.y - r.top } : p
  }

  // ---- pointers ----------------------------------------------------------------
  // The board and every tray chip feed one gesture, in viewport pixels. A
  // second pointer anywhere is pan and zoom, so a second chip or a finger on
  // the board during a tray drag never becomes a second drag.

  function onPointer(e: GestureEvent, from: Source) {
    const r = sharedStep(gesture.current, e, from)
    gesture.current = r.state
    if (r.source) act(r.action, r.source)
    // Anything that stops a single-finger drag (a second finger, a cancel)
    // throws its preview away, a tray part included. A route keeps the
    // corners already laid.
    if (st.current.drag && r.state.g.kind !== 'drag') set({ drag: null })
  }

  function act(a: GestureAction, src: Source) {
    const s = st.current
    if (a.kind === 'none') return
    if (a.kind === 'panzoom') {
      if (!s.view) return
      const panned = { ...s.view, tx: s.view.tx + a.dx, ty: s.view.ty + a.dy }
      set({ view: zoomAbout(panned, a.scale, local(a.about)), drag: null, moved: true })
      return
    }
    if (src.kind === 'tray') {
      if (a.kind === 'tap') set({ armed: s.armed === src.ref ? null : src.ref, selPart: null })
      else if (a.final) onTrayDrop(src.ref, a.to)
      else onTrayDrag(src.ref, a.to)
      return
    }
    if (a.kind === 'tap') {
      tap(toWorld(local(a.p)))
      return
    }
    a = { ...a, from: local(a.from), to: local(a.to) }
    // A segment: the first one decides what the drag is.
    let drag = s.drag
    if (!drag) {
      drag = startDrag(a.from)
      if (!drag) return
    }
    const w = toWorld(a.to)
    if (drag.kind === 'pan') {
      if (!s.view) return
      set({ view: clampView({ ...s.view, tx: s.view.tx + a.to.x - drag.last.x, ty: s.view.ty + a.to.y - drag.last.y }), drag: a.final ? null : { kind: 'pan', last: a.to }, moved: true })
      return
    }
    if (drag.kind === 'route') {
      const lift = planLift(s.board, drag.route, w, px(LAND_PX))
      if (!a.final) {
        set({ drag: { ...drag, lift, finger: a.to } })
        return
      }
      const done = commitLift(s.board, drag.route, lift, newTraceId(s.board))
      commit(done.board, { drag: null, route: done.route, selTrace: null })
      return
    }
    if (drag.kind === 'move') {
      const centre = { x: w.x - drag.grab.x, y: w.y - drag.grab.y }
      if (!a.final) {
        set({ drag: { ...drag, centre } })
        return
      }
      commit(placeCentred(s.board, drag.ref, centre), { drag: null, selPart: drag.ref })
    }
  }

  function startDrag(from: Pt): Drag | null {
    const s = st.current
    const w0 = toWorld(from)
    if (s.mode === 'place') {
      const ref = partAt(s.board, w0, px(START_PX) / 2)
      const pl = ref ? s.board.placements.find(p => p.ref === ref) : undefined
      const fp = ref ? footprintOf(s.board, ref) : undefined
      if (ref && pl && fp) {
        const b = partBox(fp, pl.at, pl.rot)
        const c = { x: b.x + b.w / 2, y: b.y + b.h / 2 }
        set({ selPart: ref, armed: null })
        return { kind: 'move', ref, grab: { x: w0.x - c.x, y: w0.y - c.y }, centre: c }
      }
    } else if (s.mode === 'route') {
      const route = beginRoute(s.board, w0, px(START_PX), s.route)
      if (route) return { kind: 'route', route, lift: { points: [], ends: null }, finger: from }
    }
    return { kind: 'pan', last: from }
  }

  function tap(w: Pt) {
    const s = st.current
    if (s.mode === 'place') {
      if (s.armed) {
        const ref = s.armed
        commit(placeCentred(s.board, ref, w), { armed: null, selPart: ref })
        return
      }
      set({ selPart: partAt(s.board, w, px(START_PX) / 2) })
      return
    }
    if (s.mode === 'route') {
      // A tap selects the trace under it. Anywhere else it puts the route down.
      const hit = nearestCopper(s.board, w, px(START_PX) / 2)
      const t = hit?.kind === 'trace' ? hit.id : null
      set({ selTrace: t, route: t ? s.route : null })
    }
  }

  // ---- dragging out of the tray ----------------------------------------------

  function trayPoint(client: Pt): Pt | null {
    const el = svgRef.current
    if (!el) return null
    const r = el.getBoundingClientRect()
    if (client.x < r.left || client.x > r.right || client.y < r.top || client.y > r.bottom) return null
    return toWorld({ x: client.x - r.left, y: client.y - r.top })
  }

  function onTrayDrag(ref: string, client: Pt) {
    set({ drag: { kind: 'tray', ref, centre: trayPoint(client) }, armed: null })
  }

  function onTrayDrop(ref: string, client: Pt) {
    const centre = trayPoint(client)
    if (!centre) {
      set({ drag: null })
      return
    }
    commit(placeCentred(st.current.board, ref, centre), { drag: null, selPart: ref })
  }

  // ---- buttons ---------------------------------------------------------------

  function rotate() {
    const s = st.current
    if (s.selPart) commit(rotateInPlace(s.board, s.selPart))
  }
  function removePart() {
    const s = st.current
    if (s.selPart) commit(applyEdit(s.board, { kind: 'unplace', ref: s.selPart }), { selPart: null })
  }
  function deleteTrace() {
    const s = st.current
    if (!s.selTrace) return
    const id = s.selTrace
    commit(applyEdit(s.board, { kind: 'deleteTrace', id }), { selTrace: null, route: s.route?.traceId === id ? null : s.route })
  }

  function runCheck() {
    flush()
    gesture.current = initialShared()
    const s = st.current
    const b = s.board
    const result = checkBoard(b)
    // A board that still holds auto-routed copper is not the student's work:
    // it is checked, so it can be printed, and never recorded or reported.
    // A free design is the student's own practice circuit, not one of the
    // fixed boards the research reads, so its checks are never recorded.
    const fixed: CircuitId | null = b.circuit === 'free' ? null : b.circuit
    if (fixed && !autoRouted(b, autoRoutes?.[fixed])) {
      // Every record so far, unfiltered, so a retake or a Start over never restarts the count.
      const attempt = nextAttempt(loadState().sims, fixed)
      const evidence = pcbEvidence(fixed, result, attempt)
      const score = result.passed ? 1 : 0
      recordSim({ simId: 'pcb', moduleId: 'labs', score, at: new Date().toISOString(), evidence })
      onEvent?.({ type: 'complete', score, evidence })
    }
    const board = result.passed ? { ...b, passed: true } : b
    set({ board, checked: { result, board }, focusErr: null, route: null, drag: null, note: null })
    if (board !== b) {
      save.current.dirty = true
      flush()
    }
  }

  /**
   * Save PDF. Only a passed board shows the button, and `boardPdf` checks the
   * board again and refuses one that does not pass, so a stale pass can never
   * print. It records nothing: a print is not an attempt.
   */
  function savePdf() {
    const b = st.current.board
    const code = loadState().participant.code
    const tail = code.replace(/[^A-Za-z0-9]/g, '').slice(-6)
    // Only a board that fails its check needs a new one. Anything else that
    // stops the file is a fault in the app, not in the student's board, so the
    // pass stays and the teacher is told.
    if (!b.passed || !checkBoard(b).passed) {
      set({ board: { ...b, passed: false }, note: 'This board needs to pass a new check before it can be saved for printing.' })
      return
    }
    let pdf: string
    try {
      pdf = boardPdf(b, { code, date: today() })
    } catch (error) {
      console.error('The PCB print file could not be made.', error)
      set({ note: "This board's print file could not be made. Tell your teacher." })
      return
    }
    downloadPdf(`epas-pcb-${b.circuit}-${tail}.pdf`, pdf)
    set({ note: 'Saved. Print it at 100% (actual size) and measure the 50 mm bar before you etch.' })
  }

  function focusError(i: number, at: Pt) {
    const s = st.current
    if (!s.view || !s.size) return
    const base = fit(s.board, s.size.w, s.size.h)
    // Close enough to see the spot on a phone; on a wide screen the whole board is already legible.
    const sc = Math.max(s.view.s, Math.min(base.s * 2, 24))
    set({ focusErr: i, moved: true, view: clampView({ s: sc, tx: s.size.w / 2 - at.x * sc, ty: s.size.h / 2 - at.y * sc }) })
  }

  /**
   * A change to a free design's schematic, parts or board size. It is a board
   * edit like any other, so Undo takes it back. A new board size brings the
   * whole board into view unless the student has moved the view themselves.
   */
  function editFree(e: DesignEdit) {
    const s = st.current
    const next = editDesign(s.board, e)
    if (next === s.board) return
    const refs = new Set(next.design?.parts.map(p => p.ref) ?? [])
    const view = e.kind === 'board' && s.size && !s.moved ? fit(next, s.size.w, s.size.h) : s.view
    commit(next, {
      view,
      checked: null,
      selPart: s.selPart && refs.has(s.selPart) ? s.selPart : null,
      highlight: s.highlight && refs.has(s.highlight) ? s.highlight : null,
      armed: s.armed && refs.has(s.armed) ? s.armed : null,
    })
  }

  /** Places every part and lays the copper from the teaching file's layout. Undo puts the student's board back. */
  function autoRoute() {
    const s = st.current
    const auto = s.id === 'free' ? undefined : autoRoutes?.[s.id]
    if (!auto) return
    gesture.current = initialShared()
    commit(withAutoRoute(auto), {
      checked: null, focusErr: null, route: null, drag: null, armed: null, selPart: null, selTrace: null,
      note: 'Auto route placed every part and laid the copper. Undo puts your own board back. A check of an auto-routed board is not recorded.',
    })
  }

  function startOver() {
    const s = st.current
    clearBoard(s.id)
    save.current.dirty = false
    gesture.current = initialShared()
    set({ board: emptyBoard(s.id), history: [], checked: null, focusErr: null, route: null, drag: null, armed: null, selPart: null, selTrace: null, confirmClear: false, saveFailed: false, note: null, highlight: null })
  }

  // ---- drawing ---------------------------------------------------------------

  const s = st.current
  const board = s.board
  const circuit = circuitOf(board) ?? CIRCUITS.starter
  const rats = useMemo(() => ratLines(board), [board])
  // Connections still to make, a part still in the tray included, so an empty board never reads "0 left".
  const left = useMemo(() => connectionsToMake(board), [board])
  const unplaced = circuit.parts.filter(p => !board.placements.some(pl => pl.ref === p.ref))
  const drag = s.drag

  let ghost: Placement | null = null
  if (drag && (drag.kind === 'move' || drag.kind === 'tray') && drag.centre) {
    const fp = footprintOf(board, drag.ref)
    const rot = board.placements.find(p => p.ref === drag.ref)?.rot ?? 0
    if (fp) ghost = { ref: drag.ref, rot, at: originFor(fp, rot, drag.centre) }
  }
  const preview = drag?.kind === 'route'
    ? { points: [drag.route.anchor, ...drag.lift.points], width: drag.route.width, lands: drag.lift.ends !== null }
    : null
  const magnifier = drag?.kind === 'route'
    ? { finger: drag.finger, point: drag.lift.points[drag.lift.points.length - 1] ?? drag.route.anchor }
    : null

  const checked = s.checked
  const stale = !!checked && checked.board !== board
  // A part still in the tray has no place on the board to mark.
  const trayMessages = new Set(circuit.parts.map(p => `${p.ref} is not on the board yet.`))
  const errors = checked?.result.errors ?? []
  const markers: Marker[] = errors.flatMap((e, i) => (trayMessages.has(e.message) ? [] : [{ n: i + 1, at: e.at, warning: !!e.warning, focus: s.focusErr === i }]))
  const problems = errors.filter(e => !e.warning).length
  const warnings = errors.length - problems
  const selTraceExists = !!s.selTrace && board.traces.some(t => t.id === s.selTrace)
  const auto = s.id === 'free' ? undefined : autoRoutes?.[s.id]
  const isAuto = autoRouted(board, auto)
  const practice = s.id === 'free'

  return (
    <section aria-label="PCB layout" className="pcb">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 220px', maxWidth: 420 }}>
          <span className="label">Circuit</span>
          <select
            value={s.id}
            onChange={e => switchCircuit(e.target.value as BoardCircuitId)}
            style={{ flex: 1, minHeight: 44, padding: '0 10px', font: 'inherit', color: 'var(--ink)', background: 'var(--surface)', border: '2px solid var(--line)', borderRadius: 3 }}
          >
            {CIRCUIT_ORDER.map(id => <option key={id} value={id}>{CIRCUITS[id].title}</option>)}
            <option value="free">Free design: draw your own circuit</option>
          </select>
        </label>
        <div className="wb-chips" role="group" aria-label="Mode">
          {MODES.map(m => (
            <button key={m.id} type="button" className="wb-chip" aria-pressed={m.id === s.mode} onClick={() => switchMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className={`pcb-layout${s.mode === 'schematic' && s.id === 'free' ? ' pcb-layout--wide' : ''}`}>
        <div className="pcb-main">
          <div className="pcb-top">
            <div className="pcb-left">
              <span className="label" style={{ color: 'var(--ink)', fontSize: '1.1rem' }}>{circuit.title}</span>
              <span aria-live="polite"><b>{left}</b> left{unplaced.length > 0 ? `, ${unplaced.length} ${unplaced.length === 1 ? 'part' : 'parts'} to place` : ''}</span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {board.passed && (
                <PlateButton onClick={savePdf}>Save PDF</PlateButton>
              )}
              <PlateButton variant="primary" onClick={runCheck}>Check</PlateButton>
            </div>
          </div>

          {s.mode === 'schematic' && board.design ? (
            <SchematicEditor design={board.design} onEdit={editFree} />
          ) : s.mode === 'schematic' ? (
            <SchematicView
              circuit={circuit}
              highlight={s.highlight}
              placed={new Set(board.placements.map(p => p.ref))}
              onPick={ref => set({ highlight: s.highlight === ref ? null : ref })}
            />
          ) : (
            <>
              <BoardView
                board={board}
                circuit={circuit}
                view={s.view ?? { s: 1, tx: 0, ty: 0 }}
                mode={s.mode}
                ghost={ghost}
                selectedPart={s.selPart}
                selectedTrace={s.selTrace}
                highlight={s.highlight}
                preview={preview}
                anchor={s.route?.traceId ? s.route.anchor : null}
                rats={rats}
                markers={markers}
                stale={stale}
                magnifier={magnifier}
                svgRef={svgRef}
                onPointer={e => onPointer(e, BOARD)}
                onWheel={onWheel}
                onSize={onSize}
              />
              <div className="pcb-tools">
                <div>
                  <button type="button" className="wb-chip pcb-icon" onClick={undo} disabled={s.history.length === 0}>
                    <ArrowCounterClockwise weight="bold" aria-hidden />Undo
                  </button>
                  {s.mode === 'place' && (
                    <>
                      <button type="button" className="wb-chip pcb-icon" onClick={rotate} disabled={!s.selPart}>
                        <ArrowClockwise weight="bold" aria-hidden />Rotate
                      </button>
                      <button type="button" className="wb-chip pcb-icon" onClick={removePart} disabled={!s.selPart}>
                        <X weight="bold" aria-hidden />Remove
                      </button>
                    </>
                  )}
                  {s.mode === 'route' && (
                    <>
                      <button type="button" className="wb-chip pcb-icon" onClick={deleteTrace} disabled={!selTraceExists}>
                        <Trash weight="bold" aria-hidden />Delete
                      </button>
                      {auto && (
                        <button type="button" className="wb-chip pcb-icon" onClick={autoRoute}>
                          <MagicWand weight="bold" aria-hidden />Auto route
                        </button>
                      )}
                    </>
                  )}
                </div>
                <div>
                  <button type="button" className="wb-chip pcb-icon" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.5)}><MagnifyingGlassMinus weight="bold" aria-hidden /></button>
                  <button type="button" className="wb-chip pcb-icon" aria-label="Zoom in" onClick={() => zoomBy(1.5)}><MagnifyingGlassPlus weight="bold" aria-hidden /></button>
                  <button type="button" className="wb-chip pcb-icon" aria-label="Whole board" onClick={() => s.size && set({ view: fit(s.board, s.size.w, s.size.h), moved: false })}><ArrowsIn weight="bold" aria-hidden /></button>
                </div>
              </div>
            </>
          )}
          {s.saveFailed && (
            <p role="status" style={{ margin: 0, color: 'var(--caution)', fontWeight: 700 }}>Not saved on this phone. The storage may be full.</p>
          )}
          {s.note && <p role="status" style={{ margin: 0, color: 'var(--ink-2)' }}>{s.note}</p>}
        </div>

        <div className="pcb-panel">
          {s.mode === 'place' && (
            <div className="sign" style={{ display: 'grid', gap: 10 }}>
              <p style={{ margin: 0 }}>
                {s.armed
                  ? `Tap the board where ${s.armed} goes.`
                  : 'Drag each part onto the board, or tap a part and then tap the board. Tap a part on the board to pick it, then rotate or remove it.'}
              </p>
              <PartTray
                parts={unplaced}
                armed={s.armed}
                highlight={s.highlight}
                dragging={drag?.kind === 'tray' ? drag.ref : null}
                onArm={ref => set({ armed: ref, selPart: null })}
                onPointer={(ref, e) => onPointer(e, { kind: 'tray', ref })}
              />
              {s.selPart && (() => {
                const def = circuit.parts.find(p => p.ref === s.selPart)
                return def ? <p style={{ margin: 0 }}><strong>{def.ref}</strong>, {def.value}. {def.describe}</p> : null
              })()}
            </div>
          )}
          {s.mode === 'route' && (
            <div className="sign">
              <p style={{ margin: 0 }}>
                {s.route?.traceId
                  ? 'Drag on from the ringed corner, or lift on copper to finish. Tap empty board to stop here.'
                  : 'Press on a pad and drag. Lift to set a corner, then drag on from it. Lift on copper to finish the trace. A trace can also start from any trace. Dashed lines show what still needs joining.'}
              </p>
            </div>
          )}

          <div className="sign" style={{ display: 'grid', gap: 8 }}>
            <h3 className="label" style={{ margin: 0, color: 'var(--ink)', fontSize: '1.1rem' }}>Board check</h3>
            <div aria-live="polite" style={{ display: 'grid', gap: 8 }}>
              {!checked ? (
                board.passed ? (
                  // A saved board that passed, passed again on loading: nothing was recorded for it.
                  <p style={{ margin: 0, color: 'var(--pass)', fontWeight: 700 }}>This board passed its check. It can be printed.</p>
                ) : (
                  <p style={{ margin: 0, color: 'var(--ink-2)' }}>
                    {isAuto
                      ? 'This board was auto routed. Press Check before printing it. Its check is not recorded.'
                      : practice
                        ? 'Press Check when you think the board is ready. A free design is practice: its checks are not recorded.'
                        : 'Press Check when you think the board is ready. Every check is recorded.'}
                  </p>
                )
              ) : (
                <>
                  {checked.result.passed ? (
                    <p style={{ margin: 0, color: 'var(--pass)', fontWeight: 700 }}>The board passed the check.{board.passed ? ' It can be printed.' : ''}</p>
                  ) : (
                    <p style={{ margin: 0, color: 'var(--caution)', fontWeight: 700 }}>{problems === 1 ? '1 problem to fix.' : `${problems} problems to fix.`}</p>
                  )}
                  {warnings > 0 && <p style={{ margin: 0, color: 'var(--ink-2)' }}>{warnings === 1 ? '1 warning.' : `${warnings} warnings.`} A warning does not stop the board passing.</p>}
                  {stale && <p style={{ margin: 0, color: 'var(--ink-2)' }}>You have changed the board since this check.</p>}
                  {isAuto && <p style={{ margin: 0, color: 'var(--ink-2)' }}>This board was auto routed, so its check is not recorded.</p>}
                  {errors.length > 0 && (
                    <ol className="pcb-errors">
                      {errors.map((e, i) => {
                        const onBoard = !trayMessages.has(e.message)
                        return (
                          <li key={i} className={e.warning ? 'warn' : undefined}>
                            <button
                              type="button"
                              aria-current={s.focusErr === i}
                              disabled={!onBoard || s.mode === 'schematic'}
                              onClick={() => focusError(i, e.at)}
                            >
                              <span className="n" aria-hidden>{i + 1}</span>
                              <span>{e.warning ? 'Warning. ' : ''}{e.message}</span>
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                  )}
                </>
              )}
            </div>
          </div>

          <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: '0.95rem' }}>
            Placing and routing need a touch screen or a mouse. Two fingers move and zoom the board. With a mouse, drag empty board to move it and scroll to zoom.
          </p>

          <div>
            {s.confirmClear ? (
              <div className="sign" role="alertdialog" aria-label="Start over" style={{ display: 'grid', gap: 8 }}>
                <p style={{ margin: 0 }}>Clear this board and start it again? Your earlier checks stay recorded.</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <PlateButton onClick={startOver}>Yes, start over</PlateButton>
                  <PlateButton onClick={() => set({ confirmClear: false })}>Keep this board</PlateButton>
                </div>
              </div>
            ) : (
              <button type="button" className="wb-link" onClick={() => set({ confirmClear: true })}>Start over</button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
