import { useMemo } from 'react'
import { Warning } from '@phosphor-icons/react'
import type { Circuit, Pt } from '../../lib/pcb'
import { SCREEN_LABEL, grow, schematicLayout } from '../../lib/schematic'
import type { Box, Stroke } from '../../lib/schematic'

export interface SchematicViewProps {
  circuit: Circuit
  /** The part last picked here, drawn picked, and marked on the board. */
  highlight: string | null
  /** Refs already on the board, so the note can say where to look. */
  placed: ReadonlySet<string>
  onPick: (ref: string) => void
}

/** Screen px per drawing mm at the least: labels at 7 pt stay about 11 px tall on a phone. */
const MIN_PX_PER_MM = 4.4

const pts = (list: Pt[]): string => list.map(p => `${p.x},${p.y}`).join(' ')

function Ink({ s, picked }: { s: Stroke; picked: boolean }) {
  const common = {
    points: pts(s.pts),
    fill: 'none',
    stroke: picked ? 'var(--chrome)' : 'var(--ink)',
    strokeWidth: picked ? s.width * 2 : s.width,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  return s.closed ? <polygon {...common} /> : <polyline {...common} />
}

/**
 * The circuit diagram, drawn from the circuit's own schematic data with the
 * same layout as the printed sheet. It is a diagram, not a board: where a
 * symbol sits says nothing about where its part goes, and nothing here reads
 * or changes the board. Tapping a part only marks it, so the student can find
 * it on the board or in the tray when they switch back.
 */
export function SchematicView({ circuit, highlight, placed, onPick }: SchematicViewProps) {
  const sch = useMemo(() => schematicLayout(circuit, { size: SCREEN_LABEL, maxW: 199, maxH: 95, spill: true }), [circuit])
  const e = sch.extent
  const vw = e.x1 - e.x0
  const vh = e.y1 - e.y0
  const fontMm = SCREEN_LABEL * (25.4 / 72)
  const picked = highlight ? circuit.parts.find(p => p.ref === highlight) : undefined

  /** Each part's tap target: its symbol and its label, with room for a finger. */
  const targets = new Map<string, Box>()
  for (const s of sch.symbols) {
    const l = sch.labels.find(x => x.ref === s.ref)
    const b = l
      ? { x0: Math.min(s.box.x0, l.box.x0), x1: Math.max(s.box.x1, l.box.x1), y0: Math.min(s.box.y0, l.box.y0), y1: Math.max(s.box.y1, l.box.y1) }
      : s.box
    targets.set(s.ref, grow(b, 1.2))
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div className="sign" style={{ display: 'grid', gap: 8, padding: 10 }}>
        <p style={{ margin: 0 }}>The circuit this board is for. Tap a part to mark it, then switch back to Place or Route to find it.</p>
        <div className="pcb-sch">
          <svg
            viewBox={`${e.x0} ${e.y0} ${vw} ${vh}`}
            style={{ minWidth: Math.round(vw * MIN_PX_PER_MM) }}
            role="group"
            aria-label={`Circuit diagram of the ${circuit.title.toLowerCase()}`}
          >
            {sch.wires.map((w, i) => <Ink key={`w${i}`} s={w} picked={false} />)}
            {sch.dots.map((d, i) => <circle key={`d${i}`} cx={d.c.x} cy={d.c.y} r={d.r} fill="var(--ink)" />)}
            {sch.symbols.map(s => {
              const on = s.ref === highlight
              const label = sch.labels.find(l => l.ref === s.ref)
              const part = circuit.parts.find(p => p.ref === s.ref)
              const t = targets.get(s.ref)
              return (
                <g
                  key={s.ref}
                  role="button"
                  tabIndex={0}
                  aria-pressed={on}
                  aria-label={part ? `${part.ref}, ${part.value}` : s.ref}
                  className="pcb-sch-part"
                  onClick={() => onPick(s.ref)}
                  onKeyDown={ev => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                      ev.preventDefault()
                      onPick(s.ref)
                    }
                  }}
                >
                  {t && (
                    <rect
                      x={t.x0} y={t.y0} width={t.x1 - t.x0} height={t.y1 - t.y0} rx={1}
                      fill={on ? 'color-mix(in srgb, var(--chrome) 12%, transparent)' : 'transparent'}
                      stroke={on ? 'var(--chrome)' : 'none'}
                      strokeWidth={0.3}
                      strokeDasharray="1 0.7"
                    />
                  )}
                  {s.strokes.map((st, i) => <Ink key={i} s={st} picked={on} />)}
                  {s.marks.map((st, i) => <Ink key={`m${i}`} s={st} picked={on} />)}
                  {label && (
                    <text
                      fontSize={fontMm}
                      fill={on ? 'var(--chrome)' : 'var(--ink)'}
                      textAnchor={label.align === 'left' ? 'start' : label.align === 'right' ? 'end' : 'middle'}
                      style={{ fontFamily: 'var(--font-display)', fontWeight: on ? 700 : 600 }}
                    >
                      {label.lines.map((line, i) => (
                        <tspan key={i} x={label.x} y={label.y + i * sch.lead} fontWeight={i === 0 ? 700 : undefined}>{line}</tspan>
                      ))}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        </div>
        <p role="status" aria-live="polite" style={{ margin: 0, color: 'var(--ink-2)', minHeight: '1.6em' }}>
          {picked
            ? placed.has(picked.ref)
              ? `${picked.ref} is marked on the board. Switch to Place or Route to see it.`
              : `${picked.ref} is not on the board yet. It is marked in the parts tray.`
            : ''}
        </p>
      </div>

      {circuit.offBoard && (
        <div role="note" className="callout callout--safety" style={{ margin: 0 }}>
          <strong><Warning weight="bold" aria-hidden />Mains: not on this board</strong>
          <p style={{ margin: 0 }}>{circuit.offBoard}</p>
        </div>
      )}

      <div className="sign" style={{ display: 'grid', gap: 6 }}>
        <h3 className="label" style={{ margin: 0, color: 'var(--ink)', fontSize: '1.1rem' }}>Parts in this circuit</h3>
        <ul className="pcb-sch-list">
          {circuit.parts.map(p => (
            <li key={p.ref}>
              <button type="button" aria-pressed={p.ref === highlight} onClick={() => onPick(p.ref)}>
                <strong>{p.ref}</strong>, {p.value}. {p.describe}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
