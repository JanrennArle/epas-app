# Resistor colour code lab: design

Date: 2026-12-01. Status: draft for the teacher's approval.

## Intent

Students should be able to look at a resistor and give its value without effort: quickly, from either
end, on four-band and five-band parts. Module 1 LO2 teaches the code in one reading and one formative
item, which is enough to learn it once but not enough to make it automatic. This lab is the drill.

It is **practice only.** Nothing it does reaches the teacher's report or the research data.

## Goals

- **Decode:** the student sets the colours of each band and sees the value, tolerance and range.
- **Encode:** the student types a value and sees the bands that mark it.
- **Quiz:** generated questions, endless, with feedback after each answer, plus a timed speed round.
- A **4-band / 5-band** switch on all three.
- A **cheat sheet** (the colour table) that can be shown or hidden on all three.
- The teacher's accepted suggestions:
  1. The quiz sometimes draws the resistor with the tolerance band on the left, so the student must find
     the end to read from (the wider gap before the tolerance band, as LO2 teaches).
  2. Every value is shown with its tolerance range (for example 150 kilohms, 5 percent: 142.5 to 157.5
     kilohms), tying the code to the drift reading LO3 teaches.
  3. Encode flags a value the chosen band count cannot mark (4.75 kilohms on four bands) and says whether
     a value is a standard one, with the nearest standard values when it is not.
  4. A timed speed round for fluency.
  5. Wrong options built from the mistakes students actually make, with the key's position spread
     evenly, so the quiz cannot be passed by pattern.

## Non-goals

- No recording: no `recordSim`, no store field, no export column, no codebook row. `sims_run` and
  `sims_distinct` are unaffected.
- Not embedded in any Module 1 outcome. `tests/content-freeze.test.ts` pins the 18 embedded labs, and
  this lab does not touch it. It lives on the Labs page only.
- No three-band (20 percent) or six-band (temperature coefficient) parts. The Budget of Work and LO2
  cover four and five.
- No standalone HTML build of this lab (unlike `build:pcb` and `build:workbench`). Easy to add later.
- No colour mnemonic. The best-known one is offensive and the others are not standard.
- No persistence of quiz streaks or best times between visits (persisting needs a store field; see
  "Practice only" below).

## Anti-goals (failure even if it works)

- The lab hands a student the post-test answer. The two bank items `b-m1-c2-a` and `b-m1-c2-b` are
  resistor readings; the quiz must never generate either case. See "The bank cases".
- The quiz can be passed by position, length or pattern rather than by reading the bands.
- Red (`--danger`) is used for a wrong answer, or a red band is drawn with the `--danger` token.
- Copy that disagrees with LO2 (different tolerance for gold, a different reading direction).

## Constraints from the project

- Logic in a pure, total, unit-tested engine under `src/lib/`; screens compose `src/ui/kit/`.
- One registry entry (`src/interactives/registry.ts`, `simId: 'resistor'`) plus one `STANDALONE` card in
  `src/content/labs.ts`. The card copy names the subject, never an answer:
  title "Resistor colour code", blurb "Read resistor colour bands, turn a value into bands, and test
  yourself." It appears under "Labs" with the module line "Extra practice".
- `InteractiveProps.moduleId` will be `'labs'`; the lab ignores `config` and never calls `onEvent`.
- Warm Paper theme (`docs/DESIGN.md`). Right is `--pass` plus "Right."; wrong is `--caution` plus
  "Not quite.". The band colours are object colours, like the PCB lab's: reuse `BAND_HEX` from
  `src/interactives/meter/parts.ts` (its red is a part colour, not the safety token) inside a scope
  class `.rcc`, and keep `tests/tokens.test.ts` green.
- No em or en dashes in anything a student reads.
- Units: show the symbol large and the word small, matching LO2's wording: "150 kΩ" with "150 kilohms".
- Works at 390 px and 1280 px, by touch and by keyboard, offline, in all three builds. It is plain SVG
  and React: no three.js, no new dependency.

## Approaches considered

1. **A standalone lab with three tabs (chosen).** New engine `src/lib/resistor.ts`, new component
   folder `src/interactives/resistor/`, one registry entry, one gallery card. Fits how every other lab
   in the app is built, and touches nothing that is research-pinned.
2. **A mode inside the multimeter lab.** Rejected: that lab is heavy (3D, graded bench runs), so a
   student would open a meter to practise reading colours, and it would entangle the new code with the
   meter's pinned scoring files.
3. **Built from the match or hotspot activity shells.** Rejected: those run fixed, authored items. They
   cannot generate resistors, encode a value, or time a round.

The teacher chose approach 1.

## The colour table (IEC 60062, the part this lab uses)

| Colour | Digit | Multiplier | Tolerance |
|---|---|---|---|
| Black | 0 | ×1 | |
| Brown | 1 | ×10 | ±1% |
| Red | 2 | ×100 | ±2% |
| Orange | 3 | ×1 k | |
| Yellow | 4 | ×10 k | |
| Green | 5 | ×100 k | ±0.5% |
| Blue | 6 | ×1 M | ±0.25% |
| Violet | 7 | ×10 M | ±0.1% |
| Grey | 8 | ×100 M | ±0.05% |
| White | 9 | ×1 G | |
| Gold | | ×0.1 | ±5% |
| Silver | | ×0.01 | ±10% |

The cheat sheet draws exactly this table, each row with its swatch. It agrees with LO2: gold ±5,
silver ±10, five-band usually brown ±1.

**Which colours each band may take.** First digit: brown to white (a leading black is not used on real
parts). Other digits: black to white. Multiplier: black to white, gold, silver. Tolerance on four bands:
gold, silver, brown, red. Tolerance on five bands: brown, red, green, blue, violet, grey, gold, silver.
The decode palette offers only the colours valid for the band being set, so an impossible resistor
cannot be built.

## The engine: `src/lib/resistor.ts`

Values are held exactly as an integer mantissa and a power of ten (`{ digits: number; exp: number }`),
never as a float, so 4.7 ohms and 0.1 ohms compare and print exactly. Proposed surface (names are the
builder's to refine):

- `COLOURS`, the table above, and `allowedColours(bandIndex, count)`.
- `decode(bands)`: value, tolerance, and `range` (min and max).
- `encode(value, count, tolerance)`: the bands, or a reason it cannot: `needs-five-bands` (three
  significant digits on four bands), `too-many-digits` (more than three), `out-of-range` (below
  0.10 Ω or above 99 GΩ on four bands; below 1.00 Ω or above 999 GΩ on five, since the first digit is
  never black).
- `parseValue(text)`: accepts `4700`, `4,700`, `4.7k`, `4k7`, `4.7 k`, `4.7kΩ`, `4.7 kilohms`,
  `2.2M`, `2M2`, `0.47`, `R47`; rejects anything else, a zero, and a negative.
- `formatValue(v)`: "4.7 kΩ" and the word form "4.7 kilohms".
- `explain(bands)`: the reading as short lines in LO2's voice ("Green is 5, brown is 1.", "Orange adds
  three zeros: 51,000 ohms.", "Silver is plus or minus 10 percent."). The gold multiplier uses LO2's own
  sentence ("Gold divides the two digits by ten"); LO2 never teaches a silver multiplier, so its sentence
  is new and written the same way ("Silver divides the two digits by a hundred"). Examples in this doc
  and in the code avoid every excluded case (below).
- `standardInfo(value, tolerance)`: whether the value is in the series that goes with its tolerance,
  and the nearest standard values below and above when it is not. 10 percent: E12. 5 percent: E24.
  2 percent: E48. 1 percent: E96. 0.5 percent and tighter: E192. The series is chosen by tolerance
  alone, whatever the band count, so a five-band 6.80 kilohm, 5 percent part is judged against E24 (and
  is standard). *(Builder's call, confirmed in review: an earlier draft put 2 percent in E24.)*
- Quiz generation, below, from a seed, using the project's existing seeded generator pattern.

## Decode tab

A large resistor drawing (beige body for four bands, light blue for five, as metal film parts are),
tolerance band set apart on the right with a wider gap. The student taps a band (or tabs to it and uses
the arrow keys) and picks its colour from a palette of the allowed colours, each a swatch with its name.
It starts on orange, white, red, gold (3.9 kilohms, 5 percent), a value no lesson, quiz, scenario or
test item uses.
Under the drawing:

- the value, big: "3.9 kΩ", with "3.9 kilohms" under it;
- tolerance and range: "±5%, so a good one reads 3.705 kΩ to 4.095 kΩ";
- the reading worked out with `explain`;
- the standard value line: "A standard value" or "Not a standard value. Nearest: 6.2 kΩ and 6.8 kΩ."

*As built: at 1 percent and tighter a value in E24 also counts as standard, because 1 percent parts are sold in E24 values; the series is otherwise chosen by tolerance as above.*

Switching band count keeps the value where it can (3.9 kΩ becomes orange, white, black, brown, brown, with
the tolerance set to the five-band default of ±1%) and otherwise resets to the starting resistor.

## Encode tab

A value field (parsed by `parseValue`) and a tolerance picker listing the tolerances for the band count.
On a valid value it draws the resistor and lists each band with its colour and meaning, plus the range
and the standard value line. When the band count cannot mark it, it says why in plain words and, for
`needs-five-bands`, offers a button that switches to five bands. Invalid input gets an example of what
it accepts, never an error in red.

## Quiz tab

**Settings** (above the questions): Bands: 4, 5 or Both. Cheat sheet: shown or hidden (hidden by
default here; shown by default on Decode and Encode). Mode: Practice or Speed round.

**Practice** is endless, one question at a time. Question kinds, mixed:

1. *Read it, choose.* A resistor drawing; four value options.
2. *Read it, type.* A resistor drawing; a value field, marked with `parseValue` so any correct way of
   writing it is right.
3. *Mark it.* A value and tolerance; four resistor drawings to choose from.
4. *Its range.* A resistor drawing; four ranges to choose from.

After each answer: "Right." or "Not quite.", the correct reading worked out with `explain`, and a Next
button. A running count ("7 of 9 right this time") and the current streak sit at the top. Nothing is kept
after the student leaves the lab.

**Speed round** is 60 seconds of kind 1 only, auto-advancing on each answer with a brief right/wrong
mark. At the end: how many were right, how many were tried, average seconds per resistor, and the best
this visit. A student who prefers it untimed can stay in Practice.

**What the quiz asks about.** The quiz keys only on what LO2 teaches, so it never marks a student wrong
on something no lesson covered: digit colours black to white; multipliers black to blue and gold; on
four bands, gold or silver tolerance; on five bands, brown tolerance only (LO2 names no other).
Silver multipliers and the 0.5, 0.25, 0.1 and 0.05 percent tolerances appear in Decode, Encode and the
cheat sheet, where the student is exploring, but never as a quiz key or option. *(Builder's call.)*

*As built (ruling R12): quiz keys stay under 10 megohms. On four bands the multiplier runs gold to green (keys up to 9.1 MΩ), on five bands gold to yellow (keys up to 9.76 MΩ); the lower end is gold as before (1 Ω on four bands, 10 Ω on five). Every wrong option is held to the same range, because an option a key can never be is one a student can strike out unread: with keys capped and options not, guessing among the options inside the key range scored 0.30 to 0.32. Guard 13 in `tests/resistor-quiz.test.ts` holds both.*

**Orientation.** In the quiz, about half the resistors are drawn with the tolerance band on the left,
drawn from its own stream of the seed, independent of the value and of the question kind. The gap is
always on the tolerance side, as on a real part. Decode and Encode always draw it on the right.

**Wrong options from real mistakes**, in this order of preference, deduplicated, never equal to the key
in value:

- multiplier off by one (ten times too big or too small);
- read from the wrong end, where the reversed bands decode to something;
- a five-band part read as four bands (third digit taken as the multiplier);
- gold or silver in the multiplier taken as one or two zeros instead of dividing;
- a neighbouring colour mistaken (red for orange, brown for red, blue for violet, grey for white);
- fallback: a hundred times too big or too small.

For kind 3 the wrong drawings are the bands of those wrong values; for kind 4 the wrong ranges use the
wrong tolerance (gold read as 10 percent, silver as 5) or the wrong value's range. The key's position is
drawn uniformly from the seed.

*As built: the first three mistakes in the order above made the key the centre of its own options (a blind "pick the option bracketed by x10 and /10" scored 0.88 to 0.98, "most in common" 0.92 to 1.00). The wrong options are now a square of two crossed mistakes: the key, the key with its multiplier one out, a second mistake, and that mistake with the same slip. The second mistake prefers standard values and, as a last resort (in practice the commonest path), uses the key's neighbouring series value. Two further tells were closed: wrong options that were not standard values while the key always was (guard 12), and five-band range questions where the key was always one of the two narrow 1 percent ranges (guard 11's width choosers; five-band ranges are now all at 1 percent). The whole-branch review found a fourth: a five-band key is always three significant digits (E96), while the second mistake was sometimes a two-digit E24 value, so "pick the option with the most significant digits" scored about 0.33 and "pick an option not standard at 5 percent" about 0.34. The second mistake now prefers the key's own number of significant digits, and both choosers sit at 0.24 to 0.25 (guard 11).*

## The bank cases

A reading must not reuse a bank item's case (CLAUDE.md, course layout rule 2), and a worked example must
not reuse a formative item's. The lab holds itself to both.

**A case is a value.** Any resistor whose value equals an excluded value is excluded, whatever its band
count and tolerance: 270 Ω on five bands, or with silver, is the same reading practised. The excluded
values are every resistor value Module 1 uses in a colour code or tolerance setting:

- the pre-test and post-test: 270 Ω (red, violet, brown, gold) and 10 kΩ (brown, black, orange, gold);
- LO2's formative item and worked examples: 4.7 kΩ, 150 kΩ, 5.6 Ω, 2.2 kΩ;
- LO3's worked examples and formative item: 1 kΩ (range 950 to 1050 ohms), 220 Ω, 4.7 kΩ.

**Exclusion covers everything drawn or listed,** not only keys: no key, wrong option, wrong drawing, wrong
range, starting resistor or code example may carry one of these values. A wrong option that would land on
one is dropped and the next mistake in the preference order is used. *(Builder's call, raised in review:
the first wrong option for 2.7 kΩ, multiplier off by one, is exactly the 270 Ω bank resistor.)*

**Where the list lives.** `EXCLUDED_VALUES` in `src/lib/resistor.ts`. The guard test derives what it must
contain rather than trusting it: every bank and formative stem across all nine modules that says
"banded" or "marked" followed by a resistor value, decoded or parsed; plus a pinned literal list of
LO2's and LO3's worked-example values with a comment saying where each comes from. It fails if any
derived value is missing from `EXCLUDED_VALUES`. (The end of line resistors in Modules 6 and 7, 3.3 kΩ
and 5.6 kΩ, are measured values in fault finding, not colour code cases, and are not excluded.)

Decode and Encode cannot stop a student from building one of these by hand, and should not: they are
tools, as a phone calculator is.

## Practice only

The lab writes nothing to `localStorage` (it does not import `store.ts`) and calls neither `recordSim`
nor `onEvent`. Quiz state and the speed round's best time live in React state for the visit.

## Decided by the teacher: open from the start

The lab has no pre-test lock. Like every other card on the Labs page, it opens whenever the student
wants, including before the Module 1 pre-test. The teacher chose this knowing the cost: a student who
drills here before the pre-test may score higher on competency `m1-c2` (the colour code pair), which
shrinks that student's measured gain, and because the lab records nothing, the export cannot show who
did. The lab therefore never reads `store.ts` either.

**A deliberate exception to the binding spec.** Section 6.4 of
`2026-09-06-epas-learning-app-design.md` says every interactive reports identically. This lab reports
nothing, by the teacher's decision that it is practice only. It is outside every lesson, so no outcome's
data changes shape. Record the exception in `docs/superpowers/plans/CARRY-FORWARD.md` when it ships, so a
later reader does not "fix" it by adding `recordSim`.

## Tests

- `tests/resistor.test.ts`, the engine: every colour row; `decode` and `encode` round trip for every
  valid four-band and five-band combination with E-series values; the gold and silver multipliers
  (5.6 Ω, 0.47 Ω); `needs-five-bands`, `too-many-digits`, `out-of-range`; `parseValue` accepting and
  rejecting the forms above; `formatValue` exactness; `standardInfo`; no dash in any string the engine
  returns.
- `tests/resistor-quiz.test.ts`, guards, each mutation-checked:
  - over 2,000 seeds the key's position is spread within 20 to 30 percent per slot;
  - the key is the longest option no more often than chance allows (and the shortest likewise);
  - no wrong option ever equals the key in value;
  - the flipped orientation is about half, and independent of the question kind and of the key's
    position;
  - no generated resistor is a bank or formative case (the derived list above);
  - a blind chooser (always the first option, always the shortest) averages under 0.4.
- `tests/registry.test.tsx` already requires the card for every simId, but its two "names no answer"
  guards cover activity and scenario cards only. Add one for this card: its title and blurb name no band
  colour and no value.
- `labName` in `src/lib/course.ts` gets a `resistor` entry ("Resistor colour code"), so the lab frame's
  head does not read "Lab".
- A route test through the real route table that `/labs/resistor` mounts and the consent gate covers it.
- A browser check at 390 px and 1280 px of all three tabs, the cheat sheet toggle, a flipped quiz
  resistor, and the speed round's end screen.

## Left to the builder

- Exact component split inside `src/interactives/resistor/`, and the CSS block's layout under `.rcc`.
- The engine's exact names and the seeded generator's wiring.
- How the band picker looks at 390 px (a sheet under the drawing or an inline row of swatches), held to
  DESIGN.md section 14.
- The precise wording of feedback and `explain` lines, in LO2's voice and with no dash.
