# Project status

Last updated 2026-11-05, after plan 13 (the PCB layout lab).

## Where things stand

`master` is green at plan 11 (the 3D Workbench): `npx tsc -b` clean, 382 tests across 26 files, `npm run verify:offline` and `npm run build:file` clean, not pushed. Branch `feat/3d-multimeter` (plan 12) is also green: `npx tsc -b` clean, 461 tests across 33 files, `npm run verify:offline` and `npm run build:file` clean. It replaces the old five-part multimeter trainer with a 3D lab and is ready to merge locally into `master` per the standing preference; merging, pushing, redeploying and rebuilding the APK all wait for the teacher's say-so on timing.

Branch `feat/pcb-layout` (plan 13, the PCB layout lab) is also green: `npx tsc -b` clean, 655 tests across 40 files, `npm run verify:offline` and `npm run build:file` clean, not merged, not pushed.

Every part of the app a student or teacher touches is built, including packaging: the code and configuration section 14 of `docs/superpowers/specs/2026-09-06-epas-learning-app-design.md` asks for is done in full. What is not done is the teacher's own remaining action items, listed below: deploying it, verifying it offline on a real phone, and the two things only a person can decide.

| Built | Detail |
|---|---|
| All nine modules | `src/content/m1.ts` .. `m9.ts`, 84 formative quiz items, 28 competencies |
| Seven simulations | `src/interactives/registry.ts` |
| Eight fault scenarios | `src/content/scenarios/` |
| Seven activities | `src/content/activities/` |
| Assessment layer | 56-item pre/post bank, `src/lib/assess.ts`, consent, test runner |
| Research output | 20-item ISO 25010 survey, `/progress` export, `/teacher` class merge, codebook |
| Performance tasks | Eight Budget of Work sheets at `/tasks/:taskId`, 33 rubric criteria, ticks and notes stored |
| Labs | 19 exercises at `/labs`, every activity and every scenario openable on its own |
| 3D Workbench | One lab at `/labs/workbench` (plan 11). Five appliances (flat iron, rechargeable lamp, electric fan, television, control board) in four modes: Explore, Take apart, Find the part and Put it back. Falls back to a simple view where WebGL is missing or fails. Practice only: it records to `moduleId: 'labs'` and never feeds the gain |
| Engagement columns | Class CSV is 141 columns, with `classTable` and a blank marking grid covering the whole class |
| Visual design | Shadow Board across the app, Service Mode on the eight fault labs (plan 10) |
| 3D multimeter | One lab at `/labs/multimeter` (plan 12, branch `feat/3d-multimeter`, not yet merged). Replaces the old five-part multimeter trainer. Four modes: Free look, Practice, Test the parts and Read the analog meter. Falls back to a flat, drawn meter where WebGL is missing or fails. New records carry `evidence.version: 2`; a version-less record is the retired trainer. This is Stage 1 of 3 (resistor, capacitor, rectifier, signal diode, LED, fuse). **Stages 2 and 3 are next**: switches and wiring, coils and transducers, then transistors and the 78xx regulator |
| PCB layout lab | One lab at `/labs/pcb` (plan 13, branch `feat/pcb-layout`, not yet merged). Three circuits (starter board, regulated power supply, LED flasher): place the parts, route by finger corner by corner, Check, and save a true scale print file once the board passes. No autorouter and no route suggestion. Linked from the Task 1 and Task 2 sheets. Records `simId: 'pcb'`; results reach the teacher in the JSON bundle only. 655 tests across 40 files, single file 1,878,095 bytes. The teacher's checks (circuit values, rule values against a real etch, etching wording, a first real print) are in CARRY-FORWARD |

## What is left

Nothing in the spec's build order that code can do. Every step of section 14
that is a code or configuration change is done; what is left below is action
the teacher takes, not a gap in the build.

What remains is the teacher's, and no agent can do it:

1. **Read the eight performance task sheets** in `src/content/tasks/`. Students
   carry these out on live mains appliances.
2. **Set `teacherReviewed` to `true`** on each module in `src/content/m1.ts` ..
   `m9.ts` once you have read it. It ships `false` on every module, and until
   you flip it to `true` the app correctly shows an unreviewed warning; that
   warning should stay exactly as long as you have not actually read the
   module.
3. ~~Deploy~~ **Done 2026-09-16.** Live at
   **https://janrennarle.github.io/epas-app/**, from the public repository
   https://github.com/JanrennArle/epas-app. The first deploy passed the tests
   and the offline check. The live site was checked in a browser: consent gate
   first, service worker in control, 20 files precached. **What is still
   yours:** work through `docs/OFFLINE-CHECK.md` on a real phone, which no
   script can do. Because the repository is public, the answer keys in
   `src/content/bank/` can be read by anyone who finds it. This was a
   deliberate choice made before publishing.
4. **Set a teacher PIN** on the device you will merge the class on. The
   `/teacher` screen asks for one the first time.
5. **Review the five Workbench appliances** in `src/content/workbench/` and
   set `teacherReviewed` to `true` on each once read. All five ship `false`,
   and the lab shows its own unreviewed warning until you do. Two points are
   waiting on you in `CARRY-FORWARD.md` under plan 11: the television
   backlight's diode-mode reading, and the control board's filter capacitor
   wording.
6. **Decide when plan 11 goes live.** It is merged locally only. Pushing
   `master` redeploys the site; the APK in `release/` needs rebuilding (raise
   `versionCode` first) before phone users see the Workbench.
7. **Confirm the multimeter's typical readings and jack layout against the class
   meters** (spec section 6.3 and `CARRY-FORWARD.md` under plan 12), then merge
   `feat/3d-multimeter` locally and decide when it goes live the same way as
   item 6.

## Resuming

Read `CLAUDE.md` first, then `CARRY-FORWARD.md`. Plan 12 was the last one, rebuilding the multimeter trainer as a second 3D lab alongside the Workbench. Stage 1 of the multimeter's own three-stage build is done; stages 2 (switches, coils and transducers) and 3 (transistors and the 78xx regulator) are the next plan queued, whenever one is written. Besides that, what remains is listed above under "What is left", and every item there is the teacher's to do, not an agent's. The twelve plans in this directory are the house pattern for what one looks like.

The one item in the project that no agent can resolve: every module ships `teacherReviewed: false`, and the app shows an unreviewed warning until the teacher sets it to `true`. M1 `lo3` contains a capacitor-discharge procedure describing a lethal hazard. That flag is the teacher's to flip.

Plan 8 made that more important, not less. The eight performance task sheets are procedures a student carries out on a live mains appliance, and they took three dedicated safety passes to settle: the first found three Blocking defects, the second two, the third one, and two of those were introduced by the fix for the one before. Every power and enclosure transition is now named in the step that makes it, and each sheet has been read against the module that teaches the same procedure. **Read all eight before your class does.** They are the part of this app that can hurt someone.
