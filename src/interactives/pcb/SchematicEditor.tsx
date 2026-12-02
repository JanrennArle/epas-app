import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import {
  ArrowClockwise, ArrowsIn, ArrowsOutCardinal, LineSegments, MagnifyingGlassMinus, MagnifyingGlassPlus, Trash, Warning, X,
} from '@phosphor-icons/react'
import { PART_GROUPS, PART_KINDS, partKind } from '../../content/pcb/library'
import type { PartKindId } from '../../content/pcb/library'
import {
  BOARD_LIMITS, CANVAS, MAX_PARTS, MAX_TITLE, MAX_VALUE, applyDesignEdit, designCircuit, freeSpot, nextRef, squareRoute,
} from '../../lib/design'
import type { Design, DesignEdit, DesignPart } from '../../lib/design'
import type { Pt } from '../../lib/pcb'
import { initialGesture, step } from '../../lib/pcbGesture'
import type { GestureAction, GestureState } from '../../lib/pcbGesture'
import { PIN_TEXT, SCREEN_LABEL, grow, schematicLayout } from '../../lib/schematic'
import type { Box, Stroke } from '../../lib/schematic'

/**
 * The free design's schematic, drawn and edited by the student: add parts from
 * the library, type their values, move and turn them, and wire their pins. The
 * wires are the circuit: the board, its rat lines and the check all follow
 * from what is wired here. Every change goes to the lab as a `DesignEdit`, so
 * Undo covers the schematic and the board alike.
 */

/** The editable area in grid units, with a margin round the canvas. */
const BOUNDS = { x: -3, y: -3, w: CANVAS.w + 6, h: CANVAS.h + 6 }
/** Millimetres per grid unit: the layout's own size when it has room, as it always does here. */
const UNIT = 2.8
/** How near a tap must be to a pin or a wire, in screen px, whatever the zoom. */
const REACH_PX = 16

type Tool = 'move' | 'wire'
interface View { x: number; y: number; k: number }
type Drag = { kind: 'part'; ref: string; grab: Pt } | { kind: 'pan' }
type Sel = { kind: 'part'; ref: string } | { kind: 'wire'; id: string } | null

const mmOf = (g: Pt): Pt => ({ x: (g.x - BOUNDS.x) * UNIT, y: (g.y - BOUNDS.y) * UNIT })
const gridOf = (mm: Pt): Pt => ({ x: mm.x / UNIT + BOUNDS.x, y: mm.y / UNIT + BOUNDS.y })
const roundPt = (p: Pt): Pt => ({ x: Math.round(p.x), y: Math.round(p.y) })
const samePt = (a: Pt, b: Pt): boolean => a.x === b.x && a.y === b.y
const pts = (list: Pt[]): string => list.map(p => `${p.x},${p.y}`).join(' ')

function nearestOnSeg(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2))
  return { x: a.x + t * dx, y: a.y + t * dy }
}

function Ink({ s, color, scale = 1 }: { s: Stroke; color: string; scale?: number }) {
  const common = {
    points: pts(s.pts), fill: 'none', stroke: color, strokeWidth: s.width * scale,
    strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  }
  return s.closed ? <polygon {...common} /> : <polyline {...common} />
}

export interface SchematicEditorProps {
  design: Design
  onEdit: (e: DesignEdit) => void
}

export function SchematicEditor({ design, onEdit }: SchematicEditorProps) {
  const [tool, setTool] = useState<Tool>('move')
  const [sel, setSel] = useState<Sel>(null)
  const [pending, setPending] = useState<Pt[]>([])
  const [hover, setHover] = useState<Pt | null>(null)
  const [preview, setPreview] = useState<{ ref: string; at: Pt } | null>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [view, setView] = useState<View | null>(null)
  const [note, setNote] = useState('')
  const boxRef = useRef<HTMLDivElement | null>(null)
  const gesture = useRef<GestureState>(initialGesture())
  const drag = useRef<Drag | null>(null)
  const last = useRef<Pt | null>(null)

  // A part being dragged is drawn where it would land, wires and all.
  const shown = useMemo(
    () => (preview ? applyDesignEdit(design, { kind: 'move', ref: preview.ref, at: preview.at }) : design),
    [design, preview],
  )
  const circuit = designCircuit(shown)
  const layout = useMemo(
    () => schematicLayout(
      { ...circuit, schematic: { ...circuit.schematic, bounds: BOUNDS } },
      { size: SCREEN_LABEL, maxW: BOUNDS.w * UNIT, maxH: BOUNDS.h * UNIT, spill: true },
    ),
    [circuit],
  )
  const symbols = circuit.schematic.symbols
  const allPins = symbols.flatMap(s => Object.values(s.pins))
  const netCount = Object.keys(circuit.nets).length

  // ---- the view ----------------------------------------------------------

  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setSize(s => (s && Math.abs(s.w - r.width) < 1 && Math.abs(s.h - r.height) < 1 ? s : { w: r.width, h: r.height }))
    }
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])

  /** The drawn parts and wires in view, or the middle of the canvas when there are none. */
  function fitted(sz: { w: number; h: number }): View {
    const c = designCircuit(design)
    const empty = c.parts.length === 0 && design.wires.length === 0
    const b = empty ? { x: CANVAS.w / 2 - 13, y: CANVAS.h / 2 - 8, w: 26, h: 16 } : c.schematic.bounds
    const a = mmOf({ x: b.x - 2, y: b.y - 2 })
    const z = mmOf({ x: b.x + b.w + 2, y: b.y + b.h + 2 })
    const k = Math.min(sz.w / (z.x - a.x), sz.h / (z.y - a.y), 14)
    return { k, x: (a.x + z.x) / 2 - sz.w / k / 2, y: (a.y + z.y) / 2 - sz.h / k / 2 }
  }

  useEffect(() => {
    if (size && !view) setView(fitted(size))
    // Only the first measurement fits; after that the student's view is kept.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size])

  const v = view ?? { x: 0, y: 0, k: 4 }
  const toMm = (client: Pt): Pt => {
    const r = boxRef.current?.getBoundingClientRect()
    return { x: v.x + (client.x - (r?.left ?? 0)) / v.k, y: v.y + (client.y - (r?.top ?? 0)) / v.k }
  }
  const toGrid = (client: Pt): Pt => gridOf(toMm(client))
  const reach = REACH_PX / v.k / UNIT

  function zoom(f: number, aboutClient?: Pt) {
    if (!size) return
    const r = boxRef.current?.getBoundingClientRect()
    const about = aboutClient ?? { x: (r?.left ?? 0) + size.w / 2, y: (r?.top ?? 0) + size.h / 2 }
    const m = toMm(about)
    const k = Math.min(30, Math.max(1, v.k * f))
    setView({ k, x: m.x - (about.x - (r?.left ?? 0)) / k, y: m.y - (about.y - (r?.top ?? 0)) / k })
  }

  /** The grid point the view is centred on, where a new part goes. */
  function centreGrid(): Pt {
    if (!size) return { x: CANVAS.w / 2, y: CANVAS.h / 2 }
    return roundPt(gridOf({ x: v.x + size.w / v.k / 2, y: v.y + size.h / v.k / 2 }))
  }

  // ---- hits ----------------------------------------------------------------

  function pinAt(g: Pt): Pt | null {
    let best: Pt | null = null
    let bd = reach
    for (const s of symbols) {
      for (const p of Object.values(s.pins)) {
        const d = Math.hypot(p.x - g.x, p.y - g.y)
        if (d <= bd) {
          bd = d
          best = p
        }
      }
    }
    return best
  }

  function wireAt(g: Pt): { id: string; at: Pt } | null {
    let best: { id: string; at: Pt } | null = null
    let bd = reach
    for (const w of design.wires) {
      for (let i = 1; i < w.points.length; i++) {
        const a = w.points[i - 1]
        const b = w.points[i]
        if (!a || !b) continue
        const q = nearestOnSeg(g, a, b)
        const d = Math.hypot(q.x - g.x, q.y - g.y)
        if (d <= bd) {
          bd = d
          best = { id: w.id, at: roundPt(q) }
        }
      }
    }
    return best
  }

  function partAt(g: Pt): string | null {
    const mm = mmOf(g)
    const hits = layout.symbols.filter(s => {
      const b = grow(s.box, 1)
      return mm.x >= b.x0 && mm.x <= b.x1 && mm.y >= b.y0 && mm.y <= b.y1
    })
    // The smallest box wins, so a part inside a big chip's reach can still be picked.
    hits.sort((a, b) => (a.box.x1 - a.box.x0) * (a.box.y1 - a.box.y0) - (b.box.x1 - b.box.x0) * (b.box.y1 - b.box.y0))
    return hits[0]?.ref ?? null
  }

  // ---- wiring ----------------------------------------------------------------

  function finishWire(points: Pt[]) {
    const clean = squareRoute(points, allPins)
    if (clean.length >= 2) onEdit({ kind: 'wire', points: clean })
    setPending([])
    setNote(clean.length >= 2 ? 'Wire added.' : '')
  }

  function wireTap(g: Pt) {
    const pin = pinAt(g)
    const onWire = pin ? null : wireAt(g)
    const target = pin ?? onWire?.at ?? roundPt(g)
    const ends = !!pin || !!onWire
    if (pending.length === 0) {
      setPending([target])
      setNote(pin ? 'Wire started on a pin. Tap where it turns, then tap the pin or wire it goes to.' : 'Wire started. Tap where it turns, then tap the pin or wire it goes to.')
      return
    }
    const lastPt = pending[pending.length - 1]
    if (lastPt && samePt(lastPt, target)) {
      // A second tap on the same point ends the wire there.
      finishWire(pending)
      return
    }
    const next = [...pending, target]
    // A wire joins only the pins it starts and ends on. One that would run over
    // another pin on the way is not laid: on the board it would look joined
    // there, and it is not. The student taps a corner to go round instead.
    const first = next[0]
    const route = squareRoute(next, allPins)
    const over = allPins.some(p =>
      !(first && samePt(p, first)) && !samePt(p, target) &&
      route.some((q, i) => {
        const prev = route[i - 1]
        if (samePt(q, p)) return true
        if (!prev) return false
        const inX = p.x > Math.min(prev.x, q.x) && p.x < Math.max(prev.x, q.x)
        const inY = p.y > Math.min(prev.y, q.y) && p.y < Math.max(prev.y, q.y)
        return (prev.y === q.y && p.y === q.y && inX) || (prev.x === q.x && p.x === q.x && inY)
      }))
    if (over) {
      setNote('That way runs over another pin. Tap a corner point to go round it first.')
      return
    }
    if (ends) finishWire(next)
    else setPending(next)
  }

  // ---- pointers ------------------------------------------------------------

  function act(a: GestureAction) {
    if (a.kind === 'none') return
    if (a.kind === 'panzoom') {
      setView(cur => {
        const c = cur ?? v
        const r = boxRef.current?.getBoundingClientRect()
        const panned = { ...c, x: c.x - a.dx / c.k, y: c.y - a.dy / c.k }
        const k = Math.min(30, Math.max(1, c.k * a.scale))
        const lx = a.about.x - (r?.left ?? 0)
        const ly = a.about.y - (r?.top ?? 0)
        const mx = panned.x + lx / c.k
        const my = panned.y + ly / c.k
        return { k, x: mx - lx / k, y: my - ly / k }
      })
      drag.current = null
      setPreview(null)
      return
    }
    if (a.kind === 'tap') {
      const g = toGrid(a.p)
      if (tool === 'wire') {
        wireTap(g)
        return
      }
      const ref = partAt(g)
      if (ref) {
        setSel({ kind: 'part', ref })
        return
      }
      const w = wireAt(g)
      setSel(w ? { kind: 'wire', id: w.id } : null)
      return
    }
    // A drag: the first segment decides what it moves.
    if (!drag.current) {
      const g0 = toGrid(a.from)
      const ref = tool === 'move' ? partAt(g0) : null
      const part = ref ? design.parts.find(p => p.ref === ref) : undefined
      drag.current = part ? { kind: 'part', ref: part.ref, grab: { x: part.at.x - g0.x, y: part.at.y - g0.y } } : { kind: 'pan' }
      if (part) setSel({ kind: 'part', ref: part.ref })
      last.current = a.from
    }
    const d = drag.current
    if (d.kind === 'pan') {
      const prev = last.current ?? a.from
      setView(cur => {
        const c = cur ?? v
        return { ...c, x: c.x - (a.to.x - prev.x) / c.k, y: c.y - (a.to.y - prev.y) / c.k }
      })
      last.current = a.to
      if (a.final) {
        drag.current = null
        last.current = null
      }
      return
    }
    const g = toGrid(a.to)
    const at = roundPt({ x: g.x + d.grab.x, y: g.y + d.grab.y })
    if (!a.final) {
      setPreview({ ref: d.ref, at })
      return
    }
    setPreview(null)
    drag.current = null
    onEdit({ kind: 'move', ref: d.ref, at })
  }

  function pointer(type: 'down' | 'move' | 'up' | 'cancel', e: ReactPointerEvent<SVGSVGElement>) {
    if (type === 'down') {
      // Capture keeps a drag going off the canvas edge; a browser that refuses it loses nothing else.
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId)
      } catch {
        /* not capturable: the drag still works inside the canvas */
      }
    }
    if (type === 'move' && e.buttons === 0 && e.pointerType === 'mouse') {
      setHover(toGrid({ x: e.clientX, y: e.clientY }))
      return
    }
    const r = step(gesture.current, { type, id: e.pointerId, p: { x: e.clientX, y: e.clientY } })
    gesture.current = r.state
    act(r.action)
    if (r.state.kind !== 'drag' && drag.current?.kind === 'part' && type !== 'move') {
      drag.current = null
      setPreview(null)
    }
  }

  // ---- edits from buttons and keys --------------------------------------

  function add(kind: PartKindId) {
    const k = partKind(kind)
    if (!k) return
    if (design.parts.length >= MAX_PARTS) {
      setNote(`A design holds at most ${MAX_PARTS} parts.`)
      return
    }
    const ref = nextRef(design, k.prefix)
    onEdit({ kind: 'add', part: kind, at: freeSpot(design, kind, centreGrid()) })
    setTool('move')
    setSel({ kind: 'part', ref })
    setNote(`${ref} added. Drag it where it goes, then wire its pins.`)
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      setPending([])
      setSel(null)
      return
    }
    if (sel?.kind === 'wire' && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault()
      onEdit({ kind: 'deleteWire', id: sel.id })
      setSel(null)
      return
    }
    if (sel?.kind !== 'part') return
    const part = design.parts.find(p => p.ref === sel.ref)
    if (!part) return
    const moves: Record<string, Pt> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } }
    const m = moves[e.key]
    if (m) {
      e.preventDefault()
      onEdit({ kind: 'move', ref: part.ref, at: { x: part.at.x + m.x, y: part.at.y + m.y } })
    } else if (e.key === 'r' || e.key === 'R') {
      onEdit({ kind: 'rotate', ref: part.ref })
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      onEdit({ kind: 'delete', ref: part.ref })
      setSel(null)
    }
  }

  // A selection whose part or wire is gone (Undo, delete) is dropped.
  const selPart = sel?.kind === 'part' ? design.parts.find(p => p.ref === sel.ref) ?? null : null
  const selWire = sel?.kind === 'wire' ? design.wires.find(w => w.id === sel.id) ?? null : null

  // ---- drawing -----------------------------------------------------------------

  const fontMm = SCREEN_LABEL * (25.4 / 72)
  const pinMm = fontMm * PIN_TEXT
  const pendingDrawn = pending.length > 0 ? squareRoute(hover && tool === 'wire' ? [...pending, roundPt(hover)] : pending, allPins).map(mmOf) : []
  const selBox: Box | null = selPart ? (layout.symbols.find(s => s.ref === selPart.ref)?.box ?? null) : null

  return (
    <div className="pcb-sch-grid">
     <div className="pcb-sch-col">
      <div role="note" className="callout callout--safety" style={{ margin: 0 }}>
        <strong><Warning weight="bold" aria-hidden />Low voltage only</strong>
        <p style={{ margin: 0 }}>
          A board you design and etch here is for a battery or a transformer secondary. Mains wiring, a transformer primary and anything plugged into the wall never go on it.
        </p>
      </div>

      <div className="sign" style={{ display: 'grid', gap: 8 }}>
        <div className="pcb-tools">
          <div className="wb-chips" role="group" aria-label="Schematic tool">
            <button type="button" className="wb-chip pcb-icon" aria-pressed={tool === 'move'} onClick={() => { setTool('move'); setPending([]) }}>
              <ArrowsOutCardinal weight="bold" aria-hidden />Move
            </button>
            <button type="button" className="wb-chip pcb-icon" aria-pressed={tool === 'wire'} onClick={() => { setTool('wire'); setSel(null) }}>
              <LineSegments weight="bold" aria-hidden />Wire
            </button>
            {pending.length > 0 && (
              <button type="button" className="wb-chip pcb-icon" onClick={() => { setPending([]); setNote('Wire cancelled.') }}>
                <X weight="bold" aria-hidden />Cancel wire
              </button>
            )}
          </div>
          <div>
            <button type="button" className="wb-chip pcb-icon" aria-label="Zoom out" onClick={() => zoom(1 / 1.4)}><MagnifyingGlassMinus weight="bold" aria-hidden /></button>
            <button type="button" className="wb-chip pcb-icon" aria-label="Zoom in" onClick={() => zoom(1.4)}><MagnifyingGlassPlus weight="bold" aria-hidden /></button>
            <button type="button" className="wb-chip pcb-icon" aria-label="Whole drawing" onClick={() => size && setView(fitted(size))}><ArrowsIn weight="bold" aria-hidden /></button>
          </div>
        </div>
        <p style={{ margin: 0 }}>
          {tool === 'wire'
            ? 'Tap a pin to start a wire. Tap where it turns. Tap the pin or wire it goes to, and it is joined. Wires that only cross are not joined.'
            : 'Tap a part to pick it, drag it to move it. Drag empty space to look around. Pick Wire to join pins.'}
        </p>

        <div
          ref={boxRef}
          className="pcb-view pcb-sch-edit"
          data-tool={tool}
          tabIndex={0}
          role="application"
          aria-label={`Schematic of ${circuit.title}. ${design.parts.length} parts, ${netCount} connected groups.`}
          onKeyDown={onKey}
        >
          {size && (
            <svg
              width={size.w}
              height={size.h}
              viewBox={`${v.x} ${v.y} ${size.w / v.k} ${size.h / v.k}`}
              onPointerDown={e => pointer('down', e)}
              onPointerMove={e => pointer('move', e)}
              onPointerUp={e => pointer('up', e)}
              onPointerCancel={e => pointer('cancel', e)}
              onPointerLeave={() => setHover(null)}
              onWheel={e => zoom(Math.exp(-e.deltaY * 0.0015), { x: e.clientX, y: e.clientY })}
            >
              <defs>
                <pattern id="sch-grid" x={0} y={0} width={UNIT} height={UNIT} patternUnits="userSpaceOnUse">
                  <circle cx={0} cy={0} r={0.18} fill="var(--ink-3)" />
                </pattern>
              </defs>
              <rect x={mmOf({ x: 0, y: 0 }).x} y={mmOf({ x: 0, y: 0 }).y} width={CANVAS.w * UNIT} height={CANVAS.h * UNIT} fill="url(#sch-grid)" stroke="var(--line)" strokeWidth={0.3} />
              {layout.wires.map((w, i) => {
                const id = shown.wires[i]?.id
                const on = !!id && selWire?.id === id
                return <Ink key={id ?? i} s={w} color={on ? 'var(--chrome)' : 'var(--ink)'} scale={on ? 2.4 : 1} />
              })}
              {layout.dots.map((d, i) => <circle key={`d${i}`} cx={d.c.x} cy={d.c.y} r={d.r} fill="var(--ink)" />)}
              {selBox && (
                <rect
                  x={selBox.x0 - 1} y={selBox.y0 - 1} width={selBox.x1 - selBox.x0 + 2} height={selBox.y1 - selBox.y0 + 2} rx={1}
                  fill="color-mix(in srgb, var(--chrome) 10%, transparent)" stroke="var(--chrome)" strokeWidth={0.35} strokeDasharray="1 0.7"
                />
              )}
              {layout.symbols.map(s => {
                const on = selPart?.ref === s.ref
                const color = on ? 'var(--chrome)' : 'var(--ink)'
                return (
                  <g key={s.ref}>
                    {s.strokes.map((st, i) => <Ink key={i} s={st} color={color} />)}
                    {s.marks.map((st, i) => <Ink key={`m${i}`} s={st} color={color} />)}
                    {s.pinText.map((t, i) => (
                      <text key={`t${i}`} x={t.at.x} y={t.at.y + pinMm * 0.36} fontSize={pinMm} fill="var(--ink-2)"
                        textAnchor={t.align === 'left' ? 'start' : t.align === 'right' ? 'end' : 'middle'}
                        style={{ fontFamily: 'var(--font-display)' }}>
                        {t.text}
                      </text>
                    ))}
                  </g>
                )
              })}
              {layout.labels.map(l => (
                <text key={`l${l.ref}`} fontSize={fontMm} fill={selPart?.ref === l.ref ? 'var(--chrome)' : 'var(--ink)'}
                  textAnchor={l.align === 'left' ? 'start' : l.align === 'right' ? 'end' : 'middle'}
                  style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>
                  {l.lines.map((line, i) => (
                    <tspan key={i} x={l.x} y={l.y + i * layout.lead} fontWeight={i === 0 ? 700 : undefined}>{line}</tspan>
                  ))}
                </text>
              ))}
              {allPins.map((p, i) => {
                const m = mmOf(p)
                return (
                  <circle key={`p${i}`} cx={m.x} cy={m.y} r={tool === 'wire' ? 0.55 : 0.4} fill="var(--surface)"
                    stroke={tool === 'wire' ? 'var(--chrome)' : 'var(--ink-3)'} strokeWidth={0.22} />
                )
              })}
              {pendingDrawn.length > 0 && (
                <g pointerEvents="none">
                  <polyline points={pts(pendingDrawn)} fill="none" stroke="var(--chrome)" strokeWidth={0.5} strokeDasharray="1 0.6" strokeLinecap="round" strokeLinejoin="round" />
                  {pendingDrawn[0] && <circle cx={pendingDrawn[0].x} cy={pendingDrawn[0].y} r={0.7} fill="var(--chrome)" />}
                </g>
              )}
            </svg>
          )}
        </div>
        <p role="status" aria-live="polite" style={{ margin: 0, color: 'var(--ink-2)', minHeight: '1.6em' }}>{note}</p>
      </div>

      {selPart && <PartPanel key={selPart.ref} part={selPart} onEdit={onEdit} onDone={() => setSel(null)} />}
      {selWire && (
        <div className="sign" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
          <p style={{ margin: 0 }}>A wire is picked.</p>
          <button type="button" className="wb-chip pcb-icon" onClick={() => { onEdit({ kind: 'deleteWire', id: selWire.id }); setSel(null) }}>
            <Trash weight="bold" aria-hidden />Delete wire
          </button>
        </div>
      )}

     </div>
     <div className="pcb-sch-col">
      <div className="sign" style={{ display: 'grid', gap: 8 }}>
        <h3 className="label" style={{ margin: 0, color: 'var(--ink)', fontSize: '1.1rem' }}>Add a part</h3>
        {PART_GROUPS.map((g, i) => (
          <details key={g.id} className="pcb-add" open={i === 0}>
            <summary>{g.label}</summary>
            <div className="wb-chips">
              {PART_KINDS.filter(k => k.group === g.id).map(k => (
                <button key={k.id} type="button" className="wb-chip" onClick={() => add(k.id)}>{k.label}</button>
              ))}
            </div>
          </details>
        ))}
      </div>

      <BoardPanel key={`${design.title}|${design.board.w}x${design.board.h}`} design={design} onEdit={onEdit} />

      {design.parts.length > 0 && (
        <div className="sign" style={{ display: 'grid', gap: 6 }}>
          <h3 className="label" style={{ margin: 0, color: 'var(--ink)', fontSize: '1.1rem' }}>
            Parts in this design ({design.parts.length})
          </h3>
          <ul className="pcb-sch-list">
            {design.parts.map(p => (
              <li key={p.ref}>
                <button type="button" aria-pressed={selPart?.ref === p.ref} onClick={() => { setTool('move'); setSel({ kind: 'part', ref: p.ref }) }}>
                  <strong>{p.ref}</strong>, {p.value || partKind(p.kind)?.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
     </div>
    </div>
  )
}

/** The picked part: its value, its size on the board, a turn and a delete. Keyed by ref, so its draft never outlives it. */
function PartPanel({ part, onEdit, onDone }: { part: DesignPart; onEdit: (e: DesignEdit) => void; onDone: () => void }) {
  const k = partKind(part.kind)
  const [draft, setDraft] = useState(part.value)
  useEffect(() => setDraft(part.value), [part.value])
  const commit = () => {
    if (draft !== part.value) onEdit({ kind: 'value', ref: part.ref, value: draft })
  }
  return (
    <div className="sign" style={{ display: 'grid', gap: 8 }}>
      <h3 className="label" style={{ margin: 0, color: 'var(--ink)', fontSize: '1.1rem' }}>{part.ref}, {k?.label}</h3>
      <label className="pcb-field">
        <span>Value</span>
        <input
          type="text" value={draft} maxLength={MAX_VALUE}
          onChange={e => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') commit() }}
        />
      </label>
      {k && k.footprints.length > 1 && (
        <label className="pcb-field">
          <span>Size on the board</span>
          <select value={part.footprint} onChange={e => onEdit({ kind: 'footprint', ref: part.ref, footprint: e.target.value })}>
            {k.footprints.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </label>
      )}
      <div className="wb-chips">
        <button type="button" className="wb-chip pcb-icon" onClick={() => onEdit({ kind: 'rotate', ref: part.ref })}>
          <ArrowClockwise weight="bold" aria-hidden />Rotate
        </button>
        <button type="button" className="wb-chip pcb-icon" onClick={() => { onEdit({ kind: 'delete', ref: part.ref }); onDone() }}>
          <Trash weight="bold" aria-hidden />Delete
        </button>
      </div>
      {k && <p style={{ margin: 0, color: 'var(--ink-2)' }}>{k.describe}</p>}
    </div>
  )
}

/** The design's name and the copper board's size. Keyed by both, so a draft resets after Undo. */
function BoardPanel({ design, onEdit }: { design: Design; onEdit: (e: DesignEdit) => void }) {
  const [title, setTitle] = useState(design.title)
  const [w, setW] = useState(String(design.board.w))
  const [h, setH] = useState(String(design.board.h))
  const commitSize = () => {
    const nw = Number(w)
    const nh = Number(h)
    if (Number.isFinite(nw) && Number.isFinite(nh)) onEdit({ kind: 'board', w: nw, h: nh })
    setW(String(design.board.w))
    setH(String(design.board.h))
  }
  const enter = (f: () => void) => (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') f() }
  return (
    <div className="sign" style={{ display: 'grid', gap: 8 }}>
      <h3 className="label" style={{ margin: 0, color: 'var(--ink)', fontSize: '1.1rem' }}>Design and board</h3>
      <label className="pcb-field">
        <span>Name of your circuit</span>
        <input type="text" value={title} maxLength={MAX_TITLE} placeholder="Free design"
          onChange={e => setTitle(e.target.value)}
          onBlur={() => onEdit({ kind: 'title', title })}
          onKeyDown={enter(() => onEdit({ kind: 'title', title }))} />
      </label>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <label className="pcb-field" style={{ flex: '1 1 120px' }}>
          <span>Board width, mm</span>
          <input type="number" inputMode="numeric" min={BOARD_LIMITS.minW} max={BOARD_LIMITS.maxW} value={w}
            onChange={e => setW(e.target.value)} onBlur={commitSize} onKeyDown={enter(commitSize)} />
        </label>
        <label className="pcb-field" style={{ flex: '1 1 120px' }}>
          <span>Board height, mm</span>
          <input type="number" inputMode="numeric" min={BOARD_LIMITS.minH} max={BOARD_LIMITS.maxH} value={h}
            onChange={e => setH(e.target.value)} onBlur={commitSize} onKeyDown={enter(commitSize)} />
        </label>
      </div>
      <p style={{ margin: 0, color: 'var(--ink-2)' }}>
        From {BOARD_LIMITS.minW} x {BOARD_LIMITS.minH} mm up to {BOARD_LIMITS.maxW} x {BOARD_LIMITS.maxH} mm.
      </p>
    </div>
  )
}
