import type { ReactNode } from 'react'
import { DIAL } from '../../lib/meter'
import type { Display, Jack, MeterState } from '../../lib/meter'
import type { Armed } from '../../lib/meterInput'
import { leadOrder } from '../../lib/samples'
import type { PartKind, PartLook } from '../../lib/samples'
import { JACK_LABEL, leadLabel } from './ControlList'
import { JACK_ORDER, dialAngle } from './model'
import { BAND_HEX } from './parts'

/**
 * The flat view: a drawn front of the DT-9205A and a drawn part on the mat, for a
 * device with no WebGL, a lost context or a chunk that would not load, or a student
 * who prefers it. No three.js. Every control emits the same pick ids as the 3D
 * scene, so applyPick treats both the same. The part is drawn only from its
 * PartLook, as the 3D model is: a faulty part looks like a good one, except the
 * blown glass fuse's broken wire.
 *
 * Like the 3D canvas it is hidden from screen readers; the control list beside it
 * is the keyboard and screen-reader path to every control drawn here.
 */

const HIGHLIGHT = '#F2C230'
const PROBE_COLOUR = { red: '#9E1B1B', black: '#17191B' } as const
const STEEL = '#B8BEC2'
const LED_FILL: Record<string, string> = { red: '#D8342C', green: '#38B24C', yellow: '#F0C52A' }

function Hit({ id, onPick, children, label }: { id: string; onPick: (id: string) => void; children: ReactNode; label?: string }) {
  return (
    <g onClick={e => { e.stopPropagation(); onPick(id) }} style={{ cursor: 'pointer' }} data-pick={id}>
      {label && <title>{label}</title>}
      {children}
    </g>
  )
}

// ---------- the meter ----------

const DIAL_C = { x: 170, y: 432 }
const KNOB_R = 54
const LABEL_R = 116
const JACK_Y = 628
const JACK_X: Record<Jack, number> = { '20A': 50, mA: 130, COM: 210, VOhm: 290 }

function MeterFront({ meter, shown, armed, partColour, onPick }: {
  meter: MeterState
  shown: Display
  armed: Armed | null
  partColour: string
  onPick: (id: string) => void
}) {
  const angle = (dialAngle(meter.dial) * 180) / Math.PI
  const plugIn = (p: 'red' | 'black') => meter[p].jack
  return (
    <svg viewBox="0 0 340 780" style={{ width: '100%', maxWidth: 380, height: 'auto', display: 'block', touchAction: 'manipulation' }} aria-hidden onClick={() => onPick('')}>
      {/* The yellow boot and the dark face. */}
      <rect x="4" y="4" width="332" height="712" rx="34" fill="#E8B830" stroke="#B8901F" strokeWidth="2" />
      <rect x="24" y="22" width="292" height="672" rx="14" fill="#34383B" />

      <Hit id="display" onPick={onPick}>
        <rect x="40" y="38" width="260" height="104" rx="6" fill="#131517" />
        <rect x="50" y="48" width="240" height="84" rx="2" fill="#B9C4A8" />
        {shown.beep && <text x="62" y="70" fontSize="13" fontWeight="700" fill="#1C211E">BEEP</text>}
        <text x="244" y="112" textAnchor="end" fontSize="52" fontWeight="700" fill="#1C211E" style={{ fontFamily: 'var(--font-mono, monospace)', fontVariantNumeric: 'tabular-nums' }}>
          {shown.text}
        </text>
        <text x="284" y="124" textAnchor="end" fontSize="16" fontWeight="700" fill="#1C211E">{shown.unit}</text>
      </Hit>

      <Hit id="power" onPick={onPick}>
        <rect x="44" y="160" width="84" height="32" rx="7" fill="#E4E7E2" />
        <text x="86" y="181" textAnchor="middle" fontSize="12" fontWeight="700" fill="#2A2E31">POWER</text>
      </Hit>
      <Hit id="hold" onPick={onPick}>
        <rect x="212" y="160" width="84" height="32" rx="7" fill="#E4E7E2" />
        <text x="254" y="181" textAnchor="middle" fontSize="12" fontWeight="700" fill="#2A2E31">HOLD</text>
      </Hit>
      <text x="170" y="182" textAnchor="middle" fontSize="15" fontWeight="700" fill="#EEEEE6">DT9205A</text>

      <text x="84" y="214" textAnchor="middle" fontSize="12" fontWeight="700" fill="#EEEEE6">hFE</text>
      <Hit id="hfe" onPick={onPick}>
        <circle cx="84" cy="246" r="24" fill="#131517" />
        {[-1, 1].flatMap(row => [-15, -5, 5, 15].map(dx => (
          <circle key={`${row}${dx}`} cx={84 + dx} cy={246 + row * 7} r="2.4" fill="#9AA3A8" />
        )))}
      </Hit>

      <text x="256" y="214" textAnchor="middle" fontSize="13" fontWeight="700" fill="#EEEEE6">Cx</text>
      <Hit id={meter.cx ? 'part' : 'cx'} onPick={onPick}>
        <rect x="218" y="232" width="76" height="28" rx="4" fill="#131517" stroke={armed === 'part' && !meter.cx ? HIGHLIGHT : 'none'} strokeWidth="3" />
        <rect x="230" y="243" width="16" height="5" fill="#9AA3A8" />
        <rect x="266" y="243" width="16" height="5" fill="#9AA3A8" />
        {meter.cx && <rect x="236" y="222" width="40" height="30" rx="6" fill={partColour} stroke="#0d0f10" strokeWidth="1.5" />}
      </Hit>

      {/* The dial: a legend round the knob, each position a tap target, the knob in two halves. */}
      {DIAL.map(d => {
        const a = dialAngle(d.id)
        const x = DIAL_C.x + Math.sin(a) * LABEL_R
        const y = DIAL_C.y - Math.cos(a) * LABEL_R
        const on = d.id === meter.dial
        return (
          <Hit key={d.id} id={`dial:${d.id}`} onPick={onPick}>
            <circle cx={x} cy={y} r="13" fill="transparent" />
            <line
              x1={DIAL_C.x + Math.sin(a) * (KNOB_R + 6)} y1={DIAL_C.y - Math.cos(a) * (KNOB_R + 6)}
              x2={DIAL_C.x + Math.sin(a) * (KNOB_R + 16)} y2={DIAL_C.y - Math.cos(a) * (KNOB_R + 16)}
              stroke="#EEEEE6" strokeWidth="2"
            />
            <text x={x} y={y + 3.5} textAnchor="middle" fontSize={d.label.length > 4 ? 8.5 : 10} fontWeight="700" fill={on ? HIGHLIGHT : '#EEEEE6'}>
              {d.label}
            </text>
          </Hit>
        )
      })}
      <g transform={`translate(${DIAL_C.x} ${DIAL_C.y})`}>
        <circle r={KNOB_R} fill="#2A2E31" stroke="#15171a" strokeWidth="3" />
        <g transform={`rotate(${angle})`}>
          <rect x="-11" y={-KNOB_R + 6} width="22" height={KNOB_R * 2 - 12} rx="9" fill="#202326" />
          <rect x="-2" y={-KNOB_R + 8} width="4" height="24" fill="#E4E7E2" />
        </g>
        <Hit id="dial:down" onPick={onPick} label="Turn the dial anticlockwise">
          <path d={`M 0 ${-KNOB_R} A ${KNOB_R} ${KNOB_R} 0 0 0 0 ${KNOB_R} Z`} fill="transparent" />
        </Hit>
        <Hit id="dial:up" onPick={onPick} label="Turn the dial clockwise">
          <path d={`M 0 ${-KNOB_R} A ${KNOB_R} ${KNOB_R} 0 0 1 0 ${KNOB_R} Z`} fill="transparent" />
        </Hit>
      </g>

      {JACK_ORDER.map(j => {
        const x = JACK_X[j]
        const plugged = (['red', 'black'] as const).find(p => plugIn(p) === j)
        return (
          <g key={j}>
            <text x={x} y={JACK_Y - 30} textAnchor="middle" fontSize="13" fontWeight="700" fill="#EEEEE6">{JACK_LABEL[j]}</text>
            <Hit id={`jack:${j}`} onPick={onPick}>
              <circle cx={x} cy={JACK_Y} r="22" fill="#2A2E31" stroke="#15171a" strokeWidth="2" />
              <circle cx={x} cy={JACK_Y} r="9" fill="#0d0f10" />
              <circle cx={x} cy={JACK_Y} r="5.5" fill="none" stroke="#C9A54A" strokeWidth="2" />
            </Hit>
            {plugged && (
              <Hit id={`plug:${plugged}`} onPick={onPick}>
                <circle cx={x} cy={JACK_Y} r="16" fill={PROBE_COLOUR[plugged]} stroke={armed === `plug:${plugged}` ? HIGHLIGHT : '#0d0f10'} strokeWidth={armed === `plug:${plugged}` ? 4 : 1.5} />
              </Hit>
            )}
          </g>
        )
      })}

      {/* Plugs not in a jack lie below the meter. */}
      {(['red', 'black'] as const).map((p, i) => plugIn(p) ? null : (
        <Hit key={p} id={`plug:${p}`} onPick={onPick}>
          <rect x={90 + i * 100} y="734" width="80" height="30" rx="8" fill={PROBE_COLOUR[p]} stroke={armed === `plug:${p}` ? HIGHLIGHT : '#0d0f10'} strokeWidth={armed === `plug:${p}` ? 4 : 1.5} />
          <text x={130 + i * 100} y="754" textAnchor="middle" fontSize="12" fontWeight="700" fill="#F3F2EC">{p === 'red' ? 'Red plug' : 'Black plug'}</text>
        </Hit>
      ))}
    </svg>
  )
}

// ---------- the part ----------

const LY = 196
const MID = 200
const LONG = 160
const SHORT = 126

/** Where a lead ends: the fuse's caps, or out along the mat. The electrolytic's minus and the LED's cathode are the shorter legs. */
function leadX(kind: PartKind, lead: string, side: -1 | 1): number {
  if (kind === 'fuse') return MID + side * 80
  const short = (kind === 'electrolytic' && lead === 'minus') || (kind === 'led' && lead === 'cathode')
  return MID + side * (short ? SHORT : LONG)
}

/** The main colour of a part, for the stub drawn standing in the Cx slot. */
function partColour(look: PartLook | null): string {
  if (!look) return '#9AA3A8'
  switch (look.kind) {
    case 'resistor': return '#D9C49A'
    case 'electrolytic': return '#1D3F7A'
    case 'ceramic': return '#B5813C'
    case 'rectifier': return '#131517'
    case 'signal-diode': return '#D9822A'
    case 'led': return LED_FILL[look.marking.kind === 'led' ? look.marking.colour : 'red'] ?? '#D8342C'
    case 'fuse': return look.variant === 'glass' ? '#DDE3E6' : '#ECE6D8'
  }
}

const printText = (look: PartLook) => (look.marking.kind === 'text' ? look.marking.text : '')

/** A 4 or 5 band resistor's band positions along a body 120 wide: digits from the left, tolerance apart at the right. */
const BAND_X: Record<number, number[]> = { 4: [-46, -30, -14, 44], 5: [-47, -33, -19, -5, 45] }

function Body({ look, glow }: { look: PartLook; glow: boolean }) {
  const text = printText(look)
  // A flipped polar part lies end for end: its band, stripe or anvil moves to the other side.
  const m = look.flipped ? -1 : 1
  /** The left edge of a rect drawn from MID + x, w wide, on whichever side the part lies. */
  const left = (x: number, w: number) => (m > 0 ? MID + x : MID - x - w)
  switch (look.kind) {
    case 'resistor': {
      const bands = look.marking.kind === 'bands' ? look.marking.bands : []
      const at = BAND_X[bands.length] ?? []
      const w = bands.length === 5 ? 8 : 9
      return (
        <g>
          <rect x={MID - 60} y={LY - 22} width="120" height="44" rx="20" fill="#D9C49A" stroke="#a8966c" strokeWidth="1.5" />
          {bands.map((c, i) => <rect key={i} x={MID + (at[i] ?? 0) - w / 2} y={LY - 21} width={w} height="42" fill={BAND_HEX[c]} />)}
        </g>
      )
    }
    case 'rectifier':
      return (
        <g>
          <rect x={MID - 50} y={LY - 18} width="100" height="36" rx="10" fill="#131517" />
          <rect x={left(24, 14)} y={LY - 18} width="14" height="36" fill="#A7ABAE" data-polarity="" />
          <text x={MID - 8 * m} y={LY + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#C3C7CA">{text}</text>
        </g>
      )
    case 'signal-diode':
      return (
        <g>
          <rect x={MID - 34} y={LY - 7} width="16" height="14" fill="#9AA3A8" />
          <rect x={MID + 18} y={LY - 7} width="16" height="14" fill="#9AA3A8" />
          <rect x={MID - 42} y={LY - 14} width="84" height="28" rx="11" fill="#D9822A" fillOpacity="0.72" stroke="#b8752f" strokeWidth="1" />
          <rect x={left(22, 9)} y={LY - 14} width="9" height="28" fill="#1B1B1B" data-polarity="" />
          <text x={MID - 8 * m} y={LY - 20} textAnchor="middle" fontSize="11" fontWeight="700" fill="#F3F2EC">{text}</text>
        </g>
      )
    case 'fuse': {
      const glass = look.variant === 'glass'
      return (
        <g>
          <rect x={MID - 58} y={LY - 19} width="116" height="38" fill={glass ? '#F2F5F4' : '#ECE6D8'} fillOpacity={glass ? 0.3 : 1} stroke={glass ? '#dfe5e8' : '#cfc8b8'} strokeWidth="1.5" />
          {glass && (look.blownGlass ? (
            <g>
              <ellipse cx={MID} cy={LY} rx="24" ry="16" fill="#6E7377" fillOpacity="0.4" />
              <line x1={MID - 56} y1={LY - 10} x2={MID - 10} y2={LY + 1} stroke="#cfd4d6" strokeWidth="2" />
              <line x1={MID + 12} y1={LY + 3} x2={MID + 56} y2={LY + 10} stroke="#cfd4d6" strokeWidth="2" />
            </g>
          ) : (
            <line x1={MID - 56} y1={LY - 10} x2={MID + 56} y2={LY + 10} stroke="#cfd4d6" strokeWidth="2" />
          ))}
          <rect x={MID - 110} y={LY - 22} width="56" height="44" rx="5" fill="#9AA3A8" stroke="#6f777c" strokeWidth="1.5" />
          <rect x={MID + 54} y={LY - 22} width="56" height="44" rx="5" fill="#9AA3A8" stroke="#6f777c" strokeWidth="1.5" />
          {glass
            ? <text x={MID + 82} y={LY + 3} textAnchor="middle" fontSize="9" fontWeight="700" fill="#2f3438">{text}</text>
            : <text x={MID} y={LY + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#2A2E31">{text}</text>}
        </g>
      )
    }
    case 'electrolytic':
      return (
        <g>
          <rect x={MID - 30} y={LY - 136} width="60" height="112" rx="8" fill="#1D3F7A" />
          <rect x={MID - 30} y={LY - 136} width="60" height="7" rx="3" fill="#C9CED2" />
          <rect x={left(12, 16)} y={LY - 124} width="16" height="96" fill="#9DB3CF" data-polarity="" />
          {[0, 1, 2, 3, 4].map(i => <rect key={i} x={left(15, 10)} y={LY - 116 + i * 19} width="10" height="3" fill="#1D3F7A" />)}
          <text transform={`translate(${MID - 7 * m} ${LY - 80}) rotate(-90)`} textAnchor="middle" fontSize="12" fontWeight="700" fill="#EEF0F3">{text}</text>
          <rect x={MID - 28} y={LY - 26} width="56" height="6" fill="#151718" />
        </g>
      )
    case 'ceramic':
      return (
        <g>
          <circle cx={MID} cy={LY - 78} r="44" fill="#B5813C" stroke="#8e6630" strokeWidth="1.5" />
          <text x={MID} y={LY - 72} textAnchor="middle" fontSize="18" fontWeight="700" fill="#2A1E12">{text}</text>
        </g>
      )
    case 'led': {
      const fill = LED_FILL[look.marking.kind === 'led' ? look.marking.colour : 'red'] ?? '#D8342C'
      return (
        <g>
          {glow && <circle cx={MID} cy={LY - 86} r="48" fill={fill} fillOpacity="0.35" />}
          <rect x={left(-12, 5)} y={LY - 110} width="5" height="84" fill="#9AA3A8" />
          <rect x={left(4, 14)} y={LY - 96} width="14" height="70" fill="#9AA3A8" data-polarity="" />
          <path d={`M ${MID - 24} ${LY - 32} L ${MID - 24} ${LY - 108} A 24 24 0 0 1 ${MID + 24} ${LY - 108} L ${MID + 24} ${LY - 32} Z`} fill={fill} fillOpacity={glow ? 0.95 : 0.78} />
          <rect x={MID - 29} y={LY - 34} width="58" height="10" rx="2" fill={fill} />
        </g>
      )
    }
  }
}

/** Where a lead leaves the body, for the legs of radial parts and the wires of axial ones. */
function leadPath(kind: PartKind, side: -1 | 1, end: number): string {
  switch (kind) {
    case 'electrolytic': return `M ${MID + side * 12} ${LY - 22} L ${MID + side * 12} ${LY - 6} Q ${MID + side * 12} ${LY} ${MID + side * 24} ${LY} L ${end} ${LY}`
    case 'ceramic': return `M ${MID + side * 12} ${LY - 40} L ${MID + side * 12} ${LY - 6} Q ${MID + side * 12} ${LY} ${MID + side * 24} ${LY} L ${end} ${LY}`
    case 'led': return `M ${MID + side * 10} ${LY - 26} L ${MID + side * 10} ${LY - 6} Q ${MID + side * 10} ${LY} ${MID + side * 22} ${LY} L ${end} ${LY}`
    default: return `M ${MID + side * 40} ${LY} L ${end} ${LY}`
  }
}

function Probe({ probe, x, side, armed, onPick }: { probe: 'red' | 'black'; x: number; side: -1 | 1; armed: boolean; onPick: (id: string) => void }) {
  return (
    <Hit id={`tip:${probe}`} onPick={onPick}>
      <g transform={`translate(${x} ${LY}) rotate(${side * 28})`}>
        <path d="M -5 2 L 0 -4 L 5 2 L 5 22 L -5 22 Z" fill="#9AA3A8" />
        <rect x="-9" y="20" width="18" height="74" rx="7" fill={PROBE_COLOUR[probe]} stroke={armed ? HIGHLIGHT : '#0d0f10'} strokeWidth={armed ? 4 : 1.5} />
      </g>
    </Hit>
  )
}

function PartMat({ meter, look, armed, glow, onPick }: {
  meter: MeterState
  look: PartLook | null
  armed: Armed | null
  glow: boolean
  onPick: (id: string) => void
}) {
  const kind = look?.kind ?? null
  // Left to right as the part lies; "Lead 1" is always the left one.
  const leads = look ? leadOrder(look) : []
  const sideOf = (lead: string): -1 | 1 => (leads.indexOf(lead) === 0 ? -1 : 1)
  const endOf = (lead: string) => (kind ? leadX(kind, lead, sideOf(lead)) : MID + sideOf(lead) * LONG)
  return (
    <svg viewBox="0 0 400 320" style={{ width: '100%', height: 'auto', display: 'block', touchAction: 'manipulation' }} aria-hidden onClick={() => onPick('')}>
      <rect x="0" y="0" width="400" height="320" rx="10" fill="#4D6572" />
      {look && kind && (
        <g opacity={meter.cx ? 0.3 : 1}>
          {kind !== 'fuse' && leads.map((lead, i) => (
            <Hit key={lead} id={`lead:${lead}`} onPick={onPick}>
              <path d={leadPath(kind, i === 0 ? -1 : 1, endOf(lead))} fill="none" stroke={STEEL} strokeWidth="4" strokeLinecap="round" />
            </Hit>
          ))}
          <Hit id="part" onPick={onPick}>
            <g stroke={armed === 'part' ? HIGHLIGHT : 'none'} strokeWidth={armed === 'part' ? 3 : 0}>
              <Body look={look} glow={glow && !meter.cx} />
            </g>
          </Hit>
          {leads.map(lead => (
            <Hit key={lead} id={`lead:${lead}`} onPick={onPick}>
              <circle cx={endOf(lead)} cy={LY} r="22" fill="transparent" />
              {kind !== 'fuse' && <circle cx={endOf(lead)} cy={LY} r="5" fill={STEEL} />}
              <text x={endOf(lead)} y={LY - (kind === 'fuse' ? 30 : 16)} textAnchor="middle" fontSize="13" fontWeight="700" fill="#F3F2EC">{leadLabel(leads, lead)}</text>
            </Hit>
          ))}
        </g>
      )}
      {meter.cx && <text x={MID} y="40" textAnchor="middle" fontSize="15" fontWeight="700" fill="#F3F2EC">The part is in the Cx slot.</text>}

      {(['red', 'black'] as const).map((p, i) => {
        const clip = meter[p].clip
        const onLead = clip !== null && !meter.cx && leads.includes(clip)
        if (onLead && clip) {
          const side = sideOf(clip)
          const shared = p === 'black' && meter.red.clip === clip
          return <Probe key={p} probe={p} x={endOf(clip) - (shared ? side * 30 : 0)} side={side} armed={armed === `tip:${p}`} onPick={onPick} />
        }
        return (
          <Hit key={p} id={`tip:${p}`} onPick={onPick}>
            <rect x={106 + i * 108} y="272" width="90" height="30" rx="10" fill={PROBE_COLOUR[p]} stroke={armed === `tip:${p}` ? HIGHLIGHT : '#0d0f10'} strokeWidth={armed === `tip:${p}` ? 4 : 1.5} />
            <text x={151 + i * 108} y="292" textAnchor="middle" fontSize="12" fontWeight="700" fill="#F3F2EC">{p === 'red' ? 'Red probe' : 'Black probe'}</text>
          </Hit>
        )
      })}
    </svg>
  )
}

export function FlatMeter({ meter, shown, look, armed, onPick }: {
  meter: MeterState
  shown: Display
  look: PartLook | null
  armed: Armed | null
  /** A tap on nothing sends null, as the 3D scene does, which puts down whatever was picked up. */
  onPick: (id: string | null) => void
}) {
  const pick = (id: string) => onPick(id === '' ? null : id)
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start', justifyContent: 'center', padding: 8 }}>
      <div style={{ flex: '1 1 260px', maxWidth: 380 }}>
        <MeterFront meter={meter} shown={shown} armed={armed} partColour={partColour(look)} onPick={pick} />
      </div>
      <div style={{ flex: '1 1 300px', maxWidth: 520, alignSelf: 'center' }}>
        <PartMat meter={meter} look={look} armed={armed} glow={shown.glow} onPick={pick} />
      </div>
    </div>
  )
}
