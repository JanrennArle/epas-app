# 3D Multimeter Lab: Design Specification

**Date:** 2026-09-25
**Status:** Approved in conversation, awaiting written-spec review
**Parent spec:** `docs/superpowers/specs/2026-09-06-epas-learning-app-design.md`
**Builds on:** `docs/superpowers/specs/2026-09-24-3d-workbench-design.md` (the 3D stack, look and fallback)
**Visual authority:** `docs/DESIGN.md` (Shadow Board, and its 3D Workbench section)

---

## 1. Purpose

The Multimeter Trainer today is a flat panel with a fixed bench of five parts (two resistors, a fuse, two diodes). The parts and their faults never change, so a student who has done it once can answer from memory ("R2 is bad, F1 is open"). It teaches which button to press, not how to use a meter.

The teacher wants students to learn to use a real multimeter and to troubleshoot many kinds of components. The lab becomes:

- a 3D digital multimeter the student turns, zooms and operates: the range dial, the jacks, the probes, the capacitance slot;
- 3D components the student can turn and clip the probes onto;
- a sample generator, so every graded run is a fresh set of parts with different values and faults;
- a separate practice for reading an analog (needle) meter, which is what many Philippine TVL classrooms still use.

It is practice and formative work. It never feeds the pre-test, the post-test or the gain.

## 2. Decisions taken in the design conversation

| Question | Decision |
|---|---|
| Placement | Replace the old trainer everywhere: Labs and the two Module 1 lessons that embed it. |
| Components wanted | All of: the core five, switches and wiring, transistors and regulators, coils and transducers including transformers. Built in three stages (section 3). |
| "Values changeable" | The student can pick a part and its value in a practice mode. Graded runs draw random values. |
| What a graded sample asks | Good or faulty, name the fault, record the reading, and use the meter correctly. All four. |
| Digital meter | Manual range. Modelled on the DT-9205A (it has capacitance ranges and an hFE socket, unlike the DT-830). |
| Probe interaction | Approach A: one 3D scene, tap a probe then tap a lead to clip it; drag also works on a desktop. |
| Analog meter | A reading practice: the student sees a realistic analog meter face and types the reading. Drawn as a detailed 2D face, not a 3D model, so the scale stays legible on a phone. |

## 3. Scope: three stages

The full bench is about 25 kinds of part. It is built in three stages, each with its own plan, each merged before the next.

1. **Stage 1 (this spec):** the DT-9205A engine and 3D model, the sample generator, the four modes, the analog reading practice, and the core five parts: resistor, electrolytic capacitor, ceramic capacitor, rectifier and signal diode, LED, fuse (glass and ceramic). Replaces the old trainer everywhere.
2. **Stage 2:** switches and wiring (push button, toggle, slide switch, power cord, jumper wire, relay coil and contacts) and coils and transducers (transformer windings, inductor, speaker, buzzer, potentiometer, thermistor, LDR).
3. **Stage 3:** transistors (NPN and PNP by diode test between legs, and gain in the hFE socket) and the 78xx regulator.

Stage 1's engines must be written so stages 2 and 3 add part kinds as data plus a model builder, without reworking the meter, the generator's balancing or the scoring.

## 4. What the student sees and does

One screen with four modes. A mode switcher sits above the scene, as on the Workbench.

### 4.1 Practice

The student picks a part kind, a value from its standard list (for example "Resistor, 1 kΩ, 5%") and a condition (good, or one of that kind's faults), and measures it freely. Nothing is recorded.

A hint strip, on by default and switchable off, says what the meter is doing: "The dial is on 200 Ω and the part is marked 1 kΩ. The display shows 1, which means over range. Try 2k." Hints only describe the meter state; they never say whether the part is good.

### 4.2 Test the parts (graded)

A run of 8 samples in Labs. One sample sits on the bench mat at a time, with Previous and Next to move between them. For each sample the student:

1. reads its markings (colour bands, the printed capacitance code, the diode's band, the fuse rating);
2. sets the dial, puts the probe plugs in the jacks, and clips the probes to the leads (or plugs the capacitor into the Cx slot);
3. types the reading they took: a number plus a unit chosen from buttons (Ω, kΩ, MΩ, nF, µF, V, mV);
4. chooses Good or Faulty, and if Faulty, which fault, from a list shown in the same fixed order on every sample.

Nothing tells the student whether an answer is right until the run is submitted. Then the run's result shows, per sample: the verdict, the fault, the reading, what the part actually was, and any meter-handling mistakes, with a one-line explanation of each. A new run draws new samples.

### 4.3 Read the analog meter (graded)

Ten readings. Each shows the analog meter face with its range knob at a setting and the needle at rest. The student types the value and chooses the unit. After each answer the student sees the correct reading and which scale it came from. The run is recorded when the tenth answer is given. Section 7 has the detail.

### 4.4 Free look

The meter and a sample part on the mat, no task. Tapping a control names it and says what it is for: the range dial and each of its sections, the COM, VΩ, mA and 20A jacks, the Cx slot, the hFE socket, the power and HOLD buttons, the display. Tapping a part names it and says what it is.

### 4.5 The two Module 1 lessons

The lessons embed the same component through the existing interactive block:

- `preset: 'identify'` opens Free look;
- `preset: 'test'` opens a graded run of 5 samples.

The embedded view shows only the mode its preset names; the full four-mode switcher is in Labs.

### 4.6 A safety callout

The lab carries one safety callout (the `--danger` treatment, the only red on the screen): electrolytic capacitors can hold a charge, so check with DC volts and discharge through a resistor before measuring ohms or capacitance, and in a real appliance a large capacitor can hold a dangerous charge long after it is unplugged. Stage 1 parts are all out of circuit and unpowered; the callout says so. The callout shows in every mode that has a bench part (Free look, Practice, Test the parts) and not in Read the analog meter, which has no part, no probes and nothing to discharge.

## 5. How the meter behaves

A pure engine, `src/lib/meter.ts`, owns everything the meter does. The 3D and flat views only draw its output.

### 5.1 Display

A 3½-digit display, 1999 count. Over range shows a lone `1` at the left, as on the real meter. The decimal point and the unit annunciator follow the range. A 4.7 kΩ part reads `4.70` on 20k, `4.7` on 200k, `1` on 2k, `0.005` on 2M and `0.00` on 20M; each range shows only what its resolution allows, and a leading zero is always shown. A minus sign appears on DC volts when the probes are reversed.

### 5.2 Dial positions (DT-9205A)

| Section | Positions |
|---|---|
| DC V | 200 mV, 2, 20, 200, 1000 |
| AC V | 2, 20, 200, 700 |
| DC A | 2 mA, 20 mA, 200 mA, 20 A |
| Ω | 200, 2k, 20k, 200k, 2M, 20M, 200M |
| Diode and buzzer | one position |
| Capacitance | 2 nF, 20 nF, 200 nF, 2 µF, 20 µF, 200 µF |
| hFE | one position (used in stage 3) |
| OFF | one position |

At OFF the display is blank. The dial turns one detent per tap on either side, or jumps to a tapped position on its ring, or follows a drag.

### 5.3 Jacks and probes

Four jacks: COM, VΩ, mA, 20A. The black plug belongs in COM and the red in VΩ for every Stage 1 measurement. The student can put either plug in any jack.

- Red in mA or 20A while on Ω or diode: the display reads `1`, because no Ω circuit runs through those jacks; on volts it reads zero. Either way the engine notes a **wrong jack** mistake.
- Black not in COM: the display reads nothing useful and the engine notes a wrong jack mistake.
- The 20A jack is named and explained in Free look; Stage 1 has no current measurement.

Each probe tip can be clipped to one lead of the part on the mat, or be free. Polarity matters where it does on the real meter:

- **Diode position:** a good silicon diode shows its forward drop only with red on the anode; reversed it shows `1`. A good LED shows its forward drop and glows faintly when forward-biased.
- **DC V:** swapping the probes changes the sign.
- **Ω and capacitance:** polarity does not change the value.

### 5.4 Capacitors

- **Capacitance:** read by plugging the part's leads into the Cx slot with the dial on a capacitance range (probes do not measure capacitance on this meter).
- **On an Ω range:** a good capacitor's reading climbs over a couple of seconds and ends at `1`; a leaky one settles at a finite resistance; a shorted one reads near 0.
- **Residual charge:** a sample can arrive charged. DC V across it shows the charge. A Discharge action (a resistor across the leads) removes it. Measuring Ω or capacitance while it is charged shows an unstable, wrong reading and notes a **measured before discharging** mistake.

### 5.5 Readings are fixed per sample

A good part reads a little off its marked value, the way a real part does. The offset is chosen when the sample is generated and never changes, so the same measurement always gives the same number. That is what makes a typed reading checkable.

### 5.6 Buzzer

On the diode and buzzer position, a resistance below about 50 Ω sounds a short tone and shows a visual cue (for students with sound off). The tone is generated in code; no audio files.

## 6. Samples and faults

A pure engine, `src/lib/samples.ts`, turns a seed into samples.

### 6.1 Values and markings

| Part | Values | Marking the student reads |
|---|---|---|
| Resistor | E12 series, 10 Ω to 1 MΩ | 4-band (5%) or 5-band (1%) colour code; 5-band from 100 Ω up |
| Electrolytic capacitor | 1, 2.2, 4.7, 10, 22, 47, 100, 150 µF (capped under the meter's 200 µF top range, so every sample is measurable) | printed value and voltage, polarity stripe |
| Ceramic capacitor | 100 pF to 100 nF | three-digit code (`104`, `223`, `471`) and tolerance letter |
| Rectifier diode | 1N4001 to 1N4007 | printed part number, cathode band |
| Signal diode | 1N4148 | printed part number, cathode band |
| LED | red, green, yellow | colour; longer lead is the anode |
| Fuse | glass and ceramic, 0.5 A to 10 A | printed rating on the cap |

### 6.2 Faults a meter can distinguish

Only faults a student can tell apart by measuring. An item that cannot be answered from the readings would make the score unfair.

| Part | Conditions |
|---|---|
| Resistor | good; open; out of tolerance (drifted high) |
| Electrolytic, ceramic | good; open (capacitance near zero); shorted; leaky; lost capacitance |
| Diode, LED | good; open; shorted |
| Fuse | good; blown (open) |

"Wrong marking" and "reversed" are deliberately not faults: a wrong marking cannot be told from a drifted value by measurement, and reversed is a wiring mistake, not a part defect.

**No borderline items.** A good part's offset stays inside half its tolerance band. A drifted resistor reads at least 30 percent above its marking. A lost-capacitance capacitor reads at least 40 percent below. A leaky capacitor settles between 1 kΩ and 100 kΩ. The student should never face a reading a competent technician would call ambiguous.

### 6.3 Typical readings (for the teacher to confirm)

| Part | What a good one reads on this meter |
|---|---|
| Silicon rectifier (1N400x) | 0.50 to 0.70 V on diode, forward |
| Signal diode (1N4148) | 0.55 to 0.72 V on diode, forward |
| Red LED | 1.60 to 1.85 V on diode, forward, faint glow |
| Green or yellow LED | 1.75 to 1.95 V on diode, forward, faint glow |
| Fuse | under 1 Ω on 200 Ω; buzzer sounds |
| Electrolytic on Ω | climbs, ends at `1` |

These numbers are the lab's claim about real parts and go to the teacher for review, as the Workbench descriptions did. The diode position shows at most 1.999 V, so the lab's LEDs stay under it; a real green LED above 2 V reads `1` on this meter, which the teacher should mention.

### 6.4 Balance, so guessing does not pay

- A run of 8 has at least 3 different part kinds; a run of 5 has at least 3.
- A run of 8 has 3 to 5 faulty samples; a run of 5 has 2 to 3. The count varies by seed.
- Fault types are spread: no fault type makes up more than half of a run's faulty samples.
- Whether an electrolytic arrives charged is drawn the same way for good, leaky and lost-capacitance parts. Open and shorted capacitors cannot hold a charge and never arrive charged; the charge shows only on a DC volts measurement.
- Sample order, sample ids ("Sample 1" to "Sample 8") and the 3D model never depend on the fault.

### 6.5 No answer on the surface

A faulty part looks exactly like a good one: no burn marks, no scorching, no different colour. The one exception is deliberate: a blown glass fuse shows its broken wire, because seeing it is a real skill. A ceramic fuse gives no such clue. The fault choice list is always in the same fixed order.

## 7. The analog reading practice

A pure engine, `src/lib/analog.ts`, plus a drawn face component.

### 7.1 The face

A realistic drawing of a YX-360TRn-style face, the common Sanwa layout: the Ω scale on top (0 at the right, ∞ at the left, compressed to the left), the DC V and mA scales below it marked 0 to 10, 0 to 50 and 0 to 250, the AC V scale in its own colour as on the real meter, the mirror strip, and the range knob drawn at its setting. The face is drawn in code (SVG); no image files.

The AC V scale's colour on the real meter is red. In the app it is drawn in a dark orange, because `--danger` red is reserved for safety. The difference is noted in the face's legend.

### 7.2 Ranges

| Function | Ranges |
|---|---|
| Ω | ×1, ×10, ×1k, ×10k |
| DC V | 2.5, 10, 50, 250, 1000 |
| AC V | 10, 50, 250, 1000 |
| DC mA | 0.25, 2.5, 25, 250 |

The student picks the scale that matches the knob and applies the factor. The needle at 18 on the Ω scale with the knob on ×1k reads 18 kΩ. On DC V 2.5 the student reads the 0 to 250 scale and divides by 100.

### 7.3 Runs and marking

- Ten readings per run, seeded, with at least 2 Ω, 2 DC V, 1 AC V and 1 mA. Needle positions are random, including between ticks.
- A typed answer is correct when it is within half of the smallest division of the scale at that needle position, and the unit is right. That is strict on the open right of the Ω scale and forgiving on its crowded left, as reading a real scale is.
- After each answer, the correct reading and the scale it came from are shown. This is practice at a reading skill, and seeing the right answer is how it is learned.

### 7.4 Accessibility

The face's accessible text names the range only, never the value. A student using a screen reader cannot do this task, and the mode says so plainly instead of pretending.

## 8. Scoring and recording

### 8.1 Test the parts

A pure engine, `src/lib/bench.ts`, owns a graded run.

- Every display the meter shows for a sample is logged against that sample.
- **Reading point:** the typed number and unit match the display on the best range of a function that can show the part's condition (the lowest range that is not over range), and the student actually saw that display. Matching a coarser range does not count: on a coarse range the marked value and the reading often look the same.
- **Verdict point:** Good or Faulty is right.
- **Fault point:** the named fault is right; a good part earns it by being judged good.
- Score: points out of 3 per sample, recorded as a fraction of the run's total (24 for 8 samples, 15 for 5).
- **Meter-handling mistakes**, recorded separately and not deducted: wrong jack; measured before discharging; judged a sample without any reading in a function that can reveal that kind's faults (resistor: Ω; fuse: Ω or buzzer, because the buzzer shows a voltage, not a resistance, so it cannot reveal a drifted resistor; capacitor: capacitance or Ω; diode and LED: diode).

### 8.2 Records

Runs keep `simId: 'multimeter'` so the class export's counts carry on. New records are told apart from the old five-part bench records already on students' devices:

- **Test run:** `evidence: { version: 2, mode: 'test', size, seed, samples: [{ id, kind, value, fault, verdictOk, faultOk, readingOk }], mistakes: [{ sample, kind }], wrong: [sample ids that lost any point] }`.
- **Analog run:** `evidence: { version: 2, mode: 'analog', seed, items: [{ fn, range, answer, given, ok }], wrong: [item ids] }`.
- Success is `evidence.wrong.length === 0`, as for the Workbench and the match and hotspot activities.
- Recorded once, when the run is submitted (test) or when its last answer is given (analog). Practice and Free look record nothing.
- `docs/RESEARCH-CONTEXT.md` and `CARRY-FORWARD.md` gain a note: old multimeter records have no `evidence.version` and mean success by `score === 1`; never mix the two in one analysis.

## 9. Architecture

### 9.1 Units

| Unit | Owns |
|---|---|
| `src/lib/meter.ts` | dial positions, ranges, the display, jacks, probe polarity, the buzzer, the Cx slot, charge. Replaces `src/lib/measure.ts`, which only the old trainer uses; `measure.ts` and `tests/measure.test.ts` are removed. |
| `src/lib/samples.ts` | the seeded generator, markings (colour bands, ceramic codes), faults, fixed offsets, balancing |
| `src/lib/bench.ts` | a graded run: reading log, reading check, scoring, mistakes |
| `src/lib/analog.ts` | the analog scales, needle geometry, tolerance, run generation |
| `src/interactives/meter/` | the DT-9205A model and probe leads, one model builder per part kind, the tap-to-clip interaction, the screen and its modes, the flat fallback, the analog face |

The 3D reuses the Workbench's `shapes.ts` and `materials.ts` and the scene conventions (render on demand, orbit controls, lazy loading, the lost-context fallback). Shared pieces move to a common place only if two scenes truly need them; no speculative refactor.

`src/interactives/registry.ts` maps `multimeter` to the new component. `MultimeterTrainer.tsx` is removed.

### 9.2 Interaction (approach A)

- Tap a probe (red or black), then tap a lead to clip it there; tap a clipped probe to unclip.
- Tap a probe plug, then a jack, to plug it in.
- Tap the dial's sides to step it, tap a position on its ring to jump there, or drag it.
- Tap a capacitor, then the Cx slot, to insert it.
- Dragging on empty space orbits; pinch or scroll zooms.
- Lead and jack hit areas are enlarged beyond their drawn size so a thumb can hit them on a phone.
- A control list beside the scene (as the Workbench's parts list) does everything the scene does, by button: dial position, jack for each plug, clip target for each probe, Cx slot, Discharge. Keyboard and screen-reader users work through it.

### 9.3 Look

The Workbench's materials and lighting. The meter body in the DT-9205A's typical yellow holster and dark face, the display as a canvas texture drawn in code, the dial legends drawn in code. The bench mat under the part. Red appears only in the safety callout; the red probe lead is the one other red object, because it is the real colour and meaning of that lead. The lead's red must be visibly different in hue or finish from the `--danger` treatment and is not used anywhere else.

### 9.4 Performance and offline

three.js is already bundled. Budget: 30,000 triangles for the meter and leads, 5,000 per part. No fetched assets, no audio files, no image files. Lazy-loaded with the Workbench's pattern.

### 9.5 The flat fallback

A device with no WebGL, a lost context, or a failed chunk load gets a flat view of the same meter: a drawn meter front with the dial, the four jacks and the display, and each part as a drawn figure with its markings and tappable leads. The same engines, the same generator, the same scoring and the same records. The student can also switch to it by hand; switching views abandons a run in progress and starts a fresh one (the rule the Workbench learned).

## 10. Guard tests

All mutation-checked before they are trusted.

- Every generated resistor's colour bands decode back to its value and tolerance.
- Every ceramic code decodes back to its value.
- Over thousands of seeds: the balance rules in 6.4 hold for runs of 8 and of 5.
- **Blind strategies score badly** over thousands of seeds: always Good, always Faulty with the most common fault, a fixed typed reading, and copying the marked value as the reading.
- Good and faulty samples of the same kind and value build identical models, except the blown glass fuse.
- No sample's id, order position or visible label depends on its fault.
- Good parts read inside half their tolerance band; faulty parts read clearly outside it (the margins in 6.2).
- Every reading the meter can show for a sample is reproducible (same inputs, same display).
- The analog face's text contains the range and never the answer.
- The analog tolerance is half a division at every needle position the generator can produce.
- No em or en dashes in any user-visible string.

The existing `tests/activities.test.ts` and `tests/registry.test.tsx` keep holding the `multimeter` simId and the Labs card; the card's blurb names the subject, never answers.

## 11. Safety and accuracy

- Stage 1 is unpowered, out-of-circuit testing only. No mains, no live voltage, no current measurement.
- The discharge rule is taught and enforced as a recorded mistake, matching the Workbench's discharge steps.
- The typical-readings table (6.3) goes to the teacher for review before class use.

## 12. Build order

1. `meter.ts` and its tests.
2. `samples.ts` and its guards.
3. `bench.ts` and its guards, including the blind strategies.
4. `analog.ts` and its tests.
5. The 3D DT-9205A, the probe leads and the tap-to-clip interaction, with one resistor on the mat.
6. **Checkpoint:** screenshots to the teacher before the other parts are modelled.
7. The other part models (capacitors, diodes, LED, fuses) and the four modes, the lesson presets, the flat fallback, the registry swap and the removal of the old trainer.
8. The analog face and its mode.
9. Docs: CLAUDE.md (engines, guard suites, any new exploit-family finding), DESIGN.md, RESEARCH-CONTEXT.md, STATUS.md, CARRY-FORWARD.md.

## 13. Testing

Engines are unit-tested and guarded (section 10). The screen is checked in a browser at 390 and 1440 wide, light and dark: one full graded run of 8, one analog run, Practice with hints on and off, both lesson presets, and the flat fallback. Records are checked in the store after each graded run.

## 14. Risks

- **Small targets on phones.** Leads and jacks are tiny; enlarged hit areas and the control list are the mitigation, checked at 390 wide.
- **Old and new records mixed in analysis.** Mitigated by `evidence.version` and the doc notes in 8.2.
- **The typical readings differ from the class's real parts.** Mitigated by the teacher's review of 6.3.
- **A new surface tell.** Ten have been found in this app. The guards in section 10 hold the known ones; the build reviews hunt for an eleventh.

## 15. Not in this version

- Stages 2 and 3 (section 3).
- Live or in-circuit measurement, AC V and current on real parts.
- A 3D analog meter; analog use with probes (only reading practice).
- Teacher-set sample lists.
