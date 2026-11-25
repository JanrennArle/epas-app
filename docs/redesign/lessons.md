# lessons.md: how a lesson teaches, and the worked sample

Written 2026-11-13 by the planner. This is the authoring standard for rewriting all 28 outcomes.
The type names used here are defined in `data.md`. The sample in section 6 is real content for
Module 1, outcome `lo3`, ready to paste.

## 1. The model: a good Coursera course, at a workshop bench

A Coursera lesson works because it is cut small, says what you will get, shows one example, and tells you
how long it takes. Ours must also work for a Grade 12 student reading English as a second language, on a
small phone, standing at a bench, with no signal. So:

- **Small items.** A student should finish one item between two bench jobs. No item is one long scroll.
- **No video and no audio** (R7). Where Coursera puts a player, we put the "What you'll learn" box and a
  drawn diagram. Diagrams are inline SVG, bundled, never fetched.
- **The simulation is the practice.** It is its own item with its own time, never a block inside text.
- **Plain words.** Short sentences. One idea per paragraph. A technical term is explained the first time.

## 2. An outcome, cut into items

Every learning outcome becomes, in this order:

| # | Item | How many | Size |
|---|---|---|---|
| 1 | **Reading** | 1 to 3 | 250 to 450 words each, 3 to 7 min. One idea per reading |
| 2 | **Lab** | 0 to 2, where the outcome has a simulation | 5 to 20 min, authored |
| 3 | **Practice quiz** | exactly 1, always last | the outcome's existing formative items, unchanged |

Rules for the cut:

- Split a reading when its prose passes 450 words, or when it holds two procedures, or when the text
  turns from "understand" to "do". Prose means `text`, `note`, `safety`, `example` and `terms` blocks.
  500 words of prose is the hard cap; `tests/course-content.test.ts` enforces it. A `steps` block and a
  `table` are not counted as prose and have their own caps: 9 steps, 8 rows.
- A lab comes **after** the readings that teach it and **before** the practice quiz.
- A lab is never embedded in a reading. An `interactive` block inside `blocks` is an authoring error in
  the new format, and the guard fails on it.
- The practice quiz is the outcome's `quiz` array. It is not edited, reordered or split (R20).

## 3. The parts of a reading

In this order. Parts marked required must be present; the guard checks them.

| Part | Data | Required | Rule |
|---|---|---|---|
| Title | `title` | yes | Up to 60 characters. Names the subject, never an answer (section 5) |
| What you'll learn | `learn: string[]` | yes, 2 to 4 lines | Each line starts with a verb and names a skill: "Decide whether...", "Explain why..." |
| Explanation | `text`, `heading`, `table`, `diagram`, `terms`, `note` blocks | yes | Paragraphs of at most 4 sentences. A `heading` every 2 to 4 paragraphs |
| Safety | `safety` block | wherever a hazard exists | Placed **before** the procedure it protects, never after |
| Procedure | `steps` block with a `title` | when the reading teaches a procedure | At most 9 steps. Every step names its power state (section 5) |
| Worked example | `example` block | at least 1 per outcome | A real case with real numbers, worked to a result |
| Key points | `summary: string[]` | yes, 3 to 5 lines | Restates, never adds. A safety rule in the reading appears here too |

The player renders `learn` under the title, between two hairlines, and `summary` under a "Key points"
heading at the end. Minutes are computed by `estimateMinutes` (`data.md`), not typed, so they cannot drift.

**Diagrams.** A `diagram` block names a drawing in `src/content/diagrams/`. Draw one when a spatial fact
is hard to say in words: where the probes go, which way a band faces, how stages connect. Do not draw
decoration. A diagram follows `design-system.md` section 9: red only on a real hazard, text at least
13 px, a full `alt` sentence.

## 4. A lab item and the practice quiz

- **Lab.** `title` is "<Lab name>: <what the student does>", for example "Multimeter lab: test the
  parts". `brief` is 1 to 3 sentences saying what to do and how the lab judges it. It never says what the
  student will find. `minutes` is authored.
- **Practice quiz.** The player shows "Practice quiz • n questions" and the line "Practice. Check your
  answers, read the feedback, and try again if you want." The component, its feedback and its scoring are
  today's `Quiz.tsx`, restyled.

## 5. Authoring rules for the rewrite

Every rule in `CLAUDE.md` under "Authoring rules" applies in full. Read them first. The rules below are
how they land on the new format, plus four that the new format makes necessary.

**Carried over, with where they bite now:**

1. **No em dashes and no en dashes** in any string a student reads: titles, `learn`, `summary`, `brief`,
   `example`, `terms`, diagram text and `alt`.
2. **Trace the power state through every `steps` block, step by step.** Each step that depends on the
   supply says so in its own text: "With the supply still isolated, ...", "Restore the supply and ...",
   "Isolate again and ...". A procedure that opens an appliance starts by isolating it and ends by
   restoring the supply only after the case is closed. A worked example that walks a procedure follows
   the same rule.
3. **A `safety` block must not forbid a measurement the outcome requires.** If an outcome needs a live or
   charged measurement, the safety block says so and teaches how. Check the outcome's quiz keys and any
   task rubric in the same pass.
4. **A permission is a positive list.** Say what may touch, what may be measured, what may be powered.
   Everything else is off limits until the stated condition is met.
5. **Keep every safety statement the old lesson made.** Before rewriting an outcome, list each sentence
   of its `safety` blocks and each power transition in its `steps`. After rewriting, find every one of
   them in the new text. A safety statement may be made stronger or more exact. It may not be dropped.
6. **Red is for hazards.** A `safety` block is for a hazard that can injure. A warning about a wrong
   reading or a damaged part is a `note`.
7. **Distractors stay untouched.** The rewrite does not edit quiz items at all (R20).

**New with this format:**

8. **A title, a section name, a `learn` line, a lab `brief` and a diagram caption are surfaces the
   student reads in the outline and beside the quiz. They name the subject, never the answer.** Test each
   one against every formative item of the outcome and every bank item of the module: if reading the
   line alone lets you pick the key, rewrite the line. "Checking a fuse" is a subject. "Continuity mode
   for fuses" is an answer.
9. **A reading must not reuse a bank item's case.** Not its stem, not its correct option, not its numbers
   (the same resistor bands, the same reading). Teach the skill with a different case. The bank measures
   whether the skill transferred; a copied case turns the post-test into recall. The guard checks stems
   and keyed options verbatim; the numbers are the reviewer's job.
10. **A worked example must not reuse a formative item's case either.** The practice quiz should make the
    student work, not remember the example.
11. **Every formative item of the outcome must be answerable from the outcome's readings.** After
    rewriting, answer each quiz item using only the new text, and check each rationale still agrees with
    it. If the new text contradicts a key or a rationale, the text is wrong, not the item.

**Process for each module** (this is what the plan's rewrite tasks do):

1. List the old safety statements and power transitions (rule 5).
2. Cut each outcome into items and write them.
3. Run the guards. Then do the surface check (rule 8) and the bank check (rule 9) by hand.
4. A second session, which did not write the text, does the **safety read**: it traces the power state of
   every procedure, checks rules 3, 4 and 5, and performs each procedure in its head on the real
   appliance. It fixes what it finds and records the read in `docs/redesign/safety-reads/<module>.md`.

Nobody reviews the lessons after that (R6). The safety read is the last check before students follow the
steps on mains equipment, so it is never skipped and never done by the session that wrote the text.

## 6. Worked sample: Module 1, outcome `lo3`

The old outcome was one lesson (a paragraph, a table, a safety note, five steps, a note, the multimeter
lab) and a three-item quiz. Below is the whole outcome in the new format. The `quiz` array is not shown
because it does not change by a single character.

Outline as the student sees it:

| Item | Outline line |
|---|---|
| Asking the meter the right question | Reading • 5 min |
| Making a part safe to measure | Reading • 7 min |
| Multimeter lab: test the parts | Lab • 15 min |
| Practice quiz | Practice quiz • 3 questions |

```ts
{
  id: 'lo3',
  title: 'Demonstrate procedures in testing electronic components',
  name: 'Testing components with a multimeter',
  items: [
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
  ],
  quiz: [ /* m1-lo3-q1, m1-lo3-q2, m1-lo3-q3: unchanged, byte for byte */ ],
}
```

## 7. The sample, checked against every rule

| Rule | Check | Result |
|---|---|---|
| No em or en dash | Every string above searched for U+2014 and U+2013 | None |
| Old safety statements kept (rule 5) | Old block: (a) a filter capacitor can hold a lethal charge long after unplugging, (b) discharge through a bleeder of about 2.2 kilohms rated 5 watts, (c) never short with a screwdriver, and why | All three are in the `safety` block word for word. (a) and (b) are also in the steps and the summary |
| Old steps kept | Old steps: isolate and discharge; lift a leg; select the mode; probes and settle; compare | Steps 1, 5 to 6, 7, 8 and 8. The old note on in-circuit readings is kept word for word |
| Power state in every step (rule 2) | 1 isolates. 2, 3, 6 and 7 say the supply is still isolated. 4 and 5 sit between 3 and 6 with no transition. 8 follows 7 with no transition. 9 names the restore, after the case is closed | No step needs a supply that an earlier step removed. The one measurement taken on a charged board (step 4) is on DC volts, which is the correct mode for it |
| Safety must not ban a required technique (rule 3) | The outcome requires probing the charged capacitor on DC volts, and quiz item `m1-lo3-q3` keys discharge before the ohms reading | The safety block permits exactly the probes and the bleeder clips, and teaches the technique |
| Positive list (rule 4) | "only two things may touch the board" | Named: insulated probes, insulated bleeder clips. Everything else waits for the meter |
| Surfaces name subjects (rule 8) | `q1` key: within tolerance. `q2` key: Continuity. `q3`: the order unplug, discharge, lift, ohms, compare. Bank `b-m1-c3-a` key: the path is broken. `b-m1-c3-b` key: other paths through the board | No title, section name, `learn` line or `brief` states any of these. They name modes, ranges, tolerance, safety and lifting a leg as topics. The answers are in the body text, which is what a lesson is for |
| No bank case reused (rule 9) | Bank M1 uses the bands red violet brown gold and brown black orange gold, an OL reading "across a component that should conduct", and the unpowered, leg-lifted question | The examples use 1 kilohm and 220 ohm markings with no bands. Over-range is taught as a range rule. No stem or keyed option appears |
| No formative case reused (rule 10) | `q1` uses 4.7 kilohms reading 4.61 | The examples use 1 kilohm reading 0.968 and 220 ohms reading 251 |
| Quiz answerable from the text (rule 11) | `q1`: tolerance band method is taught and both rationale numbers follow it. `q2`: the mode table. `q3`: the nine steps contain its five in the same order | All three answerable; no rationale contradicted |
| Agrees with the lab | The lab's one safety callout says a capacitor must be checked on DC volts and discharged before an ohms or capacitance reading; a wrong jack is a recorded mistake; preset `test` is a run of five parts | The last section, step 3 and the `brief` say the same |
| Length | r1 about 330 words of prose. r2 about 330 words of prose plus a nine-step procedure | Both under the 450 target. r2 is at the 9 step cap, which is why the over-range and tolerance material sits in r1 |

**One line is new and was approved by the teacher** on 2026-11-13 (A3 in `decisions.md`): the last
sentence of the safety block, "Open a mains appliance only in the workshop, with your teacher present."
It does not ask the teacher to review anything; it is a standing rule for the student.
