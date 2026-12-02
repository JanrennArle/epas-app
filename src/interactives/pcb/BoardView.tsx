import { useEffect, useId, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import { FOOTPRINTS } from '../../content/pcb/footprints'
import { padWorld, rotPt } from '../../lib/pcb'
import type { Board, Circuit, Placement, Pt } from '../../lib/pcb'
import { TEXT_ZONE } from '../../lib/pcbCheck'
import type { GestureEvent } from '../../lib/pcbGesture'
import { partBox } from '../../lib/pcbTouch'

/** Screen px per board mm, and where the board's origin sits on screen. */
export interface View {
  s: number
  tx: number
  ty: number
}

export interface Marker {
  n: number
  at: Pt
  warning: boolean
  focus: boolean
}

export interface BoardViewProps {
  board: Board
  circuit: Circuit
  view: View
  mode: 'place' | 'route'
  /** A part being dragged, drawn where it would land. */
  ghost: Placement | null
  selectedPart: string | null
  selectedTrace: string | null
  /** The part marked from the schematic: ringed where it is, in every mode. */
  highlight: string | null
  /** The route segment the finger is dragging: the anchor, then what a lift would lay. */
  preview: { points: Pt[]; width: number; lands: boolean } | null
  /** The corner a route in progress carries on from. */
  anchor: Pt | null
  rats: { from: Pt; to: Pt }[]
  markers: Marker[]
  stale: boolean
  /** Where the finger is on screen, and the board point the magnifier shows. */
  magnifier: { finger: Pt; point: Pt } | null
  svgRef: RefObject<SVGSVGElement | null>
  /** Every pointer on the board, in viewport pixels, as the tray sends them. */
  onPointer: (e: GestureEvent) => void
  /** A wheel turn, at the cursor in viewport pixels. */
  onWheel: (p: Pt, deltaY: number) => void
  onSize: (w: number, h: number) => void
}

const MAG = 112
/** The magnifier's gap above the fingertip, px. */
const MAG_GAP = 60

/** Pin names worth printing beside the pads: the parts whose pins look alike. */
const PIN_LABELS = new Set(['to92-ebc', 'to220-igo'])

const pts = (list: Pt[]): string => list.map(p => `${p.x},${p.y}`).join(' ')

function Part({ pl, circuit, ghost, s }: { pl: Placement; circuit: Circuit; ghost?: boolean; s: number }) {
  const def = circuit.parts.find(p => p.ref === pl.ref)
  const fp = def ? FOOTPRINTS[def.footprint] : undefined
  if (!fp) return null
  const place = (p: Pt): Pt => {
    const r = rotPt(p, pl.rot)
    return { x: pl.at.x + r.x, y: pl.at.y + r.y }
  }
  const box = partBox(fp, pl.at, pl.rot)
  const silk = Math.max(0.22, 1.3 / s)
  const label = Math.max(1.5, 11 / s)
  const pin = Math.max(0.9, 8 / s)
  const pol = fp.polarity
  return (
    <g opacity={ghost ? 0.7 : 1}>
      {fp.pads.map(pad => {
        const w = padWorld(fp, pad, pl.at, pl.rot)
        const c = w.center
        return (
          <g key={pad.id}>
            {pad.shape === 'round' ? (
              <circle cx={c.x} cy={c.y} r={w.w / 2} fill="var(--pcb-copper)" />
            ) : (
              <rect x={c.x - w.w / 2} y={c.y - w.h / 2} width={w.w} height={w.h} rx={Math.min(w.w, w.h) / 2} fill="var(--pcb-copper)" />
            )}
            <circle cx={c.x} cy={c.y} r={pad.drill / 2} fill="var(--pcb-hole)" />
          </g>
        )
      })}
      {fp.outline.map((line, i) => (
        <polyline key={i} points={pts(line.map(place))} fill="none" stroke="var(--pcb-silk)" strokeWidth={silk} strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {pol?.kind === 'band' && (() => {
        const a = place({ x: pol.at.x, y: -1.2 })
        const b = place({ x: pol.at.x, y: 1.2 })
        return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--pcb-silk)" strokeWidth={0.7} />
      })()}
      {pol?.kind === 'tab' && (() => {
        const a = place({ x: -2.46, y: pol.at.y })
        const b = place({ x: 7.54, y: pol.at.y })
        return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--pcb-silk)" strokeWidth={0.8} />
      })()}
      {pol?.kind === 'dot' && (() => {
        const c = place(pol.at)
        return <circle cx={c.x} cy={c.y} r={0.5} fill="var(--pcb-silk)" />
      })()}
      {pol?.kind === 'plus' && (() => {
        const c = place(pol.at)
        const k = 0.65
        return (
          <g stroke="var(--pcb-silk)" strokeWidth={Math.max(0.25, 1.4 / s)} strokeLinecap="round">
            <line x1={c.x - k} y1={c.y} x2={c.x + k} y2={c.y} />
            <line x1={c.x} y1={c.y - k} x2={c.x} y2={c.y + k} />
          </g>
        )
      })()}
      {PIN_LABELS.has(fp.id) && fp.pads.map(pad => {
        const c = place({ x: pad.x, y: pad.y + pad.h / 2 + pin * 0.95 })
        return (
          <text key={pad.id} x={c.x} y={c.y} fontSize={pin} textAnchor="middle" dominantBaseline="middle" fill="var(--pcb-silk)" style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>
            {pad.id}
          </text>
        )
      })}
      <text
        x={box.x + box.w / 2}
        y={box.y - label * 0.25}
        fontSize={label}
        textAnchor="middle"
        fill="var(--pcb-silk)"
        style={{ fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '0.04em' }}
      >
        {pl.ref}
      </text>
    </g>
  )
}

/**
 * The board, drawn from the component side, in board millimetres under one
 * pan and zoom transform. Pointer events are passed up in viewport pixels;
 * the lab decides what they mean.
 */
export function BoardView(props: BoardViewProps) {
  const { board, circuit, view, mode, ghost, selectedPart, selectedTrace, highlight, preview, anchor, rats, markers, stale, magnifier, svgRef, onPointer, onWheel, onSize } = props
  const sceneId = `pcb-scene-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const boxRef = useRef<HTMLDivElement>(null)
  const onWheelRef = useRef(onWheel)
  onWheelRef.current = onWheel
  const onSizeRef = useRef(onSize)
  onSizeRef.current = onSize

  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      onSizeRef.current(r.width, r.height)
    }
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])

  // A wheel listener has to be registered by hand to be allowed to stop the page scrolling.
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      // Viewport pixels, like the pointers: the lab converts them once.
      onWheelRef.current({ x: e.clientX, y: e.clientY }, e.deltaY * (e.deltaMode === 1 ? 16 : 1))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [svgRef])

  const W = circuit.board.w
  const H = circuit.board.h
  const s = view.s
  const zone = TEXT_ZONE(circuit)
  const pitch = mode === 'route' ? 1.27 : 2.54
  const showGrid = pitch * s >= 9
  const hair = 1 / s
  const placements = ghost
    ? [...board.placements.filter(p => p.ref !== ghost.ref)]
    : board.placements

  function send(type: GestureEvent['type'], e: ReactPointerEvent<SVGSVGElement>) {
    if (type === 'down') {
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* a synthetic pointer cannot be captured */ }
    }
    onPointer({ type, id: e.pointerId, p: { x: e.clientX, y: e.clientY } })
  }

  const aspect = `${W + 6} / ${H + 6}`

  // The magnifier sits above the fingertip, fixed to the viewport so it can
  // rise over whatever is above the board; beside the finger when the screen
  // has no room above.
  let mag: { left: number; top: number; m: number; point: Pt } | null = null
  if (magnifier) {
    const box = boxRef.current?.getBoundingClientRect()
    const vw = typeof window !== 'undefined' ? window.innerWidth : 0
    const fx = (box?.left ?? 0) + magnifier.finger.x
    const fy = (box?.top ?? 0) + magnifier.finger.y
    let left = fx - MAG / 2
    let top = fy - MAG_GAP - MAG
    if (top < 4) {
      top = Math.max(4, fy - MAG / 2)
      left = fx > vw / 2 ? fx - MAG_GAP - MAG : fx + MAG_GAP
    }
    left = Math.max(4, Math.min(vw - MAG - 4, left))
    mag = { left, top, m: Math.min(48, Math.max(14, s * 2.2)), point: magnifier.point }
  }

  return (
    <div ref={boxRef} className="pcb-view" data-mode={mode} style={{ aspectRatio: aspect }}>
      <svg
        ref={svgRef}
        role="img"
        aria-label={`${circuit.title}, ${board.placements.length} of ${circuit.parts.length} parts placed, ${board.traces.length} traces`}
        onPointerDown={e => send('down', e)}
        onPointerMove={e => send('move', e)}
        onPointerUp={e => send('up', e)}
        onPointerCancel={e => send('cancel', e)}
        onContextMenu={e => e.preventDefault()}
      >
        <defs>
          <pattern id={`${sceneId}-grid`} patternUnits="userSpaceOnUse" width={pitch} height={pitch}>
            <circle cx={0} cy={0} r={Math.max(0.09, 0.9 / s)} fill="var(--pcb-edge)" />
          </pattern>
        </defs>
        <g transform={`translate(${view.tx} ${view.ty}) scale(${s})`}>
          <g id={sceneId}>
            <rect x={0} y={0} width={W} height={H} fill="var(--pcb-board)" stroke="var(--pcb-edge)" strokeWidth={2 * hair} />
            {showGrid && <rect x={0} y={0} width={W} height={H} fill={`url(#${sceneId}-grid)`} opacity={0.7} />}
            <rect x={1} y={1} width={W - 2} height={H - 2} fill="none" stroke="var(--pcb-edge)" strokeWidth={hair} strokeDasharray={`${4 * hair} ${4 * hair}`} opacity={0.7} />
            <rect x={zone.x} y={zone.y} width={zone.w} height={zone.h} fill="none" stroke="var(--pcb-silk)" strokeWidth={hair} strokeDasharray={`${3 * hair} ${3 * hair}`} opacity={0.6} />
            <text x={zone.x + zone.w / 2} y={zone.y + zone.h / 2} fontSize={Math.min(1.3, zone.h * 0.4)} textAnchor="middle" dominantBaseline="middle" fill="var(--pcb-silk)" opacity={0.75} style={{ fontFamily: 'var(--font-display)' }}>
              Kept clear for your code
            </text>

            {board.traces.map(t => (
              <g key={t.id}>
                {t.id === selectedTrace && (
                  <polyline points={pts(t.points)} fill="none" stroke="var(--chrome)" strokeWidth={t.width + 6 * hair} strokeLinecap="round" strokeLinejoin="round" />
                )}
                <polyline points={pts(t.points)} fill="none" stroke="var(--pcb-copper)" strokeWidth={t.width} strokeLinecap="round" strokeLinejoin="round" />
              </g>
            ))}

            {placements.map(pl => <Part key={pl.ref} pl={pl} circuit={circuit} s={s} />)}
            {ghost && <Part pl={ghost} circuit={circuit} ghost s={s} />}

            {(() => {
              const sel = ghost ?? board.placements.find(p => p.ref === selectedPart)
              const def = sel ? circuit.parts.find(p => p.ref === sel.ref) : undefined
              const fp = def ? FOOTPRINTS[def.footprint] : undefined
              if (!sel || !fp || mode !== 'place') return null
              const b = partBox(fp, sel.at, sel.rot)
              return <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke="var(--chrome)" strokeWidth={2.5 * hair} strokeDasharray={`${5 * hair} ${3 * hair}`} />
            })()}

            {(() => {
              const pl = board.placements.find(p => p.ref === highlight)
              const def = pl ? circuit.parts.find(p => p.ref === pl.ref) : undefined
              const fp = def ? FOOTPRINTS[def.footprint] : undefined
              if (!pl || !fp) return null
              const b = partBox(fp, pl.at, pl.rot)
              const pad = 4 * hair
              return (
                <rect
                  x={b.x - pad} y={b.y - pad} width={b.w + 2 * pad} height={b.h + 2 * pad} rx={6 * hair}
                  fill="color-mix(in srgb, var(--chrome) 10%, transparent)" stroke="var(--chrome)" strokeWidth={3 * hair}
                />
              )
            })()}

            {rats.map((r, i) => (
              <line key={i} x1={r.from.x} y1={r.from.y} x2={r.to.x} y2={r.to.y} stroke="var(--pcb-rat)" strokeWidth={1.4 * hair} strokeDasharray={`${5 * hair} ${4 * hair}`} opacity={0.85} />
            ))}

            {anchor && !preview && (
              <circle cx={anchor.x} cy={anchor.y} r={10 * hair} fill="none" stroke="var(--chrome)" strokeWidth={2.5 * hair} />
            )}

            {preview && preview.points.length > 1 && (
              <g>
                <polyline points={pts(preview.points)} fill="none" stroke="var(--pcb-copper)" strokeOpacity={0.6} strokeWidth={preview.width} strokeLinecap="round" strokeLinejoin="round" />
                <polyline points={pts(preview.points)} fill="none" stroke="var(--chrome)" strokeWidth={1.5 * hair} />
                {(() => {
                  const end = preview.points[preview.points.length - 1]
                  return end ? (
                    <circle cx={end.x} cy={end.y} r={(preview.lands ? 9 : 5) * hair} fill={preview.lands ? 'none' : 'var(--chrome)'} stroke="var(--chrome)" strokeWidth={2.5 * hair} />
                  ) : null
                })()}
              </g>
            )}

          </g>
          {/* Outside the scene, so the magnifier shows the copper, not the markers. */}
          <g>
              {markers.map(m => {
                const ring = (m.focus ? 17 : 14) * hair
                const ink = m.warning ? 'var(--ink-3)' : 'var(--caution)'
                const bx = m.at.x + ring * 0.75
                const by = m.at.y - ring * 0.75
                return (
                  <g key={m.n} opacity={stale ? 0.5 : 1}>
                    <circle cx={m.at.x} cy={m.at.y} r={ring} fill="none" stroke="var(--surface)" strokeWidth={7 * hair} />
                    <circle cx={m.at.x} cy={m.at.y} r={ring} fill="none" stroke={ink} strokeWidth={(m.focus ? 4 : 3) * hair} strokeDasharray={m.warning || stale ? `${5 * hair} ${3 * hair}` : undefined} />
                    <circle cx={bx} cy={by} r={9 * hair} fill={ink} stroke="var(--surface)" strokeWidth={2 * hair} />
                    <text x={bx} y={by} fontSize={11 * hair} textAnchor="middle" dominantBaseline="central" fill="var(--surface)" style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>
                      {m.n}
                    </text>
                  </g>
                )
              })}
          </g>
        </g>
      </svg>

      {mag && (
        <div className="pcb-mag" style={{ left: mag.left, top: mag.top }} aria-hidden>
          <svg viewBox={`0 0 ${MAG} ${MAG}`}>
            <rect width={MAG} height={MAG} fill="var(--surface)" />
            <use href={`#${sceneId}`} transform={`translate(${MAG / 2 - mag.m * mag.point.x} ${MAG / 2 - mag.m * mag.point.y}) scale(${mag.m})`} />
            <line x1={MAG / 2 - 12} y1={MAG / 2} x2={MAG / 2 + 12} y2={MAG / 2} stroke="var(--ink)" strokeWidth={1} />
            <line x1={MAG / 2} y1={MAG / 2 - 12} x2={MAG / 2} y2={MAG / 2 + 12} stroke="var(--ink)" strokeWidth={1} />
          </svg>
        </div>
      )}
    </div>
  )
}
