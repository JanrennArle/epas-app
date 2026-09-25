import type { ReactNode } from 'react'
import { DIAL } from '../../lib/meter'
import type { DialPosition, MeterFn, MeterState } from '../../lib/meter'
import { JACKS } from '../../lib/meterInput'
import { FAMILY_OF, LEADS } from '../../lib/samples'
import type { PartKind } from '../../lib/samples'

const SECTIONS: { fn: MeterFn; label: string }[] = [
  { fn: 'off', label: 'Off' },
  { fn: 'dcv', label: 'DC volts' },
  { fn: 'acv', label: 'AC volts' },
  { fn: 'hfe', label: 'hFE' },
  { fn: 'diode', label: 'Diode and buzzer' },
  { fn: 'ohm', label: 'Ohms' },
  { fn: 'cap', label: 'Capacitance' },
  { fn: 'dca', label: 'DC current' },
]

/** A dial position as a student would say it: "200 mV", "2kΩ", "20µF". */
export function positionName(d: DialPosition): string {
  switch (d.fn) {
    case 'off': return 'OFF'
    case 'hfe': return 'hFE'
    case 'diode': return 'Diode and buzzer'
    case 'dcv': return d.label.endsWith('m') ? `${d.label.slice(0, -1)} mV DC` : `${d.label} V DC`
    case 'acv': return `${d.label} V AC`
    case 'ohm': return `${d.label}Ω`
    case 'cap': return `${d.label}F`
    case 'dca': return d.label.endsWith('m') ? `${d.label.slice(0, -1)} mA DC` : `${d.label.slice(0, -1)} A DC`
  }
}

export const JACK_LABEL: Record<string, string> = { COM: 'COM', VOhm: 'VΩ', mA: 'mA', '20A': '20A' }

/** What each lead is called: the names the part's own markings justify. */
export function leadLabel(kind: PartKind, lead: string): string {
  if (lead === 'plus') return '+ lead'
  if (lead === 'minus') return '- lead'
  if (lead === 'anode') return 'Anode'
  if (lead === 'cathode') return 'Cathode'
  return (LEADS[kind] as readonly string[]).indexOf(lead) === 1 ? 'Lead 2' : 'Lead 1'
}

const PROBE_NAME = { red: 'Red', black: 'Black' } as const

/**
 * .wb-chip sets its text in capitals, which turns mA into MA (a different unit) and µ
 * into a capital mu. Anything printed with a unit symbol keeps the case it is written in.
 */
export const CASE = { textTransform: 'none' } as const

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'grid', gap: 6 }}>
      <span className="label" aria-hidden>{label}</span>
      <div className="wb-chips">{children}</div>
    </div>
  )
}

/**
 * Every control of the 3D meter as a button, emitting the same pick ids the scene
 * does. It is the keyboard and screen-reader path, and the whole of the simple view.
 */
export function ControlList({ meter, kind, onPicks, onDischarge }: {
  meter: MeterState
  kind: PartKind | null
  onPicks: (ids: string[]) => void
  onDischarge: () => void
}) {
  const leads = kind ? LEADS[kind] : []
  const capacitor = kind !== null && FAMILY_OF[kind] === 'capacitor'
  return (
    <div className="sign" style={{ display: 'grid', gap: 14 }} aria-label="Meter controls" role="region">
      <div role="group" aria-label="Dial" style={{ display: 'grid', gap: 6 }}>
        <span className="label" aria-hidden>Dial</span>
        <div className="wb-chips" style={{ alignItems: 'center' }}>
          <button type="button" className="wb-chip" onClick={() => onPicks(['dial:down'])} aria-label="Turn the dial one step anticlockwise">Turn left</button>
          <select
            aria-label="Dial position"
            value={meter.dial}
            onChange={e => onPicks([`dial:${e.target.value}`])}
            style={{ minHeight: 44, padding: '0 10px', font: 'inherit', color: 'var(--ink)', background: 'var(--surface)', border: '2px solid var(--line)', borderRadius: 3 }}
          >
            {SECTIONS.map(s => (
              <optgroup key={s.fn} label={s.label}>
                {DIAL.filter(d => d.fn === s.fn).map(d => <option key={d.id} value={d.id}>{positionName(d)}</option>)}
              </optgroup>
            ))}
          </select>
          <button type="button" className="wb-chip" onClick={() => onPicks(['dial:up'])} aria-label="Turn the dial one step clockwise">Turn right</button>
        </div>
      </div>

      {(['black', 'red'] as const).map(p => (
        <Group key={`plug-${p}`} label={`${PROBE_NAME[p]} plug`}>
          {JACKS.map(j => (
            <button
              key={j}
              type="button"
              className="wb-chip"
              aria-pressed={meter[p].jack === j}
              aria-label={`${PROBE_NAME[p]} plug in ${JACK_LABEL[j]}`}
              onClick={() => onPicks([`plug:${p}`, `jack:${j}`])}
              style={CASE}
            >
              {JACK_LABEL[j]}
            </button>
          ))}
        </Group>
      ))}

      {kind && (['black', 'red'] as const).map(p => (
        <Group key={`tip-${p}`} label={`${PROBE_NAME[p]} probe`}>
          {leads.map(lead => {
            const on = meter[p].clip === lead
            const picks = on ? [`tip:${p}`] : meter[p].clip !== null ? [`tip:${p}`, `tip:${p}`, `lead:${lead}`] : [`tip:${p}`, `lead:${lead}`]
            return (
              <button
                key={lead}
                type="button"
                className="wb-chip"
                aria-pressed={on}
                aria-label={`${PROBE_NAME[p]} probe on ${leadLabel(kind, lead)}`}
                onClick={() => onPicks(picks)}
              >
                {leadLabel(kind, lead)}
              </button>
            )
          })}
        </Group>
      ))}

      <Group label="Cx slot">
        <button type="button" className="wb-chip" aria-pressed={meter.cx} onClick={() => onPicks(meter.cx ? ['cx'] : ['part', 'cx'])}>
          Part in the slot
        </button>
      </Group>

      {capacitor && (
        <Group label="Discharge">
          <button type="button" className="wb-chip" onClick={onDischarge}>Discharge through a resistor</button>
        </Group>
      )}

      <Group label="Power">
        <button type="button" className="wb-chip" aria-pressed={meter.power} onClick={() => onPicks(['power'])}>
          Power
        </button>
      </Group>
    </div>
  )
}
