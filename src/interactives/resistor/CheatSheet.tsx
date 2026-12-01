import { COLOURS } from '../../lib/resistor'
import { BAND_HEX } from '../meter/parts'

function times(exp: number): string {
  if (exp === -1) return '× 0.1'
  if (exp === -2) return '× 0.01'
  return `× 1${'0'.repeat(exp)}`
}

/** The printed colour table, one row per colour. A student's reference, never marked. */
export function CheatSheet() {
  return (
    <table className="rcc-sheet">
      <caption>Colour code</caption>
      <thead>
        <tr><th scope="col">Colour</th><th scope="col">Digit</th><th scope="col">Multiplier</th><th scope="col">Tolerance</th></tr>
      </thead>
      <tbody>
        {COLOURS.map((r) => (
          <tr key={r.colour}>
            <th scope="row">
              <span className="rcc-chip" style={{ background: BAND_HEX[r.colour] }} aria-hidden />
              <span>{r.colour}</span>
            </th>
            <td>{r.digit ?? <span className="rcc-none">none</span>}</td>
            <td>{times(r.multiplierExp)}</td>
            <td>{r.tolerance === undefined ? <span className="rcc-none">none</span> : `±${r.tolerance}%`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
