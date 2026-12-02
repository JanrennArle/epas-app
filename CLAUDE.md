# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

An offline-capable learning app for EPAS (Electronics Products Assembly and Servicing), built for a Filipino teacher's Grade 12 class and submitted as part of a research paper.

Two consequences that are not visible from the code:

- **Students follow these procedures on real mains-powered appliances.** A wrong step is a physical hazard, not a content bug.
- **The quizzes, tests and simulation scores are the research instrument.** Anything that lets a student score well without doing the work invalidates the data, so treat scoring defects as severe even when they look cosmetic.

## Commands

```bash
npm run dev        # Vite dev server
npm run build      # tsc -b && vite build
npm test           # vitest run
npm run test:watch # vitest watch
npm run icons          # regenerate the app icons from scripts/make-icons.mjs
npm run verify:offline # build, then fail if any emitted file is not precached
npm run build:file     # the single offline HTML file, release/EPAS-Grade-12.html
npm run build:apk      # the web bundle for Android, then cap sync (Gradle step below)
npm run build:pcb      # the PCB layout lab alone, release/EPAS-PCB-Layout-Lab.html, for teaching routing and etching
npm run build:workbench # the 3D Workbench alone, release/EPAS-3D-Workbench.html (mode `workbench`, entry src/workbench-main.tsx)
```

**Pushing `master` redeploys the live site students use.** `.github/workflows/deploy.yml` runs on every push to `master` and publishes to https://janrennarle.github.io/epas-app/. Merge locally freely; push only when the teacher says so.

**Three builds from one codebase,** chosen by Vite mode in `vite.config.ts`: the default (the PWA, `dist/`), `file` (`dist-file/`, every asset and dynamic import inlined so `scripts/make-single-file.mjs` can embed exactly one script) and `apk` (`dist-apk/`, wrapped by Capacitor in `android/`). Neither offline build registers a service worker: a `file://` page cannot, and inside the APK a worker holding an old bundle after a newer APK is installed is the stale-bundle hazard below with no escape. The Android release build and its signing are in `docs/INSTALL-OFFLINE.md`: raise `versionCode` in `android/app/build.gradle` before every release, and the signing key lives outside the repo in `~/Documents/EPAS-app-signing/` and must never be committed. `cap sync` leaves line-ending-only changes in two `android/*.gradle` files; do not commit them.

Type-check without building: `npx tsc -b`

Run one file or one test:

```bash
npx vitest run tests/diagnose.test.ts
npx vitest run -t "returns an empty string for an unknown test point"
```

`.claude/launch.json` defines an `epas-dev` config, so the dev server can be started for browser checks. **Do them.** Two defects on this project were reachable only by driving the app: a route that showed a finished test as already complete and recorded nothing, and a consent gate that a deep link walked straight past. Neither is catchable by a unit test of a pure engine, which is where all the testing lives.

## Architecture

**Content is data, not components.** The nine modules in `src/content/m1.ts` .. `m9.ts` are typed `Module` objects (`src/lib/types.ts`). Each `LearningOutcome` is an `items` array of `ReadingItem`s (a title, `learn` lines, `Block` unions rendered by `src/ui/blocks/BlockRenderer.tsx`, a `summary`) and `LabItem`s (a brief plus the `simId` and `config` the simulation registry resolves); its formative quiz is a separate `QuizItem` array rendered by `src/ui/Quiz.tsx` inside the player. There is no `lessons` array and no `interactive` block any more. `src/lib/course.ts` derives everything a student navigates from that data (the outline, item order, routes, which items are locked or done, the minutes and the counts), so adding a reading, a lab, a quiz or a whole module means editing data and nothing else. Eight shared sub-registries work the same way: `src/content/diagrams/` (the inline SVG diagrams a reading draws, one `DIAGRAMS` entry each), `src/content/activities/` (match, hotspot, sequence data), `src/content/scenarios/` (fault-diagnosis scenarios), `src/content/bank/` (pre-test and post-test items), `src/content/tasks/` (the eight Budget of Work performance task sheets), `src/content/workbench/` (the five 3D Workbench appliances, one file each plus a line in `APPLIANCE_ORDER`), `src/content/pcb/` (the PCB layout lab's three circuits and their footprints: parts, netlist, schematic drawing data and board size, one entry per circuit in `CIRCUIT_ORDER`; **netlists only, never a layout**, see the standing rule below) and `src/content/labs.ts` (the Labs gallery, which is **derived** from the activity and scenario registries rather than listed, so authoring an exercise puts it on the gallery and a shell can never open an exercise of the wrong kind). `src/content/meter.ts` holds the multimeter lab's Free look copy, what each control does and what each bench part is, and no answers, because Free look has no task and the graded modes never show this text.

**Logic lives in pure engines under `src/lib/`,** each total, dependency-free and unit-tested:

| Module | Owns |
|---|---|
| `meter.ts` | The DT-9205A digital multimeter: dial positions and ranges, the 3½ digit display, jacks, probe polarity, the buzzer and the Cx slot |
| `samples.ts` | The seeded bench-sample generator for the multimeter lab: markings (colour bands, ceramic codes), faults, fixed offsets and run balancing |
| `bench.ts` | A graded Test the parts run: the reading log, `parseReading`, the reading check, scoring and meter-handling mistakes |
| `analog.ts` | The analog meter's scales, needle geometry, reading tolerance and run generation |
| `meterInput.ts` | Tap to clip: turns a scene tap or control-list pick into a meter state change |
| `meterHints.ts` | Practice hints for the multimeter lab, blind to a sample's condition |
| `signal.ts` | Power-supply waveforms per stage |
| `diagnose.ts` | Fault-scenario scoring. **Frozen**, see below |
| `activity.ts` | One scorer serving all three activity formats |
| `quiz.ts` | Formative quiz grading |
| `assess.ts` | Test-form grading and per-competency learning gain |
| `export.ts` | CSV quoting, the JSON bundle (it leaves `itemsDone` out), the 141 column row, the class table and the codebook |
| `merge.ts` | Which students' work belongs in a merged class table |
| `store.ts` | The only localStorage owner (key `epas.v1`), including the per-item check marks (`itemsDone`, `markItemDone`) and `moduleFacts`, the one reader every count uses |
| `course.ts` | The course as a student navigates it: the outline of a module, item keys and routes, done and locked, counts and minutes, the progress scale's ticks, the next item (`firstOpenItem`, `continueTarget`), and the views Home, the module page, the player and the test screen draw (`homeView`, `moduleView`, `playerView`, `testView`) so no route decides a label of its own |
| `chrome.ts` | Which of the shell's four modes (app, player, test, bare) a route gets, and which tab is current |
| `progress.ts` | The Progress screen's rows, the consent and survey wording, and the two files it saves (`dataFile`, `spreadsheetFile`) |
| `teacher.ts` | Everything the Teacher screen does with a file: the PIN check, reading a file, the per-file table, and the three saves (`classFile` filters through `includedStudents` itself) |
| `labsGallery.ts` | Which kind and which module line each Labs card gets, and the filter groups |
| `workbench.ts` | Take-apart order, reassembly and Find the part scoring for the 3D Workbench, plus the Find numbering (`findNumbering`), the parts list order (`partsListOrder`) and which hovered part may be named (`hoverLabel`, never in Find) |
| `pick.ts` | What counts as a tap on the 3D Workbench (`stepTap`: a drag that returns, a pinch, a right-button pan or a long hold never taps, because a tap scores in Put it back and Find the part) and `nearestMarker` for a tap just off a number marker |
| `pcb.ts` | The PCB layout board model: placements and traces, `applyEdit`, the 2.54 mm part snap and 1.27 mm corner snap, `padWorld`, copper islands (two pieces of copper join only when they overlap by `JOIN_DEPTH`, 0.5 mm, half the narrowest legal trace; a shallower graze is not a joint and the check reports it as clearance), rat lines, `connectionsToMake` (the top bar count), `copperAt`, `defaultWidth` and `restoreBoard`, which makes any stored board safe to load and clears `passed` |
| `pcbCheck.ts` | The board check: eleven kinds (ten that fail a board: unrouted, short, clearance, width, ring, edge, off-board, overlap, angle, text-zone; and the `dangling` warning, which does not), the messages (which never tell a student where to route), `pcbEvidence` and `nextAttempt` |
| `strokeFont.ts` | The single-stroke font that draws the copper code text, shared by the check's text zone and the PDF |
| `pdfText.ts` | Helvetica metrics, `wrap` and `ascii` for the print file |
| `pcbPdf.ts` | `boardPdf`: the ASCII-only, short bond, true scale print file of one or two pages (toner sheet exactly as the editor shows it, marker sheet its mirror image, placement sheet, parts list, schematic, safety notes, a 50 mm bar on every page), and the placement label layout. Refuses a board that has not passed |
| `pcbGesture.ts` | The tap, drag, pan and pinch state machine, shared by the board and the tray so a second finger cancels a drag |
| `pcbTouch.ts` | Finger to board: starting a route, lifting it onto copper, `legalPath`, branching, part hit tests, and `settleLoaded` (re-passes a reloaded board only with a recorded pass) |
| `schematic.ts` | Schematic layout from circuit data for the schematic view and the PDF, and the label clash geometry. It never reads a board |
| `resistor.ts` | The resistor colour code lab: exact values (`{ digits, exp }` integers, never floats), the IEC table, decode and encode, parsing, E-series and the practice quiz, with `EXCLUDED_VALUES` |

Screens are mostly not unit-tested. Put behaviour worth testing in an engine, then test the engine, then check the screen in a browser. Where a rule lives in the wiring (the consent gate, the player's lock, a route that must remount when its param changes), the test drives the real route table: `useRoutes(routes)` inside a `MemoryRouter`, with `routes` exported from `src/App.tsx`, because a data router's navigation fails under jsdom.

**Styling is CSS classes plus inline style, not Tailwind utilities.** Tailwind v4 is imported for its preflight and `@theme` only. There is one theme, Warm Paper (`docs/DESIGN.md`: light only, a warm paper ground, white surfaces, near-black ink, one blue accent, and the tick scale `.scale` as the progress device), and it lives in `src/index.css`: tokens in `:root`, then the base layer (`.btn`, `.card`, `.chip`, `.scale`, the index rows, callouts, the reading styles) and a block per screen. Screens compose the primitives in `src/ui/kit/` (`Button`, `ButtonLink`, `Card`, `Chip`, `Callout`, `ProgressBar`) and the outline and player pieces in `src/ui/outline/` and `src/ui/player/`, with one near-black primary button per screen; the legacy `.plate`, `.sign` and `.wb-chip` still style lab internals and are drawn to the same values. `tests/tokens.test.ts` holds the CSS (no `prefers-color-scheme` outside the two scopes, no hard offset shadows, the focus ring, the forced-colours rules, and the deleted classes staying deleted). Two scopes deliberately break the world and must not leak out of their components: `.instrument` (the dark meter panels) and `.service` (the Service Mode pixel world, used only by `SystemTroubleshooter`); `.pcb` carries only the PCB lab's own object colours.

**Simulations register themselves once.** `src/interactives/registry.ts` maps a `simId` to a component; a lab item names one with its `simId` and `config`. Adding a simulation is one registry entry plus one component file.

**The 3D Workbench and the 3D multimeter are the app's two WebGL surfaces.** three.js is bundled, never fetched, and imported only under `src/interactives/workbench/` and `src/interactives/meter/`; `Workbench.tsx` and `MeterLab.tsx` each take only a type from their own `scene.ts` and load their `Scene3D` with `React.lazy`, so in the PWA and the APK three lands in one shared chunk (via `materials.ts`, which both labs import) plus a small `Scene3D` chunk per lab, requested only by the lab that needs it (the single-file build inlines every dynamic import, so all of it is always in the file). The multimeter lab reuses the Workbench's `shapes.ts` and `materials.ts` rather than duplicating them. A device with no WebGL, a lost context or a chunk that fails to load drops to `SimpleView` on the Workbench and to `FlatMeter` on the multimeter, and the student can switch to either by hand. No other screen may import three.

**Persistence goes through `src/lib/store.ts` only.** Never touch `localStorage` elsewhere. On a payload that is not JSON, or that carries an unknown version, it salvages the raw string to `epas.v1.unreadable.<timestamp>` before overwriting (and a full storage cannot make the load throw), because silently wiping a student's data mid-study destroys research results. `tests/store.test.ts` scans `src/` and fails if any other file names `localStorage`, `sessionStorage` or `indexedDB`. The per-item check marks (`itemsDone`) exist for the student's progress display only: `toBundle` never exports them, and `pre`, `post` and a quiz can never be marked done by one.

**Routing uses `createHashRouter` and `base: './'`** so the built app runs from any static host or the filesystem. Keep it that way. `src/ui/Shell.tsx` wraps every route and is where the consent gate lives, because it is the only place that can cover all of them; gating a single screen leaves deep links open. The course routes are `/m/<module>/lo/<outcome>/<item>` (the player, with a redirect from the outcome), `/m/<module>/task/<task>`, `/m/<module>/test/pre` and `/post`, and `/m/<module>`; `Shell` draws four chrome modes from `src/lib/chrome.ts`. The player (`src/routes/Player.tsx`) looks its item up from the params on every render and keys the item body by its route, and a locked item mounts nothing of its body, so a deep link cannot reach a reading, a lab or a quiz before the pre-test.

TypeScript runs with `strict`, `noUnusedLocals`, `noUnusedParameters` and `noUncheckedIndexedAccess`. Indexed access yields `T | undefined`; handle it rather than asserting past it.

## The assessment layer

This is what the research paper reports, so its invariants are load-bearing.

**Two disjoint item sets.** The 84 formative items live inside lessons and explain every option. The 56 bank items in `src/content/bank/` are the pre-test (form A) and post-test (form B), a matched pair for each of the 28 competencies. `BankItem` has **no `rationale` field, by design**: showing a student why an answer was wrong between the two measurements teaches them, which is exactly what the gain is trying to detect. Do not add one, and do not reuse `Quiz.tsx` for a test.

**One sitting is one run.** `recordAttempt` stamps a `runId` taken once per submission. `attemptsFor(moduleId, context)` returns only the newest run, so a retake supersedes rather than averages. A record with no `runId` predates the field and is returned as one legacy run.

**`competencyGains(pre, post)` is the headline number.** `gained` means the student did *not* have the competency and now does, in that order. A competency already held is not a gain; a pre-test written after the post-test sets `ordered: false` and counts as nothing.

**The test is its own screen, and the pre-test opens the course.** `Assessment.tsx` has three states (Before, Sitting, After); the submit body is the one described above, and no feedback class or colour is reachable before or after submit. The post-test shows a locked card until a pre-test exists. The player locks every reading, lab and quiz of a module until its pre-test has been taken (never the pre-test, never a bench task, never an item already done), and the lock is enforced by the player for a deep link, not only by hiding a row. A taken test can be sat again, and the Before state says so; a retake replaces the run.

## Authoring rules

These are not style preferences. Each one is a defect that shipped and was caught in review.

**Trace the power state of every procedure, step by step, as you write it.** A `steps` block or an `order` quiz that isolates the supply and then requires a live measurement is impossible to perform. This shipped six times across five plans, and twice survived a review that had been warned about it. Every power transition must be named in the step text itself: "Restore the supply and...", "Isolate again and...". See `m9-lo2-q3`, `m9-lo4-q3` and `m9-lo6-q3` for the house pattern. No test can catch this; power state is not encoded in the data.

**A `safety` block must not forbid a test the student is later required to perform.** If an outcome needs live measurements, say so in the safety block and teach the technique. This has happened four times, always as a blanket rule copied from somewhere it was right: "close the unit before you charge it" banned the one measurement m4 teaches, "switch off before you move the probes" banned the comparisons m8 is built on, and m5's own line banned the powered reading its own quiz key requires. Narrow the rule to the hazard; never ban the technique the module teaches. Check the rubric in the same pass, because a rubric left grading the blanket version marks a student down for following the steps.

**A permission must be a positive list.** A safety rule that says "the teacher will mark the dangerous points" makes everything unmarked safe by omission, which is the opposite of what it means. Have the teacher mark what is *permitted*, state that everything else is off limits until they say otherwise, and make sure the procedure can still be completed when the permitted list turns out to be empty.

**Hunt the exploit family before adding items, and before writing anything a student reads near one.** Eleven separate ways to score without reading have been found and fixed, and they are one defect in different clothes: a surface feature correlating with correctness. Keys bunched on one option (43 of 45 on B). The key being the longest option (48 of 56). Pairs mismatched in difficulty. Keys balanced across the whole bank but not within each form, which a student sits one of.

The sixth and seventh were found in plan 8 and neither was in an item:

- **An answer pool listed in its own answer order.** Two match activities and one hotspot listed their choices in exactly the order their questions asked for them, and both formats render the pool in array order, so picking the Nth option for the Nth question scored five of five without reading. Guarded forwards and backwards by `tests/activities.test.ts`.
- **A surface outside the exercise carrying its answer.** The Labs gallery blurbs named the answers in order: "Put microphone, mixer, amplifier and speaker into the order the sound travels" is the whole key, and by omission names the distractor too. Guarded by `tests/registry.test.tsx`. **Card copy, tile labels, link text, headings and instructions are all surfaces a student reads before answering.** Name the subject, never the answers. The course layout adds more of them: see "A title, a section name..." below.

The eighth and ninth were found in plan 11, in the 3D Workbench's Find the part, and neither was in an item either:

- **A safety marking that is also an answer.** The red danger outline sat on parts Find the part asks for, and every danger part is the answer to one of its questions, so the red pointed at answers. `Workbench.tsx` sets the scene's `showDanger` flag off in Find only; Explore, Take apart, Put it back and the simple view's safety callouts keep the warning. No test holds this one, because it lives in the scene, so check it in a browser whenever Find or the outlines change.
- **A list whose position survives a relabel.** Find relabelled its chips "Part N" but drew them in the order Explore lists them by name, so the Nth chip was the same part on every run whatever its label said. And the first fix drew the numbering from the same seeded stream as the question order, so an appliance with as many questions as parts would have had question k ask for Part k. `findNumbering` and `partsListOrder` in `src/lib/workbench.ts` own both now, guarded in `tests/workbench.test.ts` and `tests/workbench-content.test.ts`. **Relabelling is not hiding.** A position, an order or a seed shared with another surface carries the answer through any label.

The tenth was found in the plan 11 final review, in the Workbench's Put it back:

- **An order that teaches is an order that answers.** Put it back listed the parts in authoring order, which follows the take-apart order, so tapping the list bottom-up rebuilt the fan without a mistake (and the television 8 of 9, the lamp 6 of 7). `rebuildListOrder` in `src/lib/workbench.ts` now lists them in a fresh shuffle each run that never follows the reassembly steps either way, and the blind-tapper guard in `tests/workbench-content.test.ts` sweeps every appliance's list top-down and bottom-up over 500 seeds through the screen's own scoring (`applyReassemblyTap`) and fails on any full score or a mean of 0.4 or more. **An authored order is never neutral.** Content is written in the order a procedure runs, so any list drawn in authoring order is a key to that procedure, forwards or backwards.

The eleventh was found in plan 14, in the resistor colour code lab's quiz, before it shipped:

- **The key at the centre of its distractors.** The first generator built the wrong options from the first three mistakes in the spec's order, so the key was the one value every wrong option was a single slip away from, and the wrong options sat near one another only through it. A blind "pick the option bracketed by x10 and /10" scored 0.88 to 0.98, and "pick the option with the most in common with the rest" scored 0.92 to 1.00, with no reading of a band. The wrong options are now a square of two crossed mistakes: the key, the key with its multiplier one out, a second mistake, and that second mistake with the same slip, so every option has a twin and none is the centre. The second mistake prefers a standard value and, as a last resort (in practice the commonest path), uses the key's neighbouring series value. Two further tells were closed on the way: wrong options that were not standard values while the key always was (a value in E24 also counts as standard at 1 percent and tighter, because 1 percent parts are sold in E24 values), and five-band range questions where the key was always one of the two narrow 1 percent ranges (five-band ranges are now all at 1 percent, so the width chooses nothing). The whole-branch review found a third: a five-band key is always three significant digits (E96) while the second mistake was sometimes a two-digit E24 value, so "pick the option with the most significant digits" scored about 0.33 and "pick an option not standard at 5 percent" about 0.34; the second mistake now prefers the key's own digit count and both sit at chance. Held by guards 11 and 12 in `tests/resistor-quiz.test.ts`. **A distractor set has a shape,** and a shape that has a centre is a key.

**Measure anything new for a twelfth** across position, length, phrasing, ordering, and anything that differs systematically between form A and form B. The guards hold the eleven that were found (one of them a scene flag with no test behind it) and cannot hold one nobody has looked for. A near miss surfaced in the 3D multimeter lab: its leads were once named Anode, Cathode and plus on screen, and every polar part faced the same way, so a student could read a part's orientation off the label instead of off its band or stripe. It falls short of a family member because nothing was ever scored by it: a bench sample's reading and verdict never depend on which way round the probes are clipped, so the label never correlated with a graded answer. It is fixed anyway, because reading the physical marking is the skill in question: leads are now neutral "Lead 1" and "Lead 2" everywhere, and each polar sample's orientation is drawn from its own stream of the seed, independent of its fault, guarded in `tests/meter-samples.test.ts` and `tests/meter-models.test.ts`. Separately, a typed reading counts only against the best-range display the student saw, because on a coarse range the marked value and a real reading often look the same, and typing the marking without measuring must not pass. **Mutation-check every guard you write before believing it:** two written in plan 8 passed against the exact defect they were written for, one because a word-boundary escape written with a single backslash inside a template literal becomes the backspace character, one because it never advanced the clock past a debounce.

**No finished layout of any circuit may live under `src/`.** A standing rule, not an exploit-family member: no exploit was found here, and the rule exists so none can be. The PCB lab has no autorouter and no route suggestion, and a layout in the shipped bundle would be a key to the Task 1 and Task 2 boards the teacher marks. Routed fixtures that prove each circuit fits one layer live only under `tests/fixtures/pcb/`, and `tests/pcb-check.test.ts` scans every file under `src/` and fails on any import, re-export, dynamic import or `require` that reaches `tests/`. The scan misses `import.meta.glob` and coordinates pasted into a source file, so a reviewer must still look. The schematic view draws the circuit and never a board, held by a text scan in `tests/pcb-content.test.ts`.

**One exception, asked for by the teacher: the auto route of the 12 V and 5 V supply (`psu12`).** Its layout lives in `src/pcb-auto/psu12.ts` and is imported only by `src/pcb-main.tsx`, the entry of the PCB-only teaching file (`npm run build:pcb`, mode `pcb`), which passes it to `PcbLab` as `autoRoutes`. The registry never passes that prop, so the app, the website and the APK have no Auto route and carry no layout. A board that still holds any auto-routed trace (matched by its corners, so it survives a reload, `autoRouted` in `src/lib/pcbAuto.ts`) is checked and can be printed but is never recorded. `tests/pcb-auto.test.ts` holds the one importer, the one circuit, the layout equal to `tests/fixtures/pcb/psu12.ts`, and `autoRouted`; `tests/pcb-auto-lab.test.tsx` holds the no-record rule through the lab itself. Do not widen it to another circuit or to the app without the teacher saying so.

**Consent is decided per student, and the rule is not the risky part.** The consent screen promises a declining student that nothing of theirs reaches the teacher's report. That promise broke three times while the export was built, and every time it broke in the glue rather than in the rule: consent decided per file, then an accumulation key on the filename, then an eviction key on the filename. Every export a student saves is named `epas-<code>.json`, so anything keyed on a filename silently merges two different sittings. `src/lib/merge.ts` owns the whole path now. Change it there, with tests, never in a component. The screens' own glue is in engines for the same reason: what Progress saves is `dataFile` and `spreadsheetFile` in `src/lib/progress.ts`, and what Teacher does with a file is `src/lib/teacher.ts`, whose `classFile` filters through `includedStudents` itself so no caller can hand it a list that skipped the rule. `tests/export-snapshot.test.ts` calls them, so a change to what a screen saves fails the snapshot.

**Distractors must be wrong, and stay wrong when edited.** Rewriting a wrong option into a fuller, more specific sentence can make it true. That happened twice in one commit. Re-read every distractor you lengthen and confirm a competent technician would still reject it.

**Four rules come with the course layout (`docs/redesign/lessons.md` rules 8 to 11).**

- **A title, a section name, a `learn` line, a lab `brief`, a diagram caption, an in-body heading, a `steps` title and an example title are surfaces.** The outline shows them before a student answers. Name the subject, never the answer: "Checking a fuse" is a subject, "Continuity mode for fuses" is an answer. Three in-body headings carried a key in the Phase 6 review ("Is the cell worn?" held a quiz key); the `answer-surface` rule in `tests/course-content.test.ts` only sees keys quoted verbatim, so read each line by meaning against every formative item of the outcome and every bank item of the module.
- **A reading must not reuse a bank item's case:** not its stem, not its keyed option, not its numbers (the same resistor bands, the same reading). Teach the skill on a different case, or the post-test measures recall. The guard checks stems and keyed options verbatim; the numbers are the reviewer's job. Three keys that only name a part (`BANK_TERM_KEYS`) are exempt, so a module can name what it teaches.
- **A worked example must not reuse a formative item's case**, or the practice quiz tests memory of the example.
- **Every formative item of an outcome must be answerable from that outcome's readings,** and each rationale must still agree with them. If the text contradicts a key, the text is wrong, not the item.

**A rewritten procedure gets a safety read by a session that did not write it,** recorded in `docs/redesign/safety-reads/<module>.md` (all nine exist). The read lists every safety sentence and power transition of the old lesson and finds each in the new text (a statement may be made stronger or more exact, never dropped), traces the power state step by step, checks that no safety line bans a measurement the outcome requires, and checks that every permission is a positive list with a path when the list is empty. A `safety` block is for a hazard that can injure; a warning about a wrong reading or a damaged part is a `note`.

**No em dashes anywhere in user-visible copy.** Absolute. Applies to lesson text, quiz and test stems, options, rationales, scenario readings and remedies.

**Red (`--danger`) is reserved for safety hazards.** Never for wrong answers, errors or emphasis.

**A picture is a surface.** The Service Mode pixel scene draws the appliance healthy and is chosen by scenario id alone; `tests/service.test.ts` guards both.

**Every `competency` string must match a competency of its own module character for character,** and item ids must be globally unique across the formative quizzes and the bank together.

The curriculum authority is the **DepEd TechPro Grade 12 elective Budget of Work**, organised week by week (`docs/reference/`). It is not TESDA NC II units; do not map content onto those.

## Guard tests

These suites walk the whole content set and configuration and turn silent authoring mistakes into build failures. Extend these rather than adding per-module assertions.

- `tests/content-freeze.test.ts` pins by hash everything the research depends on: the formative quiz arrays, the 56 bank items, the competencies, the eight task sheets, the survey and the 18 embedded labs (a lab may move within its outcome, never to another, and its `simId` and `config` may not change). **It must pass untouched at every commit and its history is the commit that wrote it.** A prose edit passes it; a changed character in an option, a competency or a stem does not.
- `tests/course-content.test.ts` is the course guard: a `checkModule` that returns violations tagged with rule ids (shape, reading and lab caps, no `interactive` block, ids, no dash, answer surfaces including in-body headings, bank cases, diagrams, the competency line), each proved by a bad fixture that must report exactly its rule and a good fixture (`lessons.md` section 6, held unchanged as Module 1's `lo3`). It also holds that the Free look part is no quiz item's case. `tests/course.test.ts` is the engine test of `src/lib/course.ts` (outline, locks, counts, minutes, routes).
- `tests/scenario-scores.test.ts` pins every fault scenario's faults, test point ids, `implicates`, readings and `requiredTests` as literals, plus a digest of `scoreDiagnosis` over every ordered sequence of test points and every named fault, so rewording a test point cannot move a score.
- `tests/store.test.ts` holds the store, including that no file but `store.ts` names browser storage and that a payload which is not JSON is salvaged. `tests/store-items.test.ts` holds the check marks: damage is all or nothing, an own key only, and `toBundle` leaves them out.
- `tests/shell.test.tsx` holds the consent gate through the real route table and through a mount-counting probe (never mounted, not even once), the four chrome modes and the skip link. `tests/tokens.test.ts` holds the CSS. `tests/player.test.tsx`, `routes.test.tsx`, `test-runner.test.tsx`, `quiz-flow.test.tsx` and `task-sheet.test.tsx` hold the player, the lock, the keying of the item body and the research layer's behaviour (one `runId`, bank order, no feedback) through the real route table.

- `tests/activities.test.ts` resolves every activity, scenario and `simId` reference, and checks hotspot regions and sequence orders.
- `tests/quiz-keys.test.ts` holds the formative items: key spread, and that a key points at the rationale explaining it.
- `tests/bank.test.ts` holds the test items: 56 pinned, one A and one B per competency, no id colliding with a formative item, key spread **within each form**, and two length tells with a cap on the gap between the forms.
- `tests/assess.test.ts` pins what a gain means. Three plausible misreadings of `gained` once passed the whole suite; they are now killed by name.
- `tests/survey.test.ts` holds the twenty evaluation items: four per category, unique ids, none colliding with the two reserved keys.
- `tests/export.test.ts` holds the CSV. Quoting, the formula guard, the defensive bundle parser, and that the header, the row and the codebook agree.
- `tests/merge.test.ts` holds the consent rule. **Read its comments before changing anything about how files reach `groupByStudent`.** It also holds `markingList`, the one output consent deliberately does not filter, and says why.
- `tests/tasks.test.ts` holds the eight performance task sheets: the brief quoted verbatim from the Budget of Work, the rubric counts, and the alternation between individual and group work.
- `tests/registry.test.tsx` holds the Labs gallery: every simulation reachable, every activity and scenario carrying a card, every shell classified, and **no card naming its own answers**.
- `tests/task-sheet.test.tsx` was the first UI suite and an exception with a reason: the defect it guards, a route seeding state from its param in a `useState` initialiser while the router keeps the component mounted, shipped twice and the suite noticed neither time. The player is exactly this shape, so many screens now have a suite through the real route table (`player`, `routes`, `home`, `module-page`, `test-runner`, `progress-screen`, `teacher-screen`, `consent-screen`, `labs-route`, `not-found`); the rule that behaviour goes in an engine first still stands.
- `tests/manifest.test.ts` holds the web app manifest and `index.html`: `start_url` lands on a route the consent gate covers, everything in the manifest is relative, every icon it names exists, and every `href`/`src` in `index.html` is scanned rather than a named handful, so an added absolute URL fails loudly.
- `tests/icons.test.ts` decodes the generated PNGs pixel by pixel rather than checking headers alone, because a header check passes for a blank tile: the plain icon and the maskable icon each have their glyph and their corner-transparency checked, and so does `apple-touch-icon.png`.
- `tests/updates.test.ts` holds `mayPrompt`: the two routes a reload must never interrupt, that a trailing slash does not evade the match, and that an unrecognised route defaults to allowed rather than blocked. `tests/update-prompt.test.tsx` holds the component that calls it: that the bar is actually withheld and re-offered across a real route change, and that only its own button calls `updateServiceWorker`.
- `tests/service.test.ts` holds the Service Mode pixel scene: every fault scenario has a sprite, sprites are well-formed, no sprite uses the safety red, and neither `sprites.ts` nor `PixelScene.tsx` reads a scenario's faults, so the picture can never carry the answer.
- `tests/workbench-content.test.ts` holds the five Workbench appliances: every appliance in the switcher and only those, unique part ids and every reference resolved, every non-base part removed in exactly one step and never a base part, every removable part given somewhere to move, the unplug step first and the supply restored last, discharge named in or before the step that takes out any danger part, a danger part on each appliance that holds a charge (pinned by id), no answer named in its own question, no question order matching the parts list forwards or backwards, Find's chips listed Part 1 to Part N and never in authoring order or its reverse over 500 seeds, a blind tapper sweeping Put it back's list top-down or bottom-up never scoring full marks and averaging under 0.4 over 500 seeds, no failure or symptom language, only the meter settings the modules teach, no em or en dash, a 40,000 triangle budget, and no part ever named on hover in Find the part. `tests/pick.test.ts` holds the tap rules (mutation-checked: the drag-and-return and pinch cases each fail with their rule removed). `tests/workbench.test.ts` and `tests/workbench-shapes.test.ts` are engine tests of `src/lib/workbench.ts` and the shape builders, not guards.
- `tests/meter-samples.test.ts` holds the multimeter lab's bench-sample generator: colour bands and ceramic codes decode back to the value that made them, every generated run stays balanced over 3000 seeds for both run sizes with fault counts checked directly rather than only through `isBalanced`, faults are not tied to a position in the run, good and faulty parts stay inside the offset bounds the lesson teaches, a good part never reads exactly its marking on its best range, every diode and LED drop stays on the diode range, only a capacitor that can hold a charge arrives charged and at the same rate whatever its fault, every sample of a kind and variant looks the same regardless of fault except a blown glass fuse, a polar part lies the same way across every fault drawn from one seed and each way round for about half of every polar kind, fault and generated run, and a part's leads are listed left to right as it actually lies.
- `tests/meter-bench.test.ts` holds the multimeter lab's graded Test the parts run: a typed reading is accepted only against the best-range display the student actually saw, never a coarser one; a thorough, correct student scores full marks over 400 generated runs; judging a part without a suitable reading is recorded as a mistake; evidence carries `version: 2` and the wrong list; three blind strategies (always good, always open, one fixed reading) never score full marks and average under 0.4; always calling a part open never earns the fault point on a different fault; typing a good part's own marked value never earns the reading point; and `parseReading` accepts a point or comma decimal, rejects anything else, and allows a minus sign only on a volts reading.
- `tests/analog.test.ts` holds the analog reading engine: the ohm scale's zero and centre sit where the dial says, tick spacing gives the right half-division tolerance across the ohm scale and the linear scales, ticks strictly increase, the range factor and unit conversion apply correctly, `explainAnalog` never uses a dash, generated runs are deterministic, ten items long and cover every function, a fixed guessed answer scores under 10 percent of readings, and evidence carries `version: 2`.
- `tests/meter-models.test.ts` holds the multimeter's 3D and flat models: the meter and its two leads stay under 30,000 triangles and every part model under 5,000, a part's model and flat drawing are identical across every condition except a blown glass fuse's broken wire, each lead sits on the side its label says in both the 3D model and the flat view, flipping a polar part moves its band, stripe or longer leg in both views, the polarity marking sits on the side of the lead it actually marks, no lead is ever named by its polarity in the flat view's text or in `ControlList.tsx`'s source, the part builder and the flat view never mention a fault, and every part finish but the red LED stays clear of the safety red by hue.
- `tests/analog-face.test.tsx` holds the analog meter's drawn face: every generated item prints the identical scales and legends except the knob's own label, its accessible text names the range and never the reading, and it renders every range without throwing.
- `tests/pcb-content.test.ts` holds the PCB lab's three circuits and footprints: the registry order, unique refs, every footprint and net member resolving, every pad on exactly one net, no one-member net, the psu naming `VRAW`, `V5` and `GND`, board sizes 35 x 25, 60 x 40 and 50 x 35, values matching the parts lists, pitches and drills, 0.84 mm between neighbouring pads (0.74 mm on the 7805), a 0.4 mm ring on every pad, polarity marks on exactly the parts with a direction, `padWorld` rotation, the netlist electronics (bridge, 7805 pins, flasher cross-coupling), schematic wires joining each net exactly and no other, no em or en dash in anything a student reads, the psu's mains note, and that the schematic layout reads no placement, trace or board.
- `tests/pcb-check.test.ts` holds the board check: a starter fixture that passes, then one test per rule at its threshold (0.45 mm fails and 0.55 mm passes, 0.9 mm width fails and 1.0 mm passes, and so on), a trace that grazes a pad by 0.05, 0.01 or 0.000001 mm failing with a clearance error and never a short while a real overlap passes, messages that never say "route", "go via" or "try", **every circuit routes on one layer** through the fixtures in `tests/fixtures/pcb/` (every part on the 2.54 mm grid, default widths, and removing any one trace fails), the no-import scan of `src/` described above, and `pcbEvidence` and `nextAttempt`.
- `tests/pcb-pdf.test.ts` holds the print file, read back from the bytes: pure ASCII, `%PDF-1.4`, every page 612 x 792 pt with all drawing inside the 200 x 270 mm safe area, the 50 mm bar exactly 141.73 pt on every page, the sheets in the spec's order, the marker copper the mirror of the toner copper, "ohm" and no dash, the mains and etching notes, refusal of a board that has not passed and of one that needs a third page, the code text backwards on the toner sheet and readable on the marker sheet, the stroke font, and the placement and schematic labels (none meeting a pad, a polarity mark, another label, an outline or a wire, over the fixtures and 300 random crowded boards).
- `tests/pcb-touch.test.ts` holds the finger-to-board rules, and its `settleLoaded` tests hold the one the research depends on: a reloaded board is passed again only when a passed record for that circuit already exists, and undo history never holds a pass. The same file routes the starter by finger alone through the calls the screen makes, and sweeps thousands of lifts onto pads and traces to prove every ending the editor lays is a joint under the join depth, never a graze. It is an engine test, not a content walk, but mutation-check the `settleLoaded` tests as if it were a guard.
- `tests/resistor-quiz.test.ts` holds the resistor colour code lab's practice quiz: the key spread evenly over the four positions for each choice kind, the key never the strictly longest or shortest option, no option offered twice, the tolerance band on the left about half the time and independent of the value, only the colours LO2 teaches in every key and band option (digits black to white, multipliers black to blue and gold, four-band tolerance gold or silver, five-band tolerance brown), the band count setting honoured, every blind strategy under 0.4, no Module 1 resistor case shown anywhere the quiz draws or lists (`EXCLUDED_VALUES`, with a list derived by scanning the content and a commented allowlist for runs that decode but are not cases; the scan finds banded and "marked" cases only, so a new Module 1 resistor case means growing the list by hand), the key never the centre of its wrong options (guard 11, with the width choosers) and no standard-value tell between the key and the wrong options (guard 12), the two digit-count choosers held under 0.28 because the defect itself scored 0.29 to 0.35 (guard 11), and every key and every wrong option inside the key range, gold up to under 10 megohms: four-band keys stop at a green multiplier, five-band at yellow (guard 13, ruling R12). Mutation-checked.
- `tests/resistor-lab.test.tsx` holds the resistor lab's screen through its own wiring, and a source scan of the lab and its engine that bans `lib/store`, `recordSim`, `localStorage`, `sessionStorage`, `onEvent` as a bare word (so a call, an optional call and a pass-through all fail), `--danger` and the em and en dashes, plus a read of every `.rcc` rule in `src/index.css` for `--danger`, so the lab can never record anything or use the safety red. It also holds that a resistor drawn with its tolerance band on the left gets LO2's turn-it-round line first once answered and never before, and that no explain line of any kind is on screen before an answer.
- `tests/pcb.test.ts`, `tests/pcb-gesture.test.ts` and `tests/pcb-store.test.ts` are engine tests of `src/lib/pcb.ts`, `pcbGesture.ts` and the store's `pcb` field (saved boards load back unpassed, `SCHEMA_VERSION` still 1, a damaged entry costs the part and never the lab, `clearBoard` leaves the attempt count alone), not guards. `tests/export.test.ts` also holds that `toBundle` leaves saved boards out and keeps every `pcb` record.

**Mutation-check every guard before you believe it.** Change the code so the defect is present, run the test, watch it fail, put the code back. Four guards written on this project passed against the exact defect they were written for: two because of an escaping mistake, one because it never advanced the clock past a debounce, one because it checked the format the defect was found in rather than all three.

`src/lib/diagnose.ts` is frozen. `requiredTests` returns the *position* of the last implicating test point, which is what makes the taught diagnostic sweep outscore a lucky first guess. Changing `PENALTY`, `FLOOR` or that function rescores every scenario in the app.

## The service worker

`vite-plugin-pwa` precaches the whole build. Three things about it are
load-bearing:

**`registerType` is `'prompt'` and must stay that way.** The spec's promise is
that the worker "prompts to update rather than reloading, so it never
interrupts a quiz in progress". `Assessment.tsx` holds a whole sitting in
React state until submit, and a student who has seen the pre-test items
cannot sit it again honestly. `src/lib/updates.ts` decides where the prompt
may appear; it withholds rather than discards, so a suppressed update is
offered as soon as the student is somewhere a reload costs nothing.

**Run `npm run verify:offline` before deploying.** It fails when a file the
build emitted is missing from the precache manifest. That failure is
invisible any other way: everything works on the bench, because the bench has
a network, and the missing file only shows up on a student's phone with no
signal.

**The manifest lives in `src/pwa/manifest.ts`,** not inline in the Vite
config, so `tests/manifest.test.ts` reads the object that actually ships.
`start_url` is `'./'` and everything in it is relative, because an absolute
path breaks the moment the app is served from the project subdirectory a
GitHub Pages URL gives you. `start_url` must also land on a route the consent
gate covers.

Icons are generated by `scripts/make-icons.mjs`, which writes PNG bytes with
`zlib` and fetches nothing, because the spec forbids external assets. Re-run
`npm run icons` after changing the accent colour.

**A service worker serving a stale bundle to a device holding newer data is
the one way this app can lose a student's work, and `SCHEMA_VERSION` in
`src/lib/store.ts` is the trap door.** `migrate()` returns `freshState()` for
any `schemaVersion` it does not recognise, and `loadState` then salvages the
raw string to `epas.v1.unreadable.<timestamp>` before overwriting it, which is
the safety net, not the hazard: the hazard is that a student's own
`localStorage` reaches a schema newer than the cached bundle running against
it knows how to read. Today this cannot happen: `cleanupOutdatedCaches: true`
evicts a device's old precache the moment a newer bundle's worker activates,
`localStorage` is per device, and there is no schema 2 in existence, so a
device can never hold data newer than the newest bundle it has ever run. That
guarantee is structural, not permanent. **The next person who bumps
`SCHEMA_VERSION` must re-check it**, because the failure mode is silent and
total: the student sees an empty app, and their real data is recoverable only
by a teacher who knows to go looking for the salvage key.

## Reference documents

- `docs/superpowers/plans/STATUS.md` says what is built, what is left, and what the next plan must honour. Start here after a break.
- `docs/superpowers/specs/2026-09-06-epas-learning-app-design.md` is the binding product spec.
- `docs/DESIGN.md` is the visual authority: the Warm Paper tokens, type, motion and components, the two scoped worlds (`.instrument`, `.service`), the three labs' records, an explicit ban list and the review checklist (section 14) every screen is held to at 390 px and 1280 px. `docs/PRODUCT.md` is the product context.
- `docs/redesign/plan.md` is the build record of the course redesign: its "Handover notes" say why each thing is the way it is and what each phase's review found. The specs it built from sit beside it (`lessons.md` is the authority for writing readings and labs; `data.md`, `product.md`, `screens/`, `decisions.md`), and the nine safety reads are in `docs/redesign/safety-reads/`.
- `docs/DEPLOY.md` walks a teacher through the three ways to get the built app in front of a class, including the lab-PC-with-no-internet case.
- `docs/OFFLINE-CHECK.md` is the manual phone check that no automated test can do: installing, going into flight mode, and confirming nothing was lost.
- `docs/superpowers/plans/CARRY-FORWARD.md` records known deferred defects and is grouped by the plan that raised each one. **Read it before starting new work.** Resolved entries are marked rather than deleted, so check the marker before trusting an entry. The live traps include that `simId` alone no longer identifies an exercise, that success is encoded four different ways across the simulations, that a missing row is not proof of no engagement, and that the export must filter on `participant.research` or the consent screen becomes a false statement.
