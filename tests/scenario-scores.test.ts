// tests/scenario-scores.test.ts
//
// Pins everything a fault-finding lab is scored on, for every scenario, so a
// change to what a scenario SAYS can never move what it SCORES.
//
// Written for 6.11, which rewrote the text of two test points that taught a
// physically wrong and unsafe reading (continuity "across the plug pins" of a
// healthy fan or iron reading near zero, which on a real appliance means a
// short): the fan's `tp-plug` and the flat iron's `tp-cord`. Only their
// `action` and their `'*'` reading changed. `scoreDiagnosis` reads the
// scenario's `actualFault`, the fault ids, and each test point's id, position
// and `implicates` (through `requiredTests`); a fault reading (any key but
// `'*'`) is what a student sees when the test exposes the fault. All of those
// are pinned below as literals taken from the scenarios before the change.
//
// The digest is SHA-256 over `scoreDiagnosis` for every scenario, every fault
// named, and every ordered sequence of distinct test points (every subset in
// every order, the empty one included), computed before the change. It moves
// if any scored field moves, including through `src/lib/diagnose.ts`, which is
// frozen.
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { SCENARIOS } from '../src/content/scenarios'
import { requiredTests, scoreDiagnosis, type Scenario } from '../src/lib/diagnose'

/** What scoring reads, plus what a student sees when a test exposes the fault. */
function scored(s: Scenario) {
  return {
    actualFault: s.actualFault,
    faults: s.faults.map(f => f.id),
    testPoints: s.testPoints.map(t => ({
      id: t.id,
      implicates: [...t.implicates],
      faultReadings: Object.fromEntries(Object.entries(t.readings).filter(([k]) => k !== '*')),
    })),
    requiredTests: requiredTests(s),
  }
}

/** Every ordered sequence of distinct items, the empty one first. */
function orders<T>(items: readonly T[]): T[][] {
  const out: T[][] = [[]]
  const grow = (prefix: T[], rest: readonly T[]) => {
    rest.forEach((x, i) => {
      const next = [...prefix, x]
      out.push(next)
      grow(next, [...rest.slice(0, i), ...rest.slice(i + 1)])
    })
  }
  grow([], items)
  return out
}

function scoreTable(): string {
  const lines: string[] = []
  for (const id of Object.keys(SCENARIOS).sort()) {
    const s = SCENARIOS[id]!
    const ids = s.testPoints.map(t => t.id)
    for (const used of orders(ids)) {
      for (const f of s.faults) {
        const r = scoreDiagnosis(s, used, f.id)
        lines.push(`${id}|${used.join(',')}|${f.id}|${r.correct}|${r.score.toFixed(6)}`)
      }
    }
  }
  return lines.join('\n')
}

const PINNED: Record<string, ReturnType<typeof scored>> = {
  'fan': {"actualFault":"fuse","faults":["cord","fuse","switch","capacitor","winding"],"testPoints":[{"id":"tp-plug","implicates":["cord"],"faultReadings":{"cord":"OL"}},{"id":"tp-switch","implicates":["switch"],"faultReadings":{"switch":"OL on every speed"}},{"id":"tp-fuse","implicates":["fuse"],"faultReadings":{"fuse":"OL"}},{"id":"tp-cap","implicates":["capacitor"],"faultReadings":{"capacitor":"0.1 uF against a marked 1.5 uF"}},{"id":"tp-wind","implicates":["winding"],"faultReadings":{"winding":"OL"}}],"requiredTests":3},
  'flat-iron': {"actualFault":"element","faults":["cord","thermostat","fuse","element"],"testPoints":[{"id":"tp-cord","implicates":["cord"],"faultReadings":{"cord":"OL"}},{"id":"tp-stat","implicates":["thermostat"],"faultReadings":{"thermostat":"OL with the dial at maximum"}},{"id":"tp-fuse","implicates":["fuse"],"faultReadings":{"fuse":"OL"}},{"id":"tp-elem","implicates":["element"],"faultReadings":{"element":"OL"}}],"requiredTests":4},
  'lamp': {"actualFault":"cell","faults":["adaptor","jack","charger","cell","led"],"testPoints":[{"id":"tp-adaptor","implicates":["adaptor"],"faultReadings":{"adaptor":"0.0 V"}},{"id":"tp-jack","implicates":["jack"],"faultReadings":{"jack":"0.0 V, and the reading flickers when you wiggle the plug"}},{"id":"tp-charge","implicates":["charger"],"faultReadings":{"charger":"0.0 V"}},{"id":"tp-cell","implicates":["cell"],"faultReadings":{"cell":"3.1 V, and it falls to 2.8 V as soon as the lamp is switched on"}},{"id":"tp-led","implicates":["led"],"faultReadings":{"led":"OL"}}],"requiredTests":4},
  'cctv': {"actualFault":"connector","faults":["psu","connector","cable","camera","channel"],"testPoints":[{"id":"tp-psu","implicates":["psu"],"faultReadings":{"psu":"0.0 V"}},{"id":"tp-conn","implicates":["connector"],"faultReadings":{"connector":"Green corrosion on the centre pin, and continuity is intermittent when moved"}},{"id":"tp-cable","implicates":["cable"],"faultReadings":{"cable":"OL on the centre conductor"}},{"id":"tp-cam","implicates":["camera"],"faultReadings":{"camera":"The substitute gives a picture"}},{"id":"tp-chan","implicates":["channel"],"faultReadings":{"channel":"The picture appears on the other input"}}],"requiredTests":2},
  'fas-zone': {"actualFault":"wiring","faults":["endline","wiring","base","head","card"],"testPoints":[{"id":"tp-panel","implicates":["card"],"faultReadings":{"card":"6.8 kilohm, the zone itself is healthy"}},{"id":"tp-first","implicates":["wiring"],"faultReadings":{"wiring":"OL"}},{"id":"tp-base","implicates":["base"],"faultReadings":{"base":"One head turns freely in its base and does not latch"}},{"id":"tp-endline","implicates":["endline"],"faultReadings":{"endline":"OL, and no resistor is fitted"}},{"id":"tp-head","implicates":["head"],"faultReadings":{"head":"The zone reads normally with the substitute fitted"}}],"requiredTests":2},
  'amp': {"actualFault":"output","faults":["lead","output","speakerlead","driver","rails"],"testPoints":[{"id":"tp-lead","implicates":["lead"],"faultReadings":{"lead":"The silence follows the lead to the other channel"}},{"id":"tp-rails","implicates":["rails"],"faultReadings":{"rails":"Positive rail correct, negative rail at 0.0 V"}},{"id":"tp-out","implicates":["output"],"faultReadings":{"output":"0.00 V AC while the left terminals read 2.4 V AC"}},{"id":"tp-speakerlead","implicates":["speakerlead"],"faultReadings":{"speakerlead":"OL on one conductor"}},{"id":"tp-driver","implicates":["driver"],"faultReadings":{"driver":"OL"}}],"requiredTests":3},
  'tv': {"actualFault":"backlight","faults":["psu","backlight","tcon","main","panel"],"testPoints":[{"id":"tp-standby","implicates":["psu"],"faultReadings":{"psu":"0.0 V"}},{"id":"tp-torch","implicates":["backlight","panel"],"faultReadings":{"backlight":"A faint but complete picture is visible under the torch","panel":"A cracked line runs across the panel under the torch"}},{"id":"tp-bldriver","implicates":["backlight"],"faultReadings":{"backlight":"0.0 V, and the enable line is present. The driver tries briefly each time the set is switched on, then shuts down"}},{"id":"tp-tcon","implicates":["tcon"],"faultReadings":{"tcon":"The picture returns with the substitute fitted"}},{"id":"tp-main","implicates":["main"],"faultReadings":{"main":"No signal on the output"}}],"requiredTests":3},
  'motor-control': {"actualFault":"contacts","faults":["switch","wiring","input","coil","contacts"],"testPoints":[{"id":"tp-switch","implicates":["switch"],"faultReadings":{"switch":"No change when operated"}},{"id":"tp-wiring","implicates":["wiring"],"faultReadings":{"wiring":"OL on one core"}},{"id":"tp-input","implicates":["input"],"faultReadings":{"input":"The indicator does not change state"}},{"id":"tp-coil","implicates":["coil"],"faultReadings":{"coil":"Coil is energised when it should not be"}},{"id":"tp-contacts","implicates":["contacts"],"faultReadings":{"contacts":"0.1 ohm, still closed with no coil voltage"}}],"requiredTests":5},
}

const PINNED_DIGEST = 'bae2fdf531db54a1743342654e668c411d760b3d19ce558ad6e97c6305a001f4'

describe('scenario scoring is pinned', () => {
  it('pins every scenario in the registry, and only those', () => {
    expect(Object.keys(SCENARIOS).sort()).toEqual(Object.keys(PINNED).sort())
  })

  it.each(Object.keys(PINNED))('%s scores on exactly the fields it did before 6.11', id => {
    const s = SCENARIOS[id]
    expect(s).toBeDefined()
    expect(scored(s!)).toEqual(PINNED[id])
  })

  it('gives every answer order the score it gave before 6.11', () => {
    const table = scoreTable()
    // The sweep is real: 8 scenarios, every order of their test points, every fault.
    expect(table.split('\n').length).toBeGreaterThan(10000)
    expect(createHash('sha256').update(table).digest('hex')).toBe(PINNED_DIGEST)
  })
})

describe('no cord test reads across the plug pins', () => {
  // Across the pins of a healthy appliance the meter reads its load (a fan's
  // winding, an iron's element); a reading near zero there means a short, and
  // a student taught it is "healthy" would plug a shorted appliance in. A cord
  // is tested one conductor at a time, plug pin to its terminal inside, as m3
  // and m4 teach.
  it.each(Object.keys(SCENARIOS))('%s', id => {
    for (const t of SCENARIOS[id]!.testPoints) {
      expect(t.action, `${id}/${t.id}`).not.toMatch(/across the plug pins/i)
    }
  })
})
