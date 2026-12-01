# Resistor Colour Code Lab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A practice-only Labs page lab, `simId: 'resistor'`, with Decode, Encode and Quiz tabs, a 4/5-band switch and a cheat sheet toggle, that records nothing.

**Architecture:** All logic in one pure engine, `src/lib/resistor.ts` (exact integer-mantissa values, the IEC colour table, decode/encode, parsing and formatting, E-series, and seeded quiz generation). The screens live in `src/interactives/resistor/`, compose `src/ui/kit/`, draw the resistor as plain SVG, and are registered once in `src/interactives/registry.ts` with one `STANDALONE` card in `src/content/labs.ts`.

**Tech Stack:** React 19 + TypeScript (strict, `noUncheckedIndexedAccess`), Vitest + Testing Library, plain SVG, CSS in `src/index.css`.

**Spec:** `docs/superpowers/specs/2026-12-01-resistor-colour-code-lab-design.md`. Read it before Task 1; this plan argues from it and does not repeat its reasoning.

## Global Constraints

- **Practice only.** No file under `src/interactives/resistor/` and not `src/lib/resistor.ts` may import `src/lib/store.ts`, call `recordSim`, or call `onEvent`. No export column, no codebook row.
- No em dash (U+2014) or en dash (U+2013) in any string a student reads, in the engine or the components.
- `--danger` is never used. Right is `--pass` with the word "Right."; wrong is `--caution` with "Not quite.".
- Band colours come from `BAND_HEX` in `src/interactives/meter/parts.ts`; the colour type is `BandColour` from `src/lib/samples.ts`. Do not edit either file.
- No three.js, no new dependency. Works offline in all three builds.
- Values are never floats inside the engine: `{ digits, exp }` integers only.
- Units: symbol large ("3.9 kΩ"), words small ("3.9 kilohms"), as LO2 writes them.
- No value in `EXCLUDED_VALUES` may appear anywhere the quiz draws or lists, or as any starting resistor.
- The quiz keys only on what LO2 teaches: digits black to white; multipliers black to blue and gold; four-band tolerance gold or silver; five-band tolerance brown only.
- Card copy, exactly: title `Resistor colour code`, blurb `Read resistor colour bands, turn a value into bands, and test yourself.` Lab frame name `Resistor colour code lab`.
- Work on branch `feat/resistor-lab` in a worktree (Task 1 step 0). The main checkout has uncommitted PCB work, including in `src/index.css`; never touch it.

## Review Focus

1. **Typed values in every form a student writes them**, including `4K7`, ` 4.7 k `, `4,700` and `4,7k`: a comma followed by exactly three digits is a thousands separator, any other comma is a decimal point. Pinned in Task 1's `parseValue` test.
2. **Switching tab or band count mid-task:** each tab keeps its own state while the lab is open, and a band-count switch regenerates the quiz question rather than leaving a 4-band question under a 5-band setting. Pinned in Task 4 (tab state) and Task 6 (count switch).
3. **The speed round ending while a question is on screen, or the student leaving the tab:** the summary appears at 60 s, a click after that counts for nothing, and the interval is cleared on unmount. Pinned in Task 6 with fake timers.
4. **Empty, zero, negative, absurd or unparseable input in Encode:** never throws, always shows what it accepts. Pinned in Task 5.
5. **Band selection by keyboard and screen reader:** each band is a button whose name says its position and colour, arrow keys move between swatches, the chosen swatch has `aria-pressed="true"`. Pinned in Task 4.

---

### Task 1: Engine core: values, colour table, decode, encode, parse, format, explain

**Files:**
- Create: `src/lib/resistor.ts`
- Test: `tests/resistor.test.ts`

**Interfaces:**
- Consumes: `BandColour` (type) from `src/lib/samples.ts`.
- Produces (exact):
  ```ts
  export type BandCount = 4 | 5
  /** value = digits × 10^exp. Normalised: digits > 0 and has no trailing zero. */
  export interface Ohms { digits: number; exp: number }
  export interface ColourRow { colour: BandColour; digit?: number; multiplierExp: number; tolerance?: number }
  export interface Decoded { value: Ohms; tolerance: number; min: Ohms; max: Ohms }
  export type EncodeResult =
    | { ok: true; bands: BandColour[] }
    | { ok: false; reason: 'needs-five-bands' | 'too-many-digits' | 'out-of-range' | 'bad-tolerance' }
  export const COLOURS: readonly ColourRow[]            // the spec's table, in its order
  export const DEFAULT_TOLERANCE: Record<BandCount, number>  // { 4: 5, 5: 1 }
  export const DECODE_START: readonly BandColour[]      // ['orange', 'white', 'red', 'gold']
  export function ohms(digits: number, exp: number): Ohms     // normalises
  export function sameValue(a: Ohms, b: Ohms): boolean
  export function toNumber(v: Ohms): number             // for display maths and sorting only
  export function tolerancesFor(count: BandCount): number[]  // 4: [5, 10, 1, 2]; 5: [1, 2, 0.5, 0.25, 0.1, 0.05, 5, 10]
  export function allowedColours(band: number, count: BandCount): BandColour[]
  export function decode(bands: readonly BandColour[]): Decoded | null
  export function encode(value: Ohms, count: BandCount, tolerance: number): EncodeResult
  export function convertBands(bands: readonly BandColour[], to: BandCount): BandColour[] | null
  export function parseValue(text: string): Ohms | null
  export function formatValue(v: Ohms): { symbol: string; words: string }
  export function formatRange(d: Decoded): string       // "3.705 kΩ to 4.095 kΩ"
  export function explain(bands: readonly BandColour[]): string[]
  ```
  Tolerances are percent numbers (5 means ±5%). `min`/`max` are computed exactly: scale the tolerance to hundredths of a percent and work in integers.

- [ ] **Step 0: Set up the worktree.** `git worktree add ../epas-app-resistor -b feat/resistor-lab master`, then in it `npm ci`. Run `npx vitest run` and confirm the suite is green before any change (record the count).

- [ ] **Step 1: Write the failing tests** in `tests/resistor.test.ts`:
  - `COLOURS` has 12 rows; gold `multiplierExp` −1 tolerance 5; silver −2 tolerance 10; brown tolerance 1; red 2; green 0.5; blue 0.25; violet 0.1; grey 0.05; black, orange, yellow, white no tolerance.
  - `allowedColours(0, 4)` excludes black, gold, silver; `allowedColours(1, 4)` is the ten digit colours; `allowedColours(2, 4)` is ten digits plus gold and silver; `allowedColours(3, 4)` is exactly gold, silver, brown, red; `allowedColours(4, 5)` is the eight tolerance colours.
  - `decode(['orange','white','red','gold'])` → value `ohms(39, 2)`, tolerance 5, `formatRange` `"3.705 kΩ to 4.095 kΩ"`.
  - `decode(['green','blue','gold','gold'])` → `formatValue` symbol `"5.6 Ω"`; `decode(['yellow','violet','silver','silver'])` → `"0.47 Ω"`.
  - `decode(['orange','white','black','brown','brown'])` → `"3.9 kΩ"`, tolerance 1.
  - `decode` returns null for 3 or 6 bands, a black or gold first band, and orange as a tolerance. Property, over every 4-band combination of the 12 colours: `decode` is non-null exactly when every band is in `allowedColours` for its position.
  - Round trip: for every E24 mantissa, every exp the four-band table reaches, and tolerances 5 and 10, `decode(encode(...).bands)` returns the same value and tolerance; the same for five bands with E96 mantissas and tolerance 1.
  - `encode(ohms(475, 1), 4, 5)` → `needs-five-bands`; `encode(ohms(4753, 0), 5, 1)` → `too-many-digits`; `encode(ohms(1, -2), 4, 5)` → `out-of-range`; `encode(ohms(1, 11), 4, 5)` → `out-of-range`; `encode(ohms(47, 2), 4, 1)` is ok (brown is a four-band tolerance) and `encode(ohms(47, 2), 4, 0.5)` → `bad-tolerance`.
  - `convertBands(['orange','white','red','gold'], 5)` → `['orange','white','black','brown','brown']`; converting a value with three significant digits to 4 → null.
  - `parseValue` accepts and equals `ohms(47, 2)` for: `4700`, `4,700`, `4.7k`, `4k7`, `4K7`, ` 4.7 k `, `4.7kΩ`, `4.7 kΩ`, `4.7 kilohms`, `4.7 kilohm`, `4,7k`, `0.0047M`; `ohms(22, 5)` for `2.2M`, `2M2`, `2.2 megohms`; `ohms(47, -2)` for `0.47`, `R47`, `0R47`; `ohms(47, -1)` for `4R7`. Rejects: ``, `abc`, `0`, `-470`, `4.7x`, `4k7k`, `1.2.3`.
  - `formatValue(ohms(1, 3))` → `{ symbol: '1 kΩ', words: '1 kilohm' }`; `ohms(15, 4)` → `'150 kΩ'`, `'150 kilohms'`; `ohms(22, 5)` → `'2.2 MΩ'`, `'2.2 megohms'`; `ohms(1, 0)` words `'1 ohm'`.
  - `explain(['orange','white','red','gold'])` mentions "Orange is 3" and "white is 9" and "plus or minus 5 percent"; a gold multiplier line contains "Gold divides the two digits by ten"; a silver multiplier line contains "Silver divides the two digits by a hundred"; a five-band explanation says "three digits".
  - No string returned by `formatValue`, `formatRange` or `explain`, over every decodable four-band resistor with E12 digits, contains U+2013 or U+2014.

- [ ] **Step 2: Run** `npx vitest run tests/resistor.test.ts`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/lib/resistor.ts`** to the interface above. `parseValue`: strip spaces and a trailing `Ω`/`ohm(s)`; unit words `k|kilohms?`, `M|meg|megohms?`, `G|gigohms?`, letter `R` for ohms; the letter may sit in the decimal position (`4k7`, `2M2`, `R47`). Comma rule from Review Focus 1. Reject anything left over. `explain` lines follow LO2's voice, one sentence each, no dash.

- [ ] **Step 4: Run** `npx vitest run tests/resistor.test.ts`. Expected: PASS. Then `npx tsc -b`. Expected: no errors.

- [ ] **Step 5: Commit** `git add src/lib/resistor.ts tests/resistor.test.ts && git commit -m "Resistor lab: the colour code engine"`.

---

### Task 2: Engine: standard values

**Files:**
- Modify: `src/lib/resistor.ts`
- Test: `tests/resistor.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Series = 'E12' | 'E24' | 'E48' | 'E96' | 'E192'
  export function seriesFor(tolerance: number): Series   // 10→E12, 5→E24, 2→E48, 1→E96, ≤0.5→E192
  export function seriesValues(s: Series): readonly number[]  // mantissas, E12/E24 two digits, others three
  export function standardInfo(value: Ohms, tolerance: number):
    { series: Series; standard: boolean; below?: Ohms; above?: Ohms }
  ```

- [ ] **Step 1: Write the failing tests:**
  - `seriesValues('E12')` is `[10,12,15,18,22,27,33,39,47,56,68,82]`; `E24` is the 24 standard values (literal list, including 27, 30, 33, 36, 43, 47, 51, 91).
  - `E48` has 48 entries, contains 681 and 953; `E96` has 96, starts `100, 102, 105`, ends `976`; `E192` has 192, contains 920 and not 919.
  - `standardInfo(ohms(39,2), 5)` → `{ series: 'E24', standard: true }`; `standardInfo(ohms(65,2), 5)` → not standard, `below` 6.2 kΩ, `above` 6.8 kΩ; `standardInfo(ohms(39,2), 1)` → E96, not standard (390 is not in E96), with neighbours 383 and 392 in the right decade; `standardInfo(ohms(68,2), 2)` → E48, `standard: false`.
  - Decade wrap: `standardInfo(ohms(95,0), 10)` → `below` 82 Ω, `above` 100 Ω.

- [ ] **Step 2: Run** `npx vitest run tests/resistor.test.ts -t "standard"`. Expected: FAIL.

- [ ] **Step 3: Implement.** E12 and E24 as literal arrays. E48, E96, E192 as `Math.round(100 * 10 ** (i / n))` for `i` in `0..n-1`, with the one E192 correction 919 → 920. Compare at three significant digits.

- [ ] **Step 4: Run** the file. Expected: PASS.

- [ ] **Step 5: Commit** `"Resistor lab: standard values"`.

---

### Task 3: Engine: quiz generation, the exclusion list and the guards

**Files:**
- Modify: `src/lib/resistor.ts`
- Create: `tests/resistor-quiz.test.ts`

**Interfaces:**
- Consumes: `mulberry32` from `src/lib/samples.ts`; Task 1's `decode`, `encode`, `ohms`, `sameValue`, `formatValue`, `formatRange`.
- Produces:
  ```ts
  export const EXCLUDED_VALUES: readonly Ohms[]   // 270 Ω, 10 kΩ, 4.7 kΩ, 150 kΩ, 5.6 Ω, 2.2 kΩ, 1 kΩ, 220 Ω
  export function isExcluded(v: Ohms): boolean
  export type QuestionKind = 'read-choose' | 'read-type' | 'mark' | 'range'
  export interface QuizResistor { bands: BandColour[]; flipped: boolean }  // flipped: tolerance band drawn on the left
  export type QuizOption =
    | { kind: 'value'; value: Ohms }
    | { kind: 'bands'; bands: BandColour[] }
    | { kind: 'range'; min: Ohms; max: Ohms; tolerance: number }
  export interface Question {
    kind: QuestionKind
    key: Decoded
    keyBands: BandColour[]
    resistor?: QuizResistor      // every kind but 'mark'
    options?: QuizOption[]       // four, every kind but 'read-type'
    answer?: number              // index into options
  }
  export type QuizCount = 4 | 5 | 'both'
  export function makeQuestion(seed: number, count: QuizCount, kinds: readonly QuestionKind[]): Question
  export function mistakeValues(bands: readonly BandColour[]): Ohms[]   // preference order, see spec
  export function checkChoice(q: Question, index: number): boolean
  export function checkTyped(q: Question, text: string): boolean        // parseValue, value only
  export function optionText(o: QuizOption): string                     // what the screen prints and what the length guard measures
  ```
  Seeded streams, each from `mulberry32(Math.imul(seed ^ C, D))` with its own constants: the value and band count; the question kind; `flipped`; the key's position. `flipped` and the key's position must not read the value stream.

- [ ] **Step 1: Write the failing guards** in `tests/resistor-quiz.test.ts`. Use seeds `0..1999` and all four kinds unless a test says otherwise. Each `it` carries a comment naming the defect it holds.
  1. **Key position:** for `read-choose`, `mark` and `range`, each of the four positions holds the key in 20% to 30% of questions.
  2. **Length tell:** the key is the strictly longest `optionText` in under 35% of questions, and the strictly shortest in under 35%. If this fails, change how wrong options are chosen; never widen the bound.
  3. **No wrong option equals the key:** value options differ from the key's value; band options decode to a different value; range options differ in `min` or `max`. All four options are pairwise distinct.
  4. **Orientation:** `flipped` is true in 45% to 55% overall, in 40% to 60% for each kind, and in 40% to 60% for each key position.
  5. **Taught colours only:** every `keyBands` and every band option uses only LO2's colours (multiplier black to blue or gold; four-band tolerance gold or silver; five-band tolerance brown).
  6. **Band count setting:** `count: 4` gives only 4-band keys and band options; `5` only 5; `'both'` gives each in 40% to 60%.
  7. **Blind strategies:** always option 0, always the shortest, always the longest each average under 0.4 over choice questions.
  8. **Exclusion covers everything shown:** no key, no value option, no decoded band option, no range option's value and no `DECODE_START` value is excluded.
  9. **The list is derived, not trusted:** collect every case from the content and require each in `EXCLUDED_VALUES`:
     - every run of 4 or 5 colour words joined by ", " in `JSON.stringify` of all `MODULES` and `BANK` (case-insensitive), decoded with `decode`, skipping runs that do not decode;
     - every `marked <number> <ohm|ohms|kilohm|kilohms>` in the same text, parsed with `parseValue`;
     - a pinned literal: `ohms(47, 2)`, commented "LO3's formative item: a 4.7 kilohm resistor, which says the value before 'marked'".
     Assert the scan finds at least 7 distinct values, so a broken regex cannot pass empty.
  10. `checkTyped` accepts `4k7`, `4700` and `4.7 kΩ` for a 4.7 kΩ key built by hand (not from `makeQuestion`, since 4.7 kΩ is excluded); `mistakeValues(['red','violet','red','gold'])` starts with 27 kΩ then 270 Ω (so the exclusion filter in `makeQuestion` is what removes 270 Ω).

- [ ] **Step 2: Run** `npx vitest run tests/resistor-quiz.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement.** Key values: 4-band from E24 mantissas (E12 when tolerance is silver), exps reachable with black to blue or gold; 5-band from E96 mantissas, exp −1 to 6 with brown. Redraw on an excluded value. `mistakeValues` order: exp +1, exp −1, read from the wrong end (`decode` of the reversed bands), five-band read as four, gold multiplier read as one zero, a neighbour colour on the first digit then the second (red/orange, brown/red, blue/violet, grey/white), then exp ±2. `makeQuestion` drops a mistake that is the key, a duplicate, excluded, or (for `mark`) not encodable in taught colours, and takes the first three. Range options: the key's value with the wrong tolerance (5↔10 on four bands, 1→5 and 1→10 on five), and mistake values at the key's tolerance, until there are three.

- [ ] **Step 4: Run** the file. Expected: PASS.

- [ ] **Step 5: Mutation-check each guard.** One at a time, break the engine and confirm the named guard fails, then restore: always put the key at index 0 (guard 1); make `flipped` read the value stream's first draw (guard 4); allow silver as a quiz multiplier (guard 5); remove the exclusion filter from distractors (guard 8); drop `ohms(22,1) /* 220 */` from `EXCLUDED_VALUES` (guard 9); break the colour regex so it matches nothing (guard 9's count). Record the six results in the commit message.

- [ ] **Step 6: Commit** `"Resistor lab: the quiz generator and its guards"`.

---

### Task 4: The lab shell, the drawing, the cheat sheet and the Decode tab

**Files:**
- Create: `src/interactives/resistor/ResistorLab.tsx`, `ResistorDrawing.tsx`, `BandPicker.tsx`, `CheatSheet.tsx`, `DecodeTab.tsx`
- Modify: `src/interactives/registry.ts` (add `resistor: ResistorLab`), `src/content/labs.ts` (`STANDALONE` entry after `multimeter`), `src/lib/course.ts` (`LAB_NAMES.resistor = 'Resistor colour code lab'`), `src/index.css` (a `.rcc` block after the `.pcb` blocks)
- Test: `tests/resistor-lab.test.tsx`; modify `tests/course.test.ts` (one `labName` line) and `tests/registry.test.tsx`

**Interfaces:**
- Consumes: Task 1's engine; `BAND_HEX` from `src/interactives/meter/parts.ts`; `Chip`, `Button`, `Callout` from `src/ui/kit`.
- Produces:
  ```ts
  export function ResistorLab(props: InteractiveProps): JSX.Element   // ignores moduleId and config
  export function ResistorDrawing(p: {
    bands: readonly BandColour[]; flipped?: boolean; selected?: number
    onSelect?: (band: number) => void; label: string }): JSX.Element
  export function BandPicker(p: { colours: readonly BandColour[]; value: BandColour; onPick: (c: BandColour) => void; label: string }): JSX.Element
  export function CheatSheet(): JSX.Element
  export function DecodeTab(p: { count: BandCount; sheet: boolean }): JSX.Element
  ```
  `ResistorLab` owns: the tab (Decode, Encode, Quiz as a `Chip` group labelled "Lab mode"), the band count (`Chip` group "Bands": 4 bands, 5 bands; the Quiz tab adds "Both" in its own settings, Task 6), and the cheat sheet flag per tab (`Chip` "Cheat sheet", `aria-pressed`; on for Decode and Encode, off for Quiz). All three tabs stay mounted and hidden with the `hidden` attribute, so each keeps its state (Review Focus 2).
  `ResistorDrawing`: four bands drawn 1, 2, 3 grouped and the tolerance band apart with a wider gap; five bands likewise. Body fill: four bands `#D8C3A0`, five bands `#A9C2DF`. With `flipped`, the layout mirrors so the tolerance band and its gap are on the left. With `onSelect`, each band is a `<button>` overlay (or `role="button"` `<g>` with `tabIndex`) named "Band N, <colour>". The SVG's `aria-label` is `label`.

- [ ] **Step 1: Write the failing tests** in `tests/resistor-lab.test.tsx`, rendering `<ResistorLab moduleId="labs" />`:
  - It opens on Decode with "3.9 kΩ", "3.9 kilohms", "3.705 kΩ to 4.095 kΩ" and "A standard value" on screen, and the cheat sheet visible (its 12 colour names).
  - Clicking "Band 3, red" then the "orange" swatch shows "39 kΩ"; the swatch has `aria-pressed="true"`; the band button's name becomes "Band 3, orange".
  - Arrow Right on a focused swatch moves focus to the next swatch (Review Focus 5).
  - The band palette for band 1 has no black, gold or silver swatch.
  - Switching to "5 bands" shows five band buttons and still "3.9 kΩ"; switching back keeps 3.9 kΩ. On 5 bands, setting band 3 to green (3.95 kΩ) and switching to "4 bands" resets to `DECODE_START`, since `convertBands` returns null.
  - Switching to Quiz and back to Decode keeps a band the student changed (Review Focus 2).
  - Toggling "Cheat sheet" off hides the table on Decode only.
  - `localStorage` is untouched: spy on `Storage.prototype.setItem` and assert no call after a session of clicks.
  - The source scan: no file in `src/interactives/resistor/` or `src/lib/resistor.ts` contains `store`, `recordSim`, `onEvent(`, `--danger`, U+2013 or U+2014 (read with `fs`, as `tests/store.test.ts` scans `src/`).
  - In `tests/registry.test.tsx`, a new `it('the resistor card names no colour and no value')`: the card's title and blurb, split into words, contain none of the twelve colour names, no digit, and no "ohm" or "kilohm". In `tests/course.test.ts`, `expect(labName('resistor')).toBe('Resistor colour code lab')`.

- [ ] **Step 2: Run** `npx vitest run tests/resistor-lab.test.tsx tests/registry.test.tsx tests/course.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement** the files, the registry line, the card (exact copy from Global Constraints), the `LAB_NAMES` entry and the `.rcc` CSS. CSS uses existing tokens only (no new hex in `index.css`); swatch and band fills come from `BAND_HEX` as SVG `fill`/inline style. Swatches are at least 44 px. Decode under the drawing: value (symbol large, words small), "±5%, so a good one reads <range>", the `explain` lines as a list, the standard line ("A standard value." or "Not a standard value. Nearest: X and Y.").

- [ ] **Step 4: Run** `npx vitest run`. Expected: whole suite PASS, including `registry`, `labs-route`, `labs-gallery`, `tokens`, `store`.

- [ ] **Step 5: Mutation-check** the source scan (add `import '../../lib/store'` to `DecodeTab.tsx`, watch it fail, remove) and the card guard (put "ohms" in the blurb, watch it fail, restore).

- [ ] **Step 6: Commit** `"Resistor lab: the Decode tab, the cheat sheet and the Labs card"`.

---

### Task 5: The Encode tab

**Files:**
- Create: `src/interactives/resistor/EncodeTab.tsx`
- Modify: `src/interactives/resistor/ResistorLab.tsx`
- Test: `tests/resistor-lab.test.tsx`

**Interfaces:**
- Consumes: `parseValue`, `encode`, `decode`, `formatValue`, `formatRange`, `explain`, `standardInfo`, `tolerancesFor`, `DEFAULT_TOLERANCE`.
- Produces: `export function EncodeTab(p: { count: BandCount; sheet: boolean; onCount: (c: BandCount) => void }): JSX.Element`.
  A labelled text field "Value" (`inputMode="decimal"` is wrong for `4k7`; use `inputMode="text"`), a tolerance `Chip` group from `tolerancesFor(count)` (default `DEFAULT_TOLERANCE[count]`), then the drawing, each band listed as "Band N: <colour>, <meaning>", the range and the standard line.

- [ ] **Step 1: Write the failing tests** (Encode tab):
  - Typing `4k7` with 4 bands and ±5% draws "Band 1, yellow", "Band 2, violet", "Band 3, red", "Band 4, gold" and shows "4.465 kΩ to 4.935 kΩ".
  - Typing `4.75k` with 4 bands says it needs five bands and shows a "Use 5 bands" button; pressing it switches the lab's band count to 5 and draws yellow, violet, green, brown, brown.
  - Typing `4.753k` says the value has too many digits; `0.01` and `500G` say it is out of range.
  - Review Focus 4: ``, `0`, `-5`, `abc`, and a 200-character string each show the hint "Try a value like 8.2k, 8k2 or 8200" (not 4.7 kΩ, which is excluded) and nothing throws; no element has a class or style that resolves to `--danger`.
  - Changing tolerance to ±10% redraws the last band silver.

- [ ] **Step 2: Run** `npx vitest run tests/resistor-lab.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** `EncodeTab` and wire it into `ResistorLab` (it shares the lab's band count).
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** `"Resistor lab: the Encode tab"`.

---

### Task 6: The Quiz tab: practice and the speed round

**Files:**
- Create: `src/interactives/resistor/QuizTab.tsx`
- Modify: `src/lib/resistor.ts` (speed summary), `src/interactives/resistor/ResistorLab.tsx`
- Test: `tests/resistor.test.ts`, `tests/resistor-lab.test.tsx`

**Interfaces:**
- Consumes: Task 3's quiz API.
- Produces:
  ```ts
  export const SPEED_ROUND_MS = 60_000
  export function speedSummary(results: readonly { correct: boolean; ms: number }[]):
    { right: number; tried: number; avgSeconds: number | null }   // avg to one decimal; null when tried is 0
  export function QuizTab(p: { sheet: boolean }): JSX.Element
  ```
  Settings row: Bands (4, 5, Both; default follows the lab's count), Mode (Practice, Speed round). Practice draws all four kinds; Speed round draws `read-choose` only. The seed for each question is `base + n`, where `base` is taken once from `Date.now()` when the tab mounts and `n` counts questions; a settings change draws a fresh question at once. Practice: after an answer, "Right." (`--pass`) or "Not quite." (`--caution`), the key's `explain` lines, and "Next resistor"; a header line "N of M right this time" and "Streak: K". Speed round: a visible countdown, auto-advance on each answer with a brief mark, and at 0 a summary ("R right of T tried", "A seconds per resistor", "Best this visit: R"). Options for `mark` are drawings (`ResistorDrawing`, not flipped); for `read-*` and `range`, the resistor is drawn with its `flipped` flag. The drawing's `aria-label` in the quiz lists the bands left to right as drawn.

- [ ] **Step 1: Write the failing tests:**
  - `speedSummary([])` → `{ right: 0, tried: 0, avgSeconds: null }`; three results of 2000, 3000, 4000 ms with two right → `{ right: 2, tried: 3, avgSeconds: 3 }`.
  - Quiz tab opens with the cheat sheet hidden and a question with four options (or a value field for `read-type`). Mock `Date.now` to a fixed base so the first question is deterministic and assert its kind.
  - Answering with the keyed option shows "Right." and the explain lines; a wrong option shows "Not quite." and never a `--danger` class.
  - Switching Bands to 5 replaces the question with a 5-band one (Review Focus 2).
  - Review Focus 3, with `vi.useFakeTimers()`: start a speed round, answer twice, advance 60,000 ms: the summary shows "tried 2"; a click on an option afterwards changes nothing; unmounting during a round leaves no pending timer (`vi.getTimerCount()` is 0).

- [ ] **Step 2: Run** `npx vitest run tests/resistor.test.ts tests/resistor-lab.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** `speedSummary` and `QuizTab`, and replace the Quiz placeholder in `ResistorLab`.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS. `npx tsc -b`. Expected: clean.
- [ ] **Step 5: Commit** `"Resistor lab: the quiz and the speed round"`.

---

### Task 7: Browser check, records and the full gate

**Files:**
- Modify: `docs/superpowers/plans/CARRY-FORWARD.md`, `docs/superpowers/plans/STATUS.md`, `CLAUDE.md` (one row in the engine table: `resistor.ts` | The resistor colour code lab: exact values, the IEC table, decode and encode, parsing, E-series and the practice quiz, with `EXCLUDED_VALUES`), and one bullet under Guard tests for `tests/resistor-quiz.test.ts`.

- [ ] **Step 1: Browser check.** Start `epas-dev` from `.claude/launch.json` in the worktree, open `#/labs/resistor` (pass consent first). At 390 px and 1280 px: all three tabs, a band change by touch, the cheat sheet toggle, Encode's "Use 5 bands", a flipped quiz resistor (gap and tolerance band on the left), a wrong answer (caution, not red), and a speed round to its summary. Hold each screen to `docs/DESIGN.md` section 14. Fix and re-check until clean; screenshot each tab at 390 px.
- [ ] **Step 2: Records.** CARRY-FORWARD, under a new heading for this plan: the lab records nothing by the teacher's decision (an exception to spec 6.4; do not add `recordSim`), it opens before the Module 1 pre-test by the teacher's decision (practice can lift the `m1-c2` pre-test score unseen), and `EXCLUDED_VALUES` must grow with any new Module 1 resistor case (guard 9 finds banded and "marked" cases only). STATUS: the lab is built. CLAUDE.md: the two lines above.
- [ ] **Step 3: Full gate.** `npx vitest run` (all green, count = Step 0's count plus the new tests), `npx tsc -b`, `npm run build`, `npm run verify:offline`, `npm run build:file`. All must pass. `tests/content-freeze.test.ts` must pass untouched.
- [ ] **Step 4: Commit** `"Resistor lab: browser check, records"`.
- [ ] **Step 5: Merge.** The main checkout has uncommitted PCB work in `src/index.css`, which this branch also changes, so `git merge` there would refuse or tangle the two. Do not merge until the teacher says whether to commit or stash the PCB work first; report `refs/heads/feat/resistor-lab` and ask. Never push (a push to `master` redeploys the students' site).
