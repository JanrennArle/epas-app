/**
 * A four-band resistor, read from the left (Module 1, lo2 r2). The bands are
 * the ones the worked example beside it reads, drawn in their real colours as
 * objects (design-system.md section 9). The reading direction is the one
 * accent; nothing here is a hazard, so nothing is red.
 */
const label = { fill: 'var(--ink-2)', fontFamily: 'var(--font-sans)', fontSize: 13 } as const
const lead = { stroke: 'var(--ink-3)', strokeWidth: 1.25, fill: 'none' } as const

const BANDS = [
  { x: 92, colour: '#7A4B2A', text: '1st digit', labelX: 40 },
  { x: 118, colour: '#2F8A4C', text: '2nd digit', labelX: 118 },
  { x: 144, colour: '#F0C419', text: 'Zeros to add', labelX: 200 },
  { x: 232, colour: '#B08A2E', text: 'Tolerance', labelX: 296 },
] as const

export function ResistorBands() {
  return (
    <svg viewBox="0 0 340 150" aria-hidden="true" focusable="false" style={{ maxWidth: 460 }}>
      <text x={92} y={18} style={{ ...label, fill: 'var(--accent)' }}>Read this way</text>
      <line x1={92} y1={30} x2={170} y2={30} style={{ stroke: 'var(--accent)', strokeWidth: 1.75 }} />
      <path d="M170 25 L178 30 L170 35 Z" style={{ fill: 'var(--accent)' }} />

      <line x1={8} y1={72} x2={60} y2={72} style={lead} />
      <line x1={280} y1={72} x2={332} y2={72} style={lead} />
      <rect x={60} y={50} width={220} height={44} rx={20} style={{ fill: '#E6D5B0' }} />
      {BANDS.map(b => <rect key={b.x} x={b.x} y={50} width={14} height={44} style={{ fill: b.colour }} />)}
      <rect x={60} y={50} width={220} height={44} rx={20} style={{ fill: 'none', stroke: 'var(--ink)', strokeWidth: 1.75 }} />

      {BANDS.map(b => (
        <g key={b.text}>
          <line x1={b.x + 7} y1={96} x2={b.labelX} y2={120} style={lead} />
          <text x={b.labelX} y={138} textAnchor="middle" style={label}>{b.text}</text>
        </g>
      ))}
    </svg>
  )
}
