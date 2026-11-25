import { m1 } from '../../../src/content/m1'
import type { LearningOutcome, Module, OutcomeItem } from '../../../src/lib/types'

/**
 * The good outcome: the worked sample of docs/redesign/lessons.md section 6,
 * Module 1 outcome `lo3` in the new format, copied from the document line for
 * line (the items array is cut straight out of its code block). Test only.
 *
 * Every bad fixture in `bad.ts` is this outcome, inside Module 1, with one
 * defect put in. If the sample in lessons.md changes, copy it here again.
 */
export const SAMPLE_ITEMS: OutcomeItem[] = [
  {
    kind: 'reading',
    id: 'r1',
    title: 'Asking the meter the right question',
    learn: [
      'Match a meter mode to what you want to find out about a part',
      'Pick a range and read the display without being fooled by it',
      'Decide whether a measured value is acceptable for the part\'s marking',
    ],
    blocks: [
      { kind: 'text', md: 'A digital multimeter answers a different question in each mode. Choosing the wrong mode is the most common reason a good component appears faulty.' },
      { kind: 'text', md: 'So decide the question before you pick up the probes. Is there an unbroken path? How much does this resist current? Does it conduct one way only? Is there voltage here? The table matches each question to its mode.' },
      { kind: 'table',
        headers: ['Mode', 'Question it answers', 'Use it on'],
        rows: [
          ['Ohms', 'How much does this resist current?', 'Resistors, heating elements, motor windings'],
          ['Continuity', 'Is there an unbroken path?', 'Fuses, switches, cables, connectors'],
          ['Diode test', 'Does this conduct one way only?', 'Diodes, LEDs, transistor junctions'],
          ['DC volts', 'What potential is present here?', 'Live circuits, batteries, supply rails'],
        ] },
      { kind: 'heading', text: 'Ranges and the display' },
      { kind: 'text', md: 'The meter in the lab is a manual range meter. Each mode has several ranges, and you choose one with the dial. Choose the lowest range that is still higher than the value you expect. A lower range shows more digits of the same value, so you can see small differences.' },
      { kind: 'text', md: 'If the display shows the over-range sign (OL on some meters, a lone 1 at the left of the display on others), the value is higher than that range can show. Go up one range and read again. Over-range on the highest ohms range means the meter can find no path through the part at all.' },
      { kind: 'heading', text: 'Is the reading good enough?' },
      { kind: 'text', md: 'No part measures exactly what is printed on it. The marking gives a value and a tolerance, and a healthy part reads anywhere inside that band. Work out the band first, then compare.' },
      { kind: 'example',
        title: 'Is this resistor good?',
        given: 'A resistor is marked 1 kilohm, 5 percent. On the 2 kilohm range the meter settles at 0.968 kilohms.',
        steps: [
          'Five percent of 1000 ohms is 50 ohms.',
          'So a healthy part reads anywhere from 950 ohms to 1050 ohms.',
          '0.968 kilohms is 968 ohms, which is inside the band.',
        ],
        result: 'The resistor is within tolerance. It is good, so the fault is somewhere else.' },
      { kind: 'text', md: 'Now a second part: marked 220 ohms, 5 percent, reading 251 ohms. Five percent of 220 is 11, so the band runs from 209 to 231 ohms. 251 is outside it. This resistor has drifted and should be replaced.' },
    ],
    summary: [
      'Each meter mode answers one question. Decide the question first.',
      'Use the lowest range that is still above the value you expect.',
      'Over-range means go up a range. Over-range on the highest ohms range means there is no path.',
      'A part is good when its reading is inside the marked value plus or minus its tolerance.',
    ],
  },
  {
    kind: 'reading',
    id: 'r2',
    title: 'Making a part safe to measure',
    learn: [
      'Explain why an unplugged appliance can still hurt you',
      'Make a mains appliance safe before a probe touches a part',
      'Explain why a part is measured with one leg out of the circuit',
    ],
    blocks: [
      { kind: 'text', md: 'Ohms, continuity and diode test all work the same way. The meter sends a tiny current of its own through the part and watches what happens. That gives a true answer only when the meter is the one source of energy in the circuit. Any other voltage, from the wall socket or from a charged capacitor, spoils the reading and can destroy the meter or injure you.' },
      { kind: 'heading', text: 'The charge that stays behind' },
      { kind: 'text', md: 'Pulling the plug removes the supply, but it does not empty the appliance. The large filter capacitor in a power supply can stay charged to more than 300 volts, for minutes or longer. You cannot see the charge. Only a meter can show you that it is gone.' },
      { kind: 'safety', md: 'A filter capacitor can hold a lethal charge long after the unit is unplugged. Until your meter has shown that the capacitor is empty, only two things may touch the board: the insulated meter probes and the insulated clips of a bleeder resistor. Discharge the capacitor through a bleeder resistor of about 2.2 kilohms rated 5 watts. Never short the terminals with a screwdriver: it welds the tip, damages the capacitor, and throws molten metal. Open a mains appliance only in the workshop, with your teacher present.' },
      { kind: 'steps',
        title: 'Measure a resistor inside a mains appliance',
        items: [
          'Switch the appliance off and pull its plug out of the wall socket. Keep the plug where you can see it, so nobody restores the supply while you work.',
          'With the supply still isolated, open the case. Touch only the case and its screws, not the board.',
          'With the supply still isolated, put the black lead in COM and the red lead in the volts and ohms jack, never in a current jack. Set the meter to its highest DC volts range.',
          'Hold the probes by their insulated grips and place them across the two terminals of the filter capacitor. Read the stored voltage.',
          'If the meter shows more than a volt or two, clip the bleeder resistor across the same two terminals. Keep it there for a slow count of ten, then take it off.',
          'Measure across the capacitor again on DC volts. Repeat the bleeder and the measurement until the reading is close to zero. The supply stays isolated the whole time.',
          'With the supply isolated and the capacitor empty, lift one leg of the resistor out of the circuit.',
          'Set the meter to ohms, on the range just above the resistor\'s marked value. Touch the probes to the two leads, let the reading settle, and write it down. Compare it against the marked value and its tolerance.',
          'Refit the leg you lifted, or fit the replacement part. Close the case, and only then restore the supply and test the appliance under normal operation.',
        ] },
      { kind: 'heading', text: 'Why one leg comes out' },
      { kind: 'note', md: 'Measuring a resistor while it is still soldered into a circuit usually reads low, because other parts in parallel with it also carry current. Lifting one leg removes those parallel paths.' },
      { kind: 'example',
        title: 'A capacitor that is not empty yet',
        given: 'You unplug a lamp charger, open its case, and measure 187 volts DC across the filter capacitor. The supply is isolated, and nothing but the probes has touched the board.',
        steps: [
          '187 volts is far above zero, so the board is still dangerous.',
          'With the supply still isolated, you clip the 2.2 kilohm, 5 watt bleeder resistor across the capacitor terminals and count slowly to ten.',
          'You take the bleeder off and measure again on DC volts. The meter reads 0.2 volts.',
        ],
        result: 'The capacitor is empty. With the supply still isolated, you can now lift a leg and measure in ohms.' },
      { kind: 'heading', text: 'A loose part on the bench' },
      { kind: 'text', md: 'A part that is already out of its circuit has no supply to isolate. A capacitor can still carry a charge from the last time it was used. Before an ohms or capacitance reading on a capacitor, check it on DC volts and discharge it the same way.' },
    ],
    summary: [
      'Unplugged is not the same as safe. A filter capacitor keeps its charge.',
      'Prove the capacitor is empty with the meter on DC volts. Discharge it through a bleeder resistor, never with a screwdriver.',
      'Until the capacitor is proven empty, only insulated probes and bleeder clips touch the board.',
      'Lift one leg so the meter reads the part and not the rest of the board.',
      'Restore the supply only after the case is closed.',
    ],
  },
  {
    kind: 'lab',
    id: 'lab1',
    title: 'Multimeter lab: test the parts',
    minutes: 15,
    simId: 'multimeter',
    config: { preset: 'test' },
    brief: 'Five parts are on the bench. Measure each one, type what the meter shows, then decide whether the part is good. Take the reading before you judge: a judgement without a suitable reading is recorded as a mistake.',
  },
]

/** Module 1's own `lo3`, whose quiz the sample keeps byte for byte. */
function m1Lo3(): LearningOutcome {
  const lo3 = m1.outcomes.find(o => o.id === 'lo3')
  if (!lo3) throw new Error('m1 has no lo3')
  return lo3
}

/** The sample outcome: Module 1's `lo3` with `name` and `items` in place of `lessons`. */
export function sampleOutcome(): LearningOutcome {
  const { quiz } = m1Lo3()
  return {
    id: 'lo3',
    title: 'Demonstrate procedures in testing electronic components',
    name: 'Testing components with a multimeter',
    items: structuredClone(SAMPLE_ITEMS),
    quiz: structuredClone(quiz),
  }
}

/**
 * Module 1 as it is today, with `lo3` replaced by the sample. Since 6.1 the
 * module's own `lo3` is the sample, so the replacement changes nothing; it is
 * kept so this stays the sample if `lo3` is ever edited. The fixtures that need
 * a legacy outcome make one themselves (`legacyLo1` in bad.ts). A fresh deep
 * copy on every call, so a fixture may edit it.
 */
export function goodModule(): Module {
  const m = structuredClone(m1)
  m.outcomes = m.outcomes.map(o => (o.id === 'lo3' ? sampleOutcome() : o))
  return m
}
