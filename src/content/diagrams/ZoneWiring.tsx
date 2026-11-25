/**
 * Two conventional zones drawn as single lines from the panel (Module 6, lo2
 * r1): one run that passes through every detector and ends at the end of line
 * resistor, and one with a spur that leaves a detector unwatched. The cable
 * stands for the pair. Nothing here is a hazard, so nothing is red.
 */
const label = { fill: 'var(--ink-2)', fontFamily: 'var(--font-sans)', fontSize: 13 } as const
const wire = { stroke: 'var(--ink)', strokeWidth: 1.75, fill: 'none' } as const
const device = { fill: 'var(--paper)', stroke: 'var(--ink)', strokeWidth: 1.75 } as const

function Panel({ y }: { y: number }) {
  return (
    <g>
      <rect x={8} y={y - 16} width={50} height={32} rx={3} style={device} />
      <text x={33} y={y + 4.5} textAnchor="middle" style={{ ...label, fill: 'var(--ink)' }}>Panel</text>
    </g>
  )
}

function Resistor({ x, y }: { x: number; y: number }) {
  return <rect x={x} y={y - 7} width={30} height={14} style={device} />
}

export function ZoneWiring() {
  return (
    <svg viewBox="0 0 340 228" aria-hidden="true" focusable="false" style={{ maxWidth: 460 }}>
      <text x={8} y={18} style={{ ...label, fill: 'var(--ink)', fontWeight: 600 }}>One run</text>
      <Panel y={64} />
      <line x1={58} y1={64} x2={270} y2={64} style={wire} />
      {[112, 172, 232].map(x => <circle key={x} cx={x} cy={64} r={11} style={device} />)}
      <Resistor x={270} y={64} />
      <text x={172} y={42} textAnchor="middle" style={label}>Detectors</text>
      <text x={332} y={94} textAnchor="end" style={label}>End of line resistor</text>

      <text x={8} y={128} style={{ ...label, fill: 'var(--ink)', fontWeight: 600 }}>With a spur</text>
      <Panel y={160} />
      <line x1={58} y1={160} x2={210} y2={160} style={wire} />
      {[112, 172].map(x => <circle key={x} cx={x} cy={160} r={11} style={device} />)}
      <Resistor x={210} y={160} />
      <polyline points="112,171 112,204 161,204" style={wire} />
      <circle cx={172} cy={204} r={11} style={device} />
      <text x={194} y={208.5} style={label}>Spur: not watched</text>
    </svg>
  )
}
