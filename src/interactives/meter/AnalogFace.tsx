import { ANALOG_RANGES, OHM_TICKS, SCALE_FULL, SCALE_MINOR, analogRange, needleFraction } from '../../lib/analog'
import type { AnalogFn, AnalogItem, AnalogScale } from '../../lib/analog'

/**
 * A YX-360TRn-style needle meter face, drawn in a 600 by 380 box. Everything printed on
 * the dial and round the knob comes from constants, so the drawing is the same for every
 * item; only the needle's angle, the knob's pointer and the one "Knob:" line depend on the
 * item. The AC scale is dark orange here because red is kept for safety on this app; the
 * legend says so.
 */

const W = 600
const H = 380
/** The needle's pivot: under the black cover at the foot of the dial window. */
const CX = 300
const CY = 300
/** The arcs span 100 degrees, centred at the top. */
const HALF_SPAN = 50

const INK = '#1B1A17'
/** 4.8:1 against CREAM (WCAG contrast), same hue as the original #B5651D, just darker. */
const AC_INK = '#9A5619'
const CREAM = '#F3ECD6'
const CASE_DARK = '#26292C'

/** Radii from the pivot, outermost first. */
const R = {
  ohmLabel: 284,
  ohmArc: 258,
  dcArc: 234,
  dcRows: [222, 204, 186] as const,
  acArc: 164,
  acRows: [152, 134, 116] as const,
  mirrorOut: 102,
  mirrorIn: 88,
  needle: 276,
}

const rad = (deg: number) => (deg * Math.PI) / 180
/** A fraction of full scale (0 at the left stop, 1 at the right) as degrees from straight up. */
const angleOf = (f: number) => -HALF_SPAN + 2 * HALF_SPAN * f
const at = (deg: number, r: number) => ({ x: CX + r * Math.sin(rad(deg)), y: CY - r * Math.cos(rad(deg)) })
const n2 = (v: number) => Math.round(v * 100) / 100

function arcPath(r: number, from = -HALF_SPAN, to = HALF_SPAN): string {
  const a = at(from, r)
  const b = at(to, r)
  return `M${n2(a.x)} ${n2(a.y)} A${r} ${r} 0 0 1 ${n2(b.x)} ${n2(b.y)}`
}

/** A tick along the radius at deg, from r0 out to r1. */
function Tick({ deg, r0, r1, color, width }: { deg: number; r0: number; r1: number; color: string; width: number }) {
  const a = at(deg, r0)
  const b = at(deg, r1)
  return <line x1={n2(a.x)} y1={n2(a.y)} x2={n2(b.x)} y2={n2(b.y)} stroke={color} strokeWidth={width} strokeLinecap="butt" />
}

/** A number printed along the arc, turned to follow it as on a real dial. */
function ArcText({ deg, r, size, color, children, weight = 600 }: { deg: number; r: number; size: number; color: string; children: string; weight?: number }) {
  const p = at(deg, r)
  return (
    <text
      x={n2(p.x)} y={n2(p.y)} transform={`rotate(${n2(deg)} ${n2(p.x)} ${n2(p.y)})`}
      textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={weight} fill={color}
    >
      {children}
    </text>
  )
}

// ---------- the Ω scale ----------

const OHM_LABELS: readonly [number, string][] = [
  [0, '0'], [1, '1'], [2, '2'], [5, '5'], [10, '10'], [20, '20'], [50, '50'], [100, '100'], [200, '200'],
  [500, '500'], [1000, '1k'], [2000, '2k'],
]
/**
 * The left end of the Ω scale is crowded: 500, 1k, 2k and ∞ lie within four degrees of
 * each other. As on a real dial they are printed smaller, stepped outward, each on a thin
 * leader to its tick. No reading in a run falls there.
 */
const OHM_STEPPED: Record<string, number> = { '500': 302, '1k': 318, '2k': 334 }
const INFINITY_R = 350

function OhmScale() {
  return (
    <g>
      <path d={arcPath(R.ohmArc)} fill="none" stroke={INK} strokeWidth={1.6} />
      {OHM_TICKS.map(v => {
        const major = OHM_LABELS.some(([lv]) => lv === v)
        return <Tick key={v} deg={angleOf(needleFraction('ohm', v))} r0={R.ohmArc} r1={R.ohmArc + (major ? 14 : 7)} color={INK} width={major ? 1.8 : 1.1} />
      })}
      <Tick deg={-HALF_SPAN} r0={R.ohmArc} r1={R.ohmArc + 14} color={INK} width={1.8} />
      {OHM_LABELS.map(([v, text]) => {
        const deg = angleOf(needleFraction('ohm', v))
        const stepped = OHM_STEPPED[text]
        if (stepped === undefined) return <ArcText key={text} deg={deg} r={R.ohmLabel} size={20} color={INK}>{text}</ArcText>
        const a = at(deg, R.ohmArc + 14)
        const b = at(deg, stepped - 8)
        return (
          <g key={text}>
            <line x1={n2(a.x)} y1={n2(a.y)} x2={n2(b.x)} y2={n2(b.y)} stroke={INK} strokeWidth={0.8} />
            <ArcText deg={deg} r={stepped} size={14} color={INK}>{text}</ArcText>
          </g>
        )
      })}
      {(() => {
        const a = at(-HALF_SPAN, R.ohmArc + 14)
        const b = at(-HALF_SPAN, INFINITY_R - 10)
        return <line x1={n2(a.x)} y1={n2(a.y)} x2={n2(b.x)} y2={n2(b.y)} stroke={INK} strokeWidth={0.8} />
      })()}
      <ArcText deg={-HALF_SPAN} r={INFINITY_R} size={22} color={INK} weight={700}>∞</ArcText>
      <ArcText deg={HALF_SPAN + 6} r={R.ohmArc + 4} size={26} color={INK} weight={700}>Ω</ArcText>
    </g>
  )
}

// ---------- the DC and AC scales: one arc each, three rows of numbers ----------

/** Minor divisions on a linear arc: the same count for 0 to 10, 0 to 50 and 0 to 250. */
const DIVISIONS = Math.round(SCALE_FULL.dc10 / SCALE_MINOR.dc10)
/** Numbered every 2 V on the 0 to 10 row, so every tenth division; a longer tick every fifth. */
const LABEL_EVERY = Math.round(2 / SCALE_MINOR.dc10)
const MID_EVERY = LABEL_EVERY / 2

function LinearScale({ arc, rows, color, fulls, name }: {
  arc: number
  rows: readonly [number, number, number]
  color: string
  /** The three rows' full-scale values, nearest the arc first. */
  fulls: readonly [number, number, number]
  name: string
}) {
  const ticks = Array.from({ length: DIVISIONS + 1 }, (_, i) => i)
  return (
    <g>
      <path d={arcPath(arc)} fill="none" stroke={color} strokeWidth={1.6} />
      {ticks.map(i => {
        const major = i % LABEL_EVERY === 0
        const mid = i % MID_EVERY === 0
        return <Tick key={i} deg={angleOf(i / DIVISIONS)} r0={arc} r1={arc + (major ? 14 : mid ? 10 : 6)} color={color} width={major ? 1.8 : mid ? 1.4 : 1} />
      })}
      {rows.map((r, row) => {
        const full = fulls[row] ?? 10
        return ticks.filter(i => i % LABEL_EVERY === 0).map(i => (
          <ArcText key={`${row}-${i}`} deg={angleOf(i / DIVISIONS)} r={r} size={17} color={color}>
            {String(Math.round((full * i) / DIVISIONS))}
          </ArcText>
        ))
      })}
      <ArcText deg={-HALF_SPAN - 9} r={arc - 30} size={17} color={color} weight={700}>{name}</ArcText>
    </g>
  )
}

const DC_FULLS = [SCALE_FULL.dc250, SCALE_FULL.dc50, SCALE_FULL.dc10] as const
const AC_FULLS = [SCALE_FULL.ac250, SCALE_FULL.ac50, SCALE_FULL.ac10] as const

// ---------- the range knob ----------

const KNOB = { x: 175, y: 320, r: 26, rx: 160, ry: 46 }
const FN_HEAD: Record<AnalogFn, string> = { ohm: 'Ω', dcv: 'DCV', acv: 'ACV', dcma: 'mA' }
const KNOB_ORDER: readonly AnalogFn[] = ['ohm', 'dcv', 'acv', 'dcma']

/** What the knob's ring prints for a range: its multiplier or full-scale figure. */
const legendOf = (label: string) => label.replace(/^(Ω|DC V|AC V|DC mA)\s*/, '')

interface Slot { text: string; x: number; y: number; head: boolean; fn: AnalogFn; id: string | null }

/**
 * The legends round the knob, spaced evenly by distance along an ellipse, starting at the
 * left and going clockwise over the top: each function's heading, then its ranges.
 */
const SLOTS: readonly Slot[] = (() => {
  const entries: Omit<Slot, 'x' | 'y'>[] = []
  for (const fn of KNOB_ORDER) {
    entries.push({ text: FN_HEAD[fn], head: true, fn, id: null })
    for (const r of ANALOG_RANGES.filter(x => x.fn === fn)) entries.push({ text: legendOf(r.label), head: false, fn, id: r.id })
  }
  // Sample the ellipse clockwise from the left (180 degrees) and cut it into equal lengths.
  const N = 720
  const pts = Array.from({ length: N + 1 }, (_, k) => {
    const t = Math.PI - (2 * Math.PI * k) / N
    return { x: KNOB.x + KNOB.rx * Math.cos(t), y: KNOB.y - KNOB.ry * Math.sin(t) }
  })
  const cum = [0]
  for (let k = 1; k <= N; k++) {
    const a = pts[k - 1]
    const b = pts[k]
    cum.push((cum[k - 1] ?? 0) + (a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0))
  }
  const total = cum[N] ?? 1
  return entries.map((e, i) => {
    const want = (total * i) / entries.length
    const k = cum.findIndex(c => c >= want)
    const p = pts[Math.max(0, k)] ?? { x: KNOB.x, y: KNOB.y }
    return { ...e, x: n2(p.x), y: n2(p.y) }
  })
})()

function Knob({ range }: { range: string }) {
  const slot = SLOTS.find(s => s.id === range)
  const deg = slot ? (Math.atan2(slot.x - KNOB.x, KNOB.y - slot.y) * 180) / Math.PI : 0
  return (
    <g>
      {SLOTS.map(s => (
        <text
          key={`${s.fn}-${s.text}-${s.head ? 'h' : 'r'}`}
          x={s.x} y={s.y} textAnchor="middle" dominantBaseline="central"
          fontSize={13} fontWeight={s.head ? 800 : 600}
          fill={s.fn === 'acv' ? '#E9A15C' : '#EDE7D6'}
        >
          {s.text}
        </text>
      ))}
      <circle cx={KNOB.x} cy={KNOB.y} r={KNOB.r + 5} fill="#15171A" />
      <g transform={`rotate(${n2(deg)} ${KNOB.x} ${KNOB.y})`}>
        <circle cx={KNOB.x} cy={KNOB.y} r={KNOB.r} fill="#3A3E43" stroke="#5A6068" strokeWidth={1.5} />
        <rect x={KNOB.x - 7} y={KNOB.y - KNOB.r - 6} width={14} height={2 * KNOB.r + 12} rx={5} fill="#4A4F55" />
        <path d={`M${KNOB.x} ${KNOB.y - KNOB.r - 14} l-6 10 h12 z`} fill="#F2F2EE" />
        <line x1={KNOB.x} y1={KNOB.y - KNOB.r + 2} x2={KNOB.x} y2={KNOB.y - 6} stroke="#F2F2EE" strokeWidth={3} strokeLinecap="round" />
      </g>
    </g>
  )
}

// ---------- the face ----------

function tipOf(scale: AnalogScale, value: number) {
  return at(angleOf(Math.max(0, Math.min(1, needleFraction(scale, value)))), R.needle)
}

/** Where the needle's tip is, as fractions of the face's width and height: for centring a zoomed view on it. */
export function needleTip(item: AnalogItem): { x: number; y: number } {
  const r = analogRange(item.range)
  const tip = r ? tipOf(r.scale, item.scaleValue) : { x: CX, y: CY }
  return { x: tip.x / W, y: tip.y / H }
}

function Needle({ scale, value }: { scale: AnalogScale; value: number }) {
  const tip = tipOf(scale, value)
  return (
    <line x1={CX} y1={CY} x2={n2(tip.x)} y2={n2(tip.y)} stroke="#111" strokeWidth={2.2} strokeLinecap="round" />
  )
}

export function AnalogFace({ item }: { item: AnalogItem }) {
  const range = analogRange(item.range)
  const label = range?.label ?? item.range
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Analog meter, knob on ${label}`}
      style={{ display: 'block', width: '100%', height: 'auto', fontFamily: 'Arial, Helvetica, sans-serif', fontVariantNumeric: 'tabular-nums' }}
    >
      <defs>
        <linearGradient id="analog-mirror" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E4E7EA" />
          <stop offset="0.5" stopColor="#C9CED3" />
          <stop offset="1" stopColor="#DDE1E4" />
        </linearGradient>
        <clipPath id="analog-window">
          <rect x={10} y={8} width={W - 20} height={250} rx={14} />
        </clipPath>
      </defs>

      <rect x={0} y={0} width={W} height={H} rx={18} fill={CASE_DARK} />
      <rect x={10} y={8} width={W - 20} height={250} rx={14} fill={CREAM} stroke="#0E0F10" strokeWidth={2} />

      <path
        d={`${arcPath(R.mirrorOut)} L${n2(at(HALF_SPAN, R.mirrorIn).x)} ${n2(at(HALF_SPAN, R.mirrorIn).y)} A${R.mirrorIn} ${R.mirrorIn} 0 0 0 ${n2(at(-HALF_SPAN, R.mirrorIn).x)} ${n2(at(-HALF_SPAN, R.mirrorIn).y)} Z`}
        fill="url(#analog-mirror)" stroke="#AEB4BA" strokeWidth={0.8}
      />
      <OhmScale />
      <LinearScale arc={R.dcArc} rows={R.dcRows} color={INK} fulls={DC_FULLS} name="DC" />
      <LinearScale arc={R.acArc} rows={R.acRows} color={AC_INK} fulls={AC_FULLS} name="AC" />

      <g clipPath="url(#analog-window)">
        {range && <Needle scale={range.scale} value={item.scaleValue} />}
      </g>
      {/* The black cover over the pivot, at the foot of the window. */}
      <path d={`M${CX - 34} 258 A34 34 0 0 1 ${CX + 34} 258 Z`} fill="#15171A" />

      <Knob range={item.range} />
      <text x={352} y={300} fontSize={22} fontWeight={700} fill="#F4F1E8">Knob: {label}</text>
      <rect x={352} y={332} width={14} height={14} fill={AC_INK} />
      <text x={374} y={339} fontSize={13} fill="#D8D4C8" dominantBaseline="central">AC scale printed in orange here;</text>
      <text x={374} y={358} fontSize={13} fill="#D8D4C8" dominantBaseline="central">red on the real meter.</text>
    </svg>
  )
}
