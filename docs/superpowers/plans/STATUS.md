# Project status

Last updated 2026-11-25, after the course redesign (`docs/redesign/plan.md`, phases 0 to 7, ending with 7.3, the final review and the local merge).

## Where things stand

The Warm Paper course redesign, built on branch `redesign/coursera`, is **merged into `master` locally by task 7.3 and not pushed**: `npm test` 1,393 tests across 68 files, `npx tsc -b` clean, `npm run verify:offline`, `npm run build:file` and `npm run build:apk` (web bundle and sync) passed at the 7.3 review. Pushing `master` redeploys the live site and is the teacher's call, which must come before the first class sits a pre-test. `master` itself holds plans 1 to 13 (the 3D Workbench, the 3D multimeter and the PCB layout lab were merged before the redesign started).

What the redesign changed, in one place: every module is rewritten into short readings, embedded labs and a practice quiz under an outline with a progress scale (`src/lib/course.ts` owns the outline, locks and counts); lessons, labs and quizzes open only after the module's pre-test; the test has its own Before, Sitting and After screens; Home, the module page, Labs, Progress, Evaluate, Teacher and Consent are rebuilt; one light theme (no dark mode); `teacherReviewed` and its warnings are gone, and each rewritten procedure has a recorded safety read in `docs/redesign/safety-reads/`. The 84 formative items, the 56 test items, the competency wording, the survey, the eight task sheets and every scoring rule are unchanged and pinned by `tests/content-freeze.test.ts`.

Every part of the app a student or teacher touches is built, including packaging: the code and configuration section 14 of `docs/superpowers/specs/2026-09-06-epas-learning-app-design.md` asks for is done in full. What is not done is the teacher's own remaining action items, listed below: deploying it, verifying it offline on a real phone, and the things only a person can decide.

| Built | Detail |
|---|---|
| All nine modules | `src/content/m1.ts` .. `m9.ts`, 28 outcomes cut into readings, labs and a practice quiz, 84 formative quiz items, 28 competencies |
| Seven simulations | `src/interactives/registry.ts` |
| Eight fault scenarios | `src/content/scenarios/` |
| Seven activities | `src/content/activities/` |
| Assessment layer | 56-item pre/post bank, `src/lib/assess.ts`, consent, test runner |
| Research output | 20-item ISO 25010 survey, `/progress` export, `/teacher` class merge, codebook |
| Performance tasks | Eight Budget of Work sheets, each a row in its home module's outline (`/m/<module>/task/<task>`, also `/tasks/:taskId`), 33 rubric criteria, ticks and notes stored, an "I have done this task" check mark that is never exported |
| Labs | 19 exercises at `/labs`, every activity and every scenario openable on its own |
| 3D Workbench | One lab at `/labs/workbench` (plan 11). Five appliances (flat iron, rechargeable lamp, electric fan, television, control board) in four modes: Explore, Take apart, Find the part and Put it back. Falls back to a simple view where WebGL is missing or fails. Practice only: it records to `moduleId: 'labs'` and never feeds the gain |
| Engagement columns | Class CSV is 141 columns, with `classTable` and a blank marking grid covering the whole class |
| Visual design | Warm Paper across the app (`docs/DESIGN.md`), Service Mode on the eight fault labs, the meter and power supply panels keep their dark instrument skin |
| Course layout | Outline, readings, embedded labs, practice quiz and bench task per module (`src/lib/course.ts`, `src/routes/Player.tsx`); nine safety reads in `docs/redesign/safety-reads/`; 124 course guard tests in `tests/course-content.test.ts` |
| 3D multimeter | One lab at `/labs/multimeter` (plan 12, branch `feat/3d-multimeter`, not yet merged). Replaces the old five-part multimeter trainer. Four modes: Free look, Practice, Test the parts and Read the analog meter. Falls back to a flat, drawn meter where WebGL is missing or fails. New records carry `evidence.version: 2`; a version-less record is the retired trainer. This is Stage 1 of 3 (resistor, capacitor, rectifier, signal diode, LED, fuse). **Stages 2 and 3 are next**: switches and wiring, coils and transducers, then transistors and the 78xx regulator |
| PCB layout lab | One lab at `/labs/pcb` (plan 13, branch `feat/pcb-layout`, not yet merged). Three circuits (starter board, regulated power supply, LED flasher): place the parts, route by finger corner by corner, Check, and save a true scale print file once the board passes. No autorouter and no route suggestion. Linked from the Task 1 and Task 2 sheets. Records `simId: 'pcb'`; results reach the teacher in the JSON bundle only. 665 tests across 40 files, single file 1,878,095 bytes. The teacher's checks (circuit values, rule values against a real etch, etching wording, a first real print) are in CARRY-FORWARD |
| Resistor colour code lab | One lab at `/labs/resistor` (plan 14, branch `feat/resistor-lab`, not yet merged). Decode, Encode and a practice quiz with a speed round, for four and five band resistors. Practice only: it records nothing, by the teacher's decision, and it opens before the Module 1 pre-test. The engine is `src/lib/resistor.ts`; the quiz is guarded in `tests/resistor-quiz.test.ts`. Open items are in CARRY-FORWARD under plan 14 |

## What is left

Nothing in the spec's build order that code can do. Every step of section 14
that is a code or configuration change is done; what is left below is action
the teacher takes, not a gap in the build.

What remains is the teacher's, and no agent can do it:

1. **Read the eight performance task sheets** in `src/content/tasks/`. Students
   carry these out on live mains appliances. They are frozen and were not
   rewritten by the redesign. The questions the safety reads raised about them
   are listed in `CARRY-FORWARD.md` under "From the course redesign".
2. ~~Set `teacherReviewed` to `true`~~ **No longer applies.** The field, the
   unreviewed warning on every module and the Workbench's own warning were
   removed by the redesign (R6). The safety reads in
   `docs/redesign/safety-reads/` took their place; the app declares no review
   status.
3. ~~Deploy~~ **Done 2026-09-16** for the old build. Live at
   **https://janrennarle.github.io/epas-app/**, from the public repository
   https://github.com/JanrennArle/epas-app. **The redesign is not live.**
   Because the repository is public, the answer keys in `src/content/bank/`
   can be read by anyone who finds it. This was a deliberate choice made
   before publishing. Work through `docs/OFFLINE-CHECK.md` on a real phone,
   which no script can do, with the redesigned build.
4. **Set a teacher PIN** on the device you will merge the class on. The
   `/teacher` screen asks for one the first time.
5. ~~Review the five Workbench appliances~~ **The flag is gone** (see item 2).
   Two points in them still wait on you in `CARRY-FORWARD.md` under plan 11:
   the television backlight's diode-mode reading, and the control board's
   filter capacitor wording.
6. **Decide when the redesign goes live.** Task 7.3 merged it into `master`
   locally. Pushing `master` redeploys the site and must happen before the
   first class sits a pre-test; the APK in `release/` needs rebuilding (raise
   `versionCode` first) before phone users see anything new.
7. **Confirm the multimeter's typical readings and jack layout against the class
   meters** (spec section 6.3 and `CARRY-FORWARD.md` under plan 12). The
   multimeter, the Workbench and the PCB lab all arrive with the redesign.
8. **Scroll the app on the oldest Android phone the class uses.** The top bar,
   tab bar, player bar, test bar and next-item bar are translucent; if they stutter they should be made
   solid (`docs/DESIGN.md` section 6). No phone was available during the build.

## Resuming

Read `CLAUDE.md` first, then `CARRY-FORWARD.md`, then `docs/redesign/plan.md`
("Handover notes", from the end back). The redesign is finished and merged
into `master` locally (7.3); nothing of it is pushed. The multimeter's own
three-stage build is at Stage 1 (resistor, capacitor, rectifier, signal diode,
LED, fuse); stages 2 (switches, coils and transducers) and 3 (transistors and
the 78xx regulator) are the next plan queued, whenever one is written. Besides
that, what remains is listed above under "What is left", and every item there
is the teacher's to do, not an agent's. The plans in this directory are the
house pattern for what one looks like.

The one thing in the project that can hurt someone is the eight performance
task sheets, which students carry out on a live mains appliance. They took
three dedicated safety passes to settle: the first found three Blocking defects,
the second two, the third one, and two of those were introduced by the fix for
the one before. Every power and enclosure transition is named in the step that
makes it, and each sheet has been read against the module that teaches the same
procedure. **Read all eight before your class does.** Every module's own text
has had a recorded safety read since the redesign; the sheets have not been
rewritten, so the teacher's reading is the last check on them.
