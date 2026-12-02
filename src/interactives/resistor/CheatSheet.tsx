import { COLOURS } from '../../lib/resistor'
import { BAND_HEX } from '../meter/parts'

const PREFIX = ['', ' k', ' M', ' G']

/** A multiplier the way the spec's table prints it: × 1, × 10, × 100, × 1 k ... × 1 G, × 0.1, × 0.01. */
function times(exp: number): string {
  if (exp < 0) return `× 0.${'0'.repeat(-exp - 1)}1`
  return `× 1${'0'.repeat(exp % 3)}${PREFIX[Math.floor(exp / 3)] ?? ''}`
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
