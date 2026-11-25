# plan.md: building the redesign

Written 2026-11-13 by the planner (Fable 5.2), for Opus 5.5 and Sonnet 5.5 to build after 2026-11-16.

## How to run it: one session per phase

The teacher starts **eight sessions, one per phase (0 to 7)**, not one per task. Each is an Opus session
opened in the main checkout (not a worktree) with the phase prompt below. That session coordinates: it
hands every task to a fresh subagent using the task prompt further down, checks the result, and stops at
the end of the phase. A task still gets a clean context and the model it is marked with, and a safety
read is still done by something that did not write the module.

If a session is cut off (a usage limit, a closed window), start a new one with the same phase prompt. The
ticks in this file say where it stopped.

```
You are running one phase of the EPAS redesign as its coordinator. Phase: <PHASE NUMBER, for example 2>

Read CLAUDE.md, then docs/redesign/plan.md: the rules at the top, every task of your phase, and
"Handover notes". If you are not Opus, or docs/redesign/plan.md is missing, stop and say so.

Do the phase's unticked tasks in order, one at a time:
1. Give each task to a fresh subagent. Its prompt is the task kickoff prompt from plan.md with the task
   id filled in. Use the model the task is marked with (Sonnet or Opus).
2. Never run two tasks at once. They share one checkout.
3. A subagent's report is not proof. Before the next task, read its diff, run npm test and npx tsc -b
   yourself, and confirm the task is committed on redesign/coursera and ticked in plan.md.
4. If a task fails your check, send it back to a fresh subagent with exactly what you found. Do not
   patch it yourself beyond a one-line slip.
5. If a subagent could not reach the browser, do that task's browser check yourself with epas-dev at
   390 px and 1280 px, and write what you saw into Handover notes.
6. A safety read (6.1s to 6.9s) and a phase review always go to a fresh Opus subagent that did not
   write what it reads. Never skip or shorten one.
7. Do not check in with the teacher during the phase. Decide, and record the decision in Handover
   notes. The one exception: if CLAUDE.md and the plan disagree, CLAUDE.md wins, and you stop.
8. Stop when the phase's review task is ticked. Do not start the next phase. Never push. Never commit
   to master; only task 7.3 merges, locally.

Finish with a short report: the tasks done, what each check showed, what was sent back and why, and
anything the teacher must know.
```

## Task kickoff prompt (the coordinator gives this to each subagent, with the task id filled in)

```
You are building one task of the EPAS redesign. Task: <TASK ID, for example 2.2>

Read, in this order, and nothing else until you have: CLAUDE.md, then docs/redesign/plan.md (the rules
at the top, your task, and "Handover notes"), then every file your task lists under Read.

Rules:
1. Work on the branch redesign/coursera. If it does not exist, the task is 0.1. Never commit to master.
   Never push anything.
2. Do this one task only. Do not start the next one.
3. If your task is marked Opus and you are not Opus, stop and say so.
4. Write the tests your task lists first and watch them fail. Mutation-check every guard: put the
   defect in, see the test fail, take it out.
5. Do the task's browser check with the epas-dev launch config at 390 px and at 1280 px, and write down
   what you saw. A task with no browser check says so.
6. Before committing: npm test, npx tsc -b, and the checks your task names. Commit with a message that
   starts with the task id.
7. Then tick the task in plan.md and write under "Handover notes" anything the next session must know:
   a file that was not where the plan said, a decision you had to make, a check you could not do.
8. Do not edit: src/content/bank/*, any quiz array, any competency string, src/lib/diagnose.ts,
   src/lib/merge.ts, src/lib/export.ts, src/lib/assess.ts, src/lib/quiz.ts, or anything under
   src/interactives/ except where your task names the file. tests/content-freeze.test.ts must pass
   untouched at every commit.
9. If CLAUDE.md and this plan disagree, CLAUDE.md wins. Stop, and write the conflict into Handover
   notes. Do not check in for anything else; decide, and record the decision.
```

## Rules for every task

- **Files marked (find) were not opened by the planner.** The path is believed right from a directory
  listing or a grep. Open it and read it before changing it; if it is not there, find it and note it.
- **Models.** Sonnet builds what is contained. Opus builds anything where a mistake spreads: navigation,
  the consent gate, the store, the content model, anything near scoring or export, lesson content, and
  the review that ends every phase.
- **A phase review is a real task.** It reads the phase's whole diff against the specs, runs everything,
  drives the app in the browser, and fixes what it finds or sends it back with a note.
- **The exploit family applies to chrome.** Every new string a student can read before answering
  (outline rows, the Home "Next" box, item titles, section names, lab briefs, button labels) names the
  subject and never an answer. Every new list is checked for an order that follows an answer.
- **Three traps that have already cost this project a release each:**
  1. A route component that seeds state from its param in a `useState` initialiser while the router
     keeps it mounted. The player is exactly this shape. Key the item body by its id.
  2. A gate on one screen instead of in `Shell`. The lock on a lesson before the pre-test must be
     enforced by the player for a deep link, not only by hiding a row.
  3. A guard that passes against the defect it was written for. Mutation-check.
- **Theme.** There is one theme, Warm Paper, defined in `design-system.md`. Read its section 1 before
  styling anything: the look depends on what is left out, and its section 11 lists what must not creep
  back in (tinted tiles, bordered cards, side stripes, numbered circles, a coloured primary button, a
  label above a title, a progress bar, an icon per row).
- **The design review.** Every phase review that touches a screen runs the checklist in
  `design-system.md` section 14 against the running app at 390 px and 1280 px and writes the result
  into Handover notes. `mockups/components.html` shows every component in each state with its measured
  contrast; a builder who changes a token rebuilds the mockups and reads that table again.

Specs: `product.md`, `lessons.md`, `design-system.md`, `data.md`, `screens/*.md`, `decisions.md`.
Reference CSS: `mockups/_src/shared.css`. Mockups: `mockups/*.html`.

---

## Phase 0: branch, freeze, inventory

Nothing visible changes. This phase makes every later mistake loud.

### [x] 0.1 Branch and content freeze · Opus

- **Read:** `data.md` section 6.
- **Before anything:** run `git status`. The planner was told not to commit, so `docs/redesign/` may
  still be untracked. If it is, make it the first commit on the new branch, that folder only. Leave the
  two line-ending-only `android/*.gradle` changes, `.impeccable/` and `design-concepts/` out of every
  commit. If you are in a worktree and `docs/redesign/plan.md` is missing, stop and tell the teacher:
  the planning files are sitting uncommitted in the main checkout and no build session can see them.
- **Do:** create `redesign/coursera` from `master`. Write `tests/content-freeze.test.ts` pinning the six
  groups of hashes in `data.md` section 6 from the content as it is.
- **Files:** `tests/content-freeze.test.ts` (new); reads `src/content/m1.ts` .. `m9.ts`,
  `src/content/bank/index.ts` (find), `src/content/tasks/index.ts` (find), the survey items (find).
- **Tests first:** this task is the test. Mutation-check each group: one changed character in one
  option, one competency, one bank stem, one task brief, one survey text, one `interactive` config.
- **Browser check:** none.

### [x] 0.2 Characterise the test and quiz flows · Opus

- **Read:** `screens/test-runner.md`, `screens/player.md`.
- **Do:** write tests that describe today's behaviour and pass on today's code, so the restyle cannot
  change it silently.
- **Files:** `tests/test-runner.test.tsx` (new), `tests/quiz-flow.test.tsx` (new); reads
  `src/routes/Assessment.tsx` (find), `src/ui/Quiz.tsx` (find), `src/lib/store.ts`.
- **Tests first:** (a) sit a pre-test end to end; assert the recorded attempts (item ids, `context`,
  one shared `runId`, `correct`) and the score line; assert no "Correct" or "Not quite" text after
  submit. (b) the retake path, whatever it is today. (c) submit a formative quiz; assert its attempts
  and that `onFinish` leads to `markOutcomeComplete`. (d) an export built from a fixed store equals a
  stored snapshot (find whether `tests/export.test.ts` already does this; if so, do not duplicate).
- **Browser check:** none.

### [x] 0.3 Inventory of tokens and classes · Sonnet

- **Read:** `design-system.md` section 2.3 and 7.14.
- **Do:** write `docs/redesign/inventory.md`: every custom property and every class in `src/index.css`
  (find), and for each, which files under `src/interactives/`, `src/routes/` and `src/ui/` use it; every
  `prefers-color-scheme` block; every hard-coded colour inside `src/interactives/`. Flag any name that
  `design-system.md` 2.3 does not list. Record how each lab looks now at 390 px and 1280 px (a
  screenshot saved under `docs/redesign/baseline/` if the tools allow, otherwise three lines of
  description per lab).
- **Files:** `docs/redesign/inventory.md` (new). No code changes.
- **Tests first:** none.
- **Browser check:** open all eight kinds of lab on `master`'s look for the baseline.

### [x] 0.4 Phase 0 review · Opus

Confirm the freeze and characterisation tests fail when they should. Extend `design-system.md` 2.3 with
any token the inventory found. `npm test`, `npx tsc -b`.

---

## Phase 1: tokens and the base layer

The app turns light. Screens are still the old screens, wearing the new tokens.

### [x] 1.1 Tokens · Sonnet

- **Read:** `design-system.md` sections 1 to 6, `inventory.md`, `mockups/_src/shared.css`.
- **Do:** in `src/index.css` (find) set the Warm Paper tokens, the fixed tokens, the type scale,
  spacing, radii, shadows and motion tokens, and every legacy alias. Delete every
  `prefers-color-scheme` block outside `.instrument` and `.service`. There are two today: the `:root`
  one and the `.pcb` one (dark `--pcb-*` values); **delete both** (decided in 0.4: `.pcb` is not a
  third exempt scope, and `design-system.md` 13 drops the dark copper; keep the light `--pcb-*` values
  listed there). Set `color-scheme: light`.
  Delete the pegboard ground from `body`.
- **Files:** `src/index.css` (find); `tests/tokens.test.ts` (new).
- **Tests first:** `tests/tokens.test.ts` reads the CSS text: every legacy token in the inventory is
  defined; `--danger`, `--pass`, `--caution`, `--plate`, `--plate-ink` have the pinned values; no
  `prefers-color-scheme` outside the two scopes; no `@import` or `url(` that points off the bundle.
- **Browser check:** every route renders and is legible. The 3D multimeter and the 3D Workbench show
  their scenes on a white ground with the yellow highlight and red danger outline as before.

### [x] 1.2 Base components · Sonnet

- **Read:** `design-system.md` section 7, `inventory.md`.
- **Do:** add `.btn`, `.card`, `.chip`, `.scale`, the index (`.index-block`, `.index-row`), the callouts and the reading styles from
  `shared.css`. Restyle the legacy classes in place (7.14) so simulations match with no edit. Add
  `src/ui/kit/` with `Button`, `ButtonLink`, `Card`, `ProgressBar`, `Chip`, `Callout` and an
  `itemIcon(kind)` map. Keep `src/ui/board/Plate.tsx` (find) and `Tape.tsx` (find) exporting what they
  export now, rendering the new styles.
- **Files:** `src/index.css` (find), `src/ui/kit/*` (new), `src/ui/board/Plate.tsx` (find),
  `src/ui/board/Tape.tsx` (find).
- **Tests first:** none new (styling). `tests/tokens.test.ts` still passes.
- **Browser check:** buttons, chips and callouts inside the Workbench, the multimeter, the PCB lab and
  one activity use the new look. `.instrument` panels and Service Mode are unchanged against the
  baseline.

### [x] 1.3 Phase 1 review · Opus

- Compare every lab against the Phase 0 baseline at both widths. The only differences allowed: frame,
  buttons, chips, callouts, fonts of labels.
- **White on white:** check each Workbench appliance and the meter against the now white scene ground.
  If a light part loses its edge, give the canvas wrapper a scoped `--surface: var(--surface-2)` in CSS.
  Do not edit scene code.
- Check focus rings in `.instrument` (yellow) and `.service` (amber).
- Scroll a long reading and the Home list on a low-end Android phone, or with 6x CPU throttling. If
  the translucent bars cost frames, set `--bar` and `--bar-surface` to solid colours and drop the
  `backdrop-filter` (`design-system.md` section 6).
- `npm test`, `npx tsc -b`, `npm run verify:offline`.

---

## Phase 2: the model, the engine, the store

No screen changes. All Opus: every later phase stands on this.

### [x] 2.1 Types, and removing `teacherReviewed` · Opus

- **Read:** `data.md` section 2.
- **Do:** the type changes. Remove `teacherReviewed` from `Module`, the nine modules, the Workbench
  appliance type, the five appliance files, the test fixture, and delete both warnings.
- **Files:** `src/lib/types.ts`; `src/content/m1.ts` .. `m9.ts` (m2 to m9: find; one line each);
  `src/lib/workbench.ts` (find); `src/content/workbench/*.ts` (find, five files);
  `src/interactives/workbench/Workbench.tsx` (find, the block near line 300 only);
  `src/routes/ModuleOverview.tsx` (find, the block near line 39 only); `tests/workbench.test.ts` (find).
- **Tests first:** none new; `npx tsc -b` is the test. The freeze test must still pass.
- **Browser check:** a module page and the Workbench show no "unreviewed" warning and nothing else moved.

### [x] 2.2 The course engine · Opus

- **Read:** `data.md` section 3, `product.md` sections 2 and 4.
- **Do:** `src/lib/course.ts`, pure and total.
- **Files:** `src/lib/course.ts` (new), `tests/course.test.ts` (new); reads `src/lib/board.ts` (find)
  for the Start or Continue rule it replaces.
- **Tests first:** order of sections and items; legacy derivation (a lesson with zero, one and two
  `interactive` blocks; block order kept; ids stable); a new-format outcome; keys unique and routes well
  formed; task placement for all eight tasks by id; every row of the done and locked rules, including
  "done is never locked"; progress counts and `complete`; `nextItem` and `prevItem` at both ends and
  across sections; `firstOpenItem`; `continueTarget` in its four states; `estimateMinutes` and
  `proseWords` on fixed fixtures; an unknown key returns null, never throws.
- **Browser check:** none.

### [x] 2.3 Item progress in the store · Opus

- **Read:** `data.md` section 5, `CLAUDE.md` "The service worker".
- **Do:** `itemsDone?` on `ModuleProgress`, `markItemDone`, `itemsDone`. `SCHEMA_VERSION` stays 1.
- **Files:** `src/lib/store.ts`; `tests/store-items.test.ts` (new); `tests/export.test.ts` (find, one
  added test).
- **Tests first:** round trip; idempotent with the first timestamp kept; a store without the field loads
  unchanged; a damaged field (`null`, an array, a number, non-string values) yields `{}` and does not
  throw; marking an item creates the module's progress when absent without touching
  `completedOutcomes`; `SCHEMA_VERSION` is 1; the bundle and the CSV row from a store with `itemsDone`
  equal those without it.
- **Browser check:** none.

### [x] 2.4 The content guard · Opus

- **Read:** `data.md` section 7, `lessons.md` section 5.
- **Do:** `tests/course-content.test.ts` in transition mode (an outcome may still have `lessons`).
- **Files:** `tests/course-content.test.ts` (new), `tests/fixtures/course/` (new: one good outcome,
  from `lessons.md` section 6, and one bad fixture per rule).
- **Tests first:** this task is the test. Every rule gets a bad fixture that fails it. Mutation-check
  the answer-surface rule with a title that contains a keyed option, and with the word-boundary case.
- **Browser check:** none.

### [x] 2.5 Phase 2 review · Opus

Read the engine against `product.md` and `data.md` line by line. Confirm nothing in `src/lib/` other
than `store.ts` touches `localStorage`. `npm test`, `npx tsc -b`.

---

## Phase 3: shell and navigation

### [x] 3.1 The shell · Opus

- **Read:** `screens/shell.md`, `design-system.md` 7.1 and 7.2.
- **Do:** the four chrome modes, the tabs, the bottom tab bar, the skip link. The consent gate keeps
  covering every route.
- **Files:** `src/ui/Shell.tsx` (find), `src/index.css` (find), `tests/shell.test.tsx` (new).
- **Tests first:** the gate test over the eight paths in `shell.md`, mutation-checked.
- **Browser check:** as `shell.md`.

### [x] 3.2 Routes · Opus

- **Read:** `product.md` section 3, `data.md` section 3 (keys and routes).
- **Do:** add the player routes and the outcome redirect, each wrapped in `Shell`. The test path is
  unchanged. The player may be a placeholder until 4.1.
- **Files:** `src/App.tsx` (find), `src/lib/updates.ts` only if a test demands it,
  `tests/updates.test.ts` (find).
- **Tests first:** `mayPrompt` is true on the new reading, lab, quiz and task paths and still false on
  the test path with and without a trailing slash and on consent.
- **Browser check:** every old URL still lands somewhere sensible: `#/m/m1/lo/lo1` redirects to an item.

### [x] 3.3 Home · Sonnet

- **Read:** `screens/home.md`, `mockups/home.html`.
- **Files:** `src/routes/Home.tsx` (new), `src/App.tsx` (find, one line), `src/index.css` (find).
- **Tests first:** none beyond 2.2's `continueTarget` tests; add any state the screen needs that the
  engine does not yet return, in the engine, with a test.
- **Browser check:** as `home.md`.

### [x] 3.4 Module page · Sonnet

- **Read:** `screens/module.md`, `mockups/module.html`.
- **Files:** `src/routes/ModuleOverview.tsx` (find), `src/ui/outline/OutlineRows.tsx` (new; the row
  list the side outline will reuse), `src/index.css` (find).
- **Tests first:** the competency-line rule in `tests/course-content.test.ts`.
- **Browser check:** as `module.md`.

### [x] 3.5 Phase 3 review, and deleting the board · Opus

Delete `src/routes/ModuleMap.tsx` (find), `src/ui/board/ToolBoard.tsx` (find), `src/lib/board.ts` (find)
and its tests (find), once nothing imports them; keep `src/ui/board/tools.ts` (find), which maps modules
to icons. Run the gate test. Drive every tab and every module at both widths.
`npm test`, `npx tsc -b`, `npm run verify:offline`.

---

## Phase 4: the player

### [x] 4.1 The player frame · Opus

- **Read:** `screens/player.md`, `design-system.md` 7.3 to 7.5, `mockups/player-reading.html`.
- **Do:** the layout, the outline, the drawer, the next-item bar, the lock card, focus and scroll on
  item change. Item bodies may be stubs until 4.2 to 4.6.
- **Files:** `src/routes/Player.tsx` (new), `src/ui/outline/Outline.tsx` (new),
  `src/ui/outline/OutlineRows.tsx`, `src/ui/player/NextBar.tsx` (new), `src/index.css` (find),
  `tests/player.test.tsx` (new); `src/routes/LessonReader.tsx` (find) is deleted.
- **Tests first:** the three groups in `player.md` "Done when": param change (mutation-checked), locked
  deep link, next on a reading writes only `itemsDone`.
- **Browser check:** as `player.md`, the frame parts.

### [x] 4.2 The reading body · Sonnet

- **Read:** `lessons.md` section 3, `design-system.md` 7.8, 7.9 and 9.
- **Do:** `BlockRenderer` learns `heading`, `example`, `diagram`, `terms` and the `steps` title; the
  reading renders `learn` and `summary`; a legacy lesson renders without them. Add the empty diagram
  registry.
- **Files:** `src/ui/blocks/BlockRenderer.tsx` (find), `src/ui/player/ReadingBody.tsx` (new),
  `src/content/diagrams/index.ts` (new), `src/index.css` (find).
- **Tests first:** `tests/reading-body.test.tsx` (new): each block kind renders its text; the safety
  block has `role="note"`; headings are real `h2`; a legacy lesson shows no empty "What you'll learn"
  box.
- **Browser check:** paste the `lessons.md` sample into `m1.ts` locally for the check **and do not
  commit it** (Module 1 is rewritten in 6.1). Compare against `mockups/player-reading.html`.

### [x] 4.3 The lab item and the frame · Opus

- **Read:** `design-system.md` 7.13, `screens/player.md`, `docs/superpowers/plans/CARRY-FORWARD.md`
  (find) for the traps about `simId` and success encoding.
- **Do:** `LabFrame` and the lab item body; full screen as a class on the mounted frame.
- **Files:** `src/ui/player/LabFrame.tsx` (new), `src/ui/player/LabBody.tsx` (new),
  `src/interactives/registry.ts` (find, read only), `src/index.css` (find), and, for the white-on-white
  fix only (Handover notes, 1.3), `src/interactives/workbench/Scene3D.tsx` and
  `src/interactives/meter/Scene3D.tsx`: the line that reads the theme tokens moves from
  `document.documentElement` to the canvas's parent element, and nothing else in either file changes.
- **Tests first:** in `tests/player.test.tsx`: the lab component receives the `simId`, `config` and
  `moduleId` of the pinned list; toggling full screen does not remount it (a mount counter).
- **Browser check:** a multimeter lab, a Service Mode scenario and a match activity from their lesson
  items; full screen and back mid-run; the `SimRecord` written has the same `moduleId` and evidence
  shape as on `master`.

### [x] 4.4 The practice quiz item · Opus

- **Read:** `design-system.md` 7.10, `mockups/player-quiz.html`.
- **Do:** restyle `Quiz.tsx`. No change to what is revealed, graded, recorded or when.
- **Files:** `src/ui/Quiz.tsx` (find), `src/ui/player/QuizBody.tsx` (new), `src/index.css` (find).
- **Tests first:** `tests/quiz-flow.test.tsx` from 0.2 passes unchanged; `tests/quiz-keys.test.ts`
  (find) unchanged.
- **Browser check:** all three item kinds; a wrong answer is amber with words, never red; the order
  item's pool is shuffled on each mount, as today.

### [x] 4.5 Test mode · Opus

- **Read:** `screens/test-runner.md`, `design-system.md` 7.11, `mockups/test.html`.
- **Files:** `src/routes/Assessment.tsx` (find), `src/index.css` (find).
- **Tests first:** `tests/test-runner.test.tsx` from 0.2 passes unchanged; add the post-test lock and
  the unfinished-items warning.
- **Browser check:** as `test-runner.md`.

### [x] 4.6 The bench task item · Sonnet

- **Read:** `screens/task-sheet.md`.
- **Files:** `src/routes/TaskSheet.tsx` (find), `src/App.tsx` (find), `tests/task-sheet.test.tsx` (find).
- **Tests first:** extend the existing suite to the player route.
- **Browser check:** as `task-sheet.md`.

### [x] 4.7 Phase 4 review · Opus

Walk Module 1 from a fresh store to a submitted post-test on a 390 px viewport, then again at 1280 px
with the keyboard only. Hunt the exploit family across the outline, the Next box and every label.
Check the export from that run against `tests/export.test.ts`'s expectations.
`npm test`, `npx tsc -b`, `npm run verify:offline`.

---

## Phase 5: the remaining screens

### [x] 5.1 Labs gallery and lab full screen · Sonnet
Read `screens/labs-gallery.md`, `mockups/labs.html`. Files: `src/routes/Labs.tsx` (find),
`src/content/labs.ts` (find, read only). Tests: `tests/registry.test.tsx` (find) unchanged. Browser: as
the spec.

### [x] 5.2 Progress · Opus
Read `screens/progress.md`. Files: `src/routes/Progress.tsx` (find). Tests: `tests/export.test.ts` and
`tests/merge.test.ts` (find) unchanged. Browser: as the spec, including the byte comparison.

### [x] 5.3 Evaluate · Sonnet
Read `screens/evaluate.md`. Files: `src/routes/Evaluate.tsx` (find). Tests: `tests/survey.test.ts`
(find) unchanged. Browser: as the spec.

### [x] 5.4 Teacher and Consent · Opus
Read `screens/teacher.md`, `screens/consent.md`. Files: `src/routes/Teacher.tsx` (find),
`src/routes/Consent.tsx` (find). Tests: unchanged, plus the gate test. Browser: as the specs, including
the byte comparison of the merged CSV and the declined-student path.

### [x] 5.5 Update prompt and not-found · Sonnet
Files: `src/ui/UpdatePrompt.tsx` (find), `src/App.tsx` (find). Tests: `tests/update-prompt.test.tsx`
(find) unchanged. Browser: the not-found card; the update bar per `docs/OFFLINE-CHECK.md` (find).

### [x] 5.6 Phase 5 review · Opus
Every screen against its spec at both widths. `npm test`, `npx tsc -b`, `npm run verify:offline`,
`npm run build:file` and open `release/EPAS-Grade-12.html` from the file system, `npm run build:apk`
(web bundle and sync only; do not commit the two line-ending-only Gradle changes).

---

## Phase 6: rewriting the lessons

One module per task, each followed by a safety read in a **different session**. Both Opus. The writing
task follows `lessons.md` section 5 "Process for each module"; the sample is `lessons.md` section 6.

For every write task:
- **Read:** `lessons.md` whole, the module file, the module's bank file, any task sheet that lists the
  module, and the lab notes in `CLAUDE.md` for any lab the module uses.
- **Files:** `src/content/mN.ts`, `src/content/diagrams/*` (new, only where a diagram earns its place).
- **Tests first:** none new; `tests/course-content.test.ts` and `tests/content-freeze.test.ts` are the
  tests, and the freeze test proves no quiz item moved.
- **Browser check:** read every new item at 390 px; run each lab from its item; take the practice quiz.

For every safety read:
- **Read:** `lessons.md` section 5, the rewritten module, the module as it was on `master`
  (`git show master:src/content/mN.ts`).
- **Do:** list every old safety sentence and power transition and find each in the new text; trace the
  power state of every `steps` block and every worked example step by step; check no safety block bans
  a measurement the outcome, its quiz keys or a task rubric requires; check permissions are positive
  lists; answer each quiz item from the new text alone; check no title or `learn` line gives a key
  away; check no bank case is reused. Fix what is found. Write
  `docs/redesign/safety-reads/mN.md`: what was checked, what was changed, and "none" where nothing was.
- **Browser check:** none.

| Task | Module | Outcomes | Labs it carries | Watch for |
|---|---|---|---|---|
| [x] 6.1 write, [x] 6.1s read | M1 | 3 (`lo3` is the sample: paste it) | multimeter x2 | The sample is approved (A3): paste it unchanged |
| [x] 6.2 write, [x] 6.2s read | M2 | 4 | psu | Tasks 1 and 2 land here; the PCB lab's toner sheet note in m2 must survive. Rename lo2's "Heat the joint, not the solder": it gives away the m2-c2 key on both forms (3.5) |
| [x] 6.3, [x] 6.3s | M3 | 2 | troubleshoot | Motor appliances: stored energy and moving parts |
| [x] 6.4, [x] 6.4s | M4 | 5 | troubleshoot x2, match or hotspot | The live measurement this module teaches; `CLAUDE.md` names the m4 safety defect. Judge lo1's "How a heating appliance protects itself" against the bank (3.5) |
| [x] 6.5, [x] 6.5s | M5 | 2 | troubleshoot, activity | m5's powered reading and its quiz key (`CLAUDE.md`) |
| [x] 6.6, [x] 6.6s | M6 | 2 | activity | |
| [x] 6.7, [x] 6.7s | M7 | 2 | troubleshoot | |
| [x] 6.8, [x] 6.8s | M8 | 2 | troubleshoot, activity | The powered comparisons m8 is built on (`CLAUDE.md`) |
| [x] 6.9, [x] 6.9s | M9 | 6 | troubleshoot x2, activities | `m9-lo2-q3`, `m9-lo4-q3`, `m9-lo6-q3` are the house pattern for power transitions. Two sessions if needed: lo1 to lo3, then lo4 to lo6. Rename lo6's "Testing by changing what it senses" (gives away b-m9-c5-b); judge lo3's "How a board keeps the mains away from the logic" (3.5) |

### [x] 6.10 Remove the legacy path · Opus
Delete `Lesson`, `lessons?`, the `interactive` block kind and the derivation in `course.ts`; make
`items` required; tighten the guard. Files: `src/lib/types.ts`, `src/lib/course.ts`,
`src/ui/blocks/BlockRenderer.tsx` (find), `tests/course.test.ts`, `tests/course-content.test.ts`,
`tests/activities.test.ts` (find; it resolves `simId` references and must now walk lab items).
Browser: one item of each kind in three modules.

### [x] 6.11 Phase 6 review · Opus
Confirm nine safety-read files exist and each names its checks. Re-run the exploit-family hunt over all
28 section names, every reading and lab title and every `learn` line, against all 84 formative keys and
all 56 bank keys, by hand as well as by guard. `npm test`, `npx tsc -b`. Also (6.1s): change the Free
look part in `src/interactives/meter/MeterLab.tsx` (`FREE_SAMPLE`, now 4.7 kilohms, yellow violet red
gold, which is practice item `m1-lo2-q1`'s case) to a value no m1 item, bank item or reading uses; that
one constant only, nothing else in the file. Free look records nothing, so no `SimRecord` changes.
Also (6.3s): in `src/content/scenarios/fan.ts`, test point `tp-plug` teaches a physically wrong and
unsafe reading (0.6 ohm across the supply pins of a healthy fan, which on a real fan means a short).
Change only its `action` and its `'*'` reading to the per-conductor cord test m3 now teaches; keep its
`id`, its position, its `implicates` and its `cord` reading, so `requiredTests` and every score are
unchanged. Prove it with the existing scenario suites and a score comparison over every answer order.
Read every other scenario's readings the same way while there, and record any other you find.
Also (6.7s): `src/content/m6.ts` lo2 r2 steps 7 and 8 test devices with the sounders isolated and nobody
named at the panel. Carry m7 r2 step 1's rule into m6 (someone the teacher names stays at the panel until
the sounders are restored, and treats any alarm nobody made on purpose as a real fire), and record it in
`docs/redesign/safety-reads/m6.md` as an addendum.

---

## Phase 7: finishing

### [x] 7.1 Remove what is dead · Sonnet
Delete the unused CSS (`.tape*`, `.board`, `.lamp`, `.slot`, `.rack`, `.lesson-rail`), the unused
theme's leftovers, `Tape.tsx` if nothing imports it, and the Barlow Condensed dependency and its imports
(`package.json`, find the import site). Keep every legacy token a simulation reads. Tests:
`tests/tokens.test.ts`. Browser: every lab once. `npm run verify:offline`.

### [x] 7.2 Documents · Sonnet
Replace `docs/DESIGN.md` with `design-system.md` (sections 10 to 12 of the old file carried over as
`design-system.md` section 13 says; the chosen theme only). Update `docs/PRODUCT.md` (the safety
constraint now reads that every rewritten procedure had a recorded safety read; the app no longer
declares a review status), `CLAUDE.md` (the engine table: `course.ts` in, `board.ts` out; the styling
paragraph; the content-model paragraph; the new guards; `lessons.md` rules 8 to 11 under Authoring
rules), `docs/superpowers/plans/STATUS.md` (find), `CARRY-FORWARD.md` (find) and
`docs/RESEARCH-CONTEXT.md` (item 7, "Content review status", still says every module shows the
unreviewed banner that 2.1 removed). No code.

### [x] 7.3 Final review, then merge locally · Opus
- The whole diff of `redesign/coursera` against `master`, read against every spec.
- A full exploit-family hunt, looking for an eleventh member on the new surfaces.
- `npm test`, `npx tsc -b`, `npm run verify:offline`, `npm run build:file`, `npm run build:apk`.
- `docs/OFFLINE-CHECK.md` (find) on a real phone if one is available; say so if it was not done.
- Confirm the freeze test never changed: `git log --follow tests/content-freeze.test.ts` shows 0.1 only.
- Merge `redesign/coursera` into `master` locally. **Do not push.** Pushing `master` redeploys the live
  site; that is the teacher's call, and it must happen before the first class sits a pre-test (R1).
  Before an Android release, raise `versionCode` (`docs/INSTALL-OFFLINE.md`).

---

## Handover notes

(Each build session adds to this list. Newest last.)

- 2026-11-13, planner: the planner opened only `src/lib/types.ts`, `src/content/m1.ts`,
  `src/content/bank/m1.ts`, `src/lib/updates.ts`, the type declarations of `src/lib/store.ts`, and grep
  results from `Assessment.tsx`, `Quiz.tsx`, `App.tsx`, `MeterLab.tsx`, `BlockRenderer.tsx` and
  `meter.ts`. Known from those: both the test and the quiz are one page with one submit; the test shows
  a score after submit; the quiz button says "Check answers" then "Mark this outcome complete"; the
  multimeter preset `identify` shows Free look alone and `test` a graded run of five parts;
  `BlockRenderer` prints `md` as plain text.
- The mockup card copy on `mockups/labs.html` is a stand-in. The app's cards come from the registry.
- `mockups/_src/build.mjs` rebuilds the mockups: `node docs/redesign/mockups/_src/build.mjs`.
- 2026-11-13, planner, later: the teacher chose Warm Paper and asked for an Apple-like premium feel.
  `design-system.md` and `mockups/_src/shared.css` were rewritten for that; the Clear Blue and Graphite
  token sets no longer exist. Task 1.3 must check the translucent bars for scroll jank on a low-end
  Android phone and make them solid if there is any (`design-system.md` section 6).
- 2026-11-13, task 0.1 (Opus 5.5): `redesign/coursera` created from `master` at `e48d8c8`. The first
  commit holds the untracked `docs/redesign/` files only (`context.md`, `fable-kickoff.md` and the
  reference image were already on `master`). The two `android/*.gradle` changes, `.impeccable/` and
  `design-concepts/` are still uncommitted in the checkout; keep them out.
- 0.1, files: the survey items are `SURVEY` in `src/content/survey.ts`; the bank is `BANK` in
  `src/content/bank/index.ts`; the tasks are `TASKS` in `src/content/tasks/index.ts`; the modules are
  `MODULES` in `src/content/index.ts`. All where the plan guessed.
- 0.1, decisions in `tests/content-freeze.test.ts`, so later tasks know what it will and will not let
  through:
  - **Lab group reads both shapes.** It collects `interactive` blocks from `lessons[].blocks` and `lab`
    items from `items`, reading the modules as untyped data, so it still compiles after 6.10 deletes
    `Lesson`, `lessons` and the `interactive` kind. A lab moved into the `items` shape with the same
    `simId` and `config` passes (checked); a changed or dropped one fails.
  - **Within one outcome the labs are sorted** by canonical JSON before hashing, so a rewrite may put a
    lab at a different place in its outcome. It may not move a lab to another outcome. `config`
    absent and `config: undefined` hash the same (as `null`).
  - **There are 18 embedded labs today** (m1 2, m2 1, m3 1, m4 4, m5 2, m6 1, m7 1, m8 2, m9 4); the
    test asserts that count. Outcome titles, lesson prose, module titles, `week`, `tint` and
    `teacherReviewed` are **not** pinned, so 2.1 and Phase 6 pass. The task sheets pin id, kind, title,
    brief, modules, safety, steps and rubric only; a task's `lab` field is not pinned.
  - The competencies group pins module ids, outcome ids in order, and `competencies`. The quiz group
    pins each module's `quiz` arrays whole, in outcome order, so the competency string on each quiz
    item is pinned there.
- 0.1, mutation checks done, each failing exactly its own group: a character in an m1 quiz option, an
  m3 competency, an m5 bank stem, the t4 brief, the `rl1` survey text, the m1 lo3 `config` and its
  `simId`. Passing as they should: an m1 prose edit, and the m1 lo3 lab moved into an `items` array.
- 0.1, **a failure that was there before this task:** `tests/analog-face.test.tsx` "prints the same
  scales for every item" times out at 5000 ms when the whole suite runs in parallel on this machine,
  and passes alone (`npx vitest run tests/analog-face.test.tsx`). It fails the same way with the freeze
  test removed, so it is not caused by 0.1. `npm test` therefore shows 1 failure out of 682. Not fixed
  here (out of scope); a later task may give that test a longer timeout. `npx tsc -b` is clean.
- 0.1 had no browser check.
- 2026-11-13, planner, after 0.1: **a third design pass** (R40 to R47), made at the teacher's request
  while the branch was at 0.1. It changed only files under `docs/redesign/`: `design-system.md`
  (sections 1, 3 to 7, 11, 12 and a new section 14), `mockups/` (all pages rebuilt, plus a new
  `components.html`), the Home, module, Labs, test and Progress specs, `decisions.md` and this file.
  What changed for a builder: no label sits above a title; Home, the module page and Labs split into
  two columns from 1024 px; every progress bar is now the tick scale (`.scale`, `design-system.md`
  7.12); module rows are numbered and carry no icon; the reading column is 576px. The mockups as the
  teacher first approved them are in commit `bfb48e0`.
- The planner does not commit. **If `git status` shows changes under `docs/redesign/` that your task
  did not make, commit them first, on their own, as "plan: third design pass", before you start.** Do
  not fold them into a task's commit. The teacher approved this pass on 2026-11-13 (A10 in
  `decisions.md`), so no phase waits on it.
- 2026-11-14, task 0.2 (Opus 5.5): files were where the plan said (`src/routes/Assessment.tsx`,
  `src/ui/Quiz.tsx`). `Quiz` is rendered only by `src/routes/LessonReader.tsx`, whose `onFinish` calls
  `markOutcomeComplete` and then navigates to `/m/:moduleId`.
- 0.2, what today's code does, now pinned (read these before 4.4 and 4.5):
  - **Test route.** One page, `Question n` legends, four radios each, Submit labelled "Answer all n to
    submit" and disabled until every item is answered. Submit writes one attempt per bank item in bank
    order, all sharing one `runId` and one `at`, and changes no other store field. After submit: `h1`
    "Pre-test complete" / "Post-test complete", the `role="status"` line "You answered k of n
    correctly.", the pre-test's "The answers are not shown..." sentence or the post-test's gain sentence
    ("Comparing this with your pre-test, g of the m competencies moved from wrong to right.", "none of
    the m" when g is 0, or "There is no pre-test on this module to compare this with."), and a back
    link. No stem, option, radio or `--pass`/`--caution`/`--danger` style survives submit.
  - **Retake path.** A taken test can be sat again. It shows "You have taken this before. Submitting
    again replaces your earlier result.", starts blank, and appends a new run; both runs stay in the
    store and `attemptsFor` returns the newest only.
  - **Post-test with no pre-test mounts the questions today.** `test-runner.md` replaces that with a
    locked card. The test pinning today's behaviour is labelled in `tests/test-runner.test.tsx`; task
    4.5 should rewrite that one test to the locked card, deliberately, not delete it.
  - **Quiz.** "Check answers" disabled until all answered; submit writes one `formative` attempt per
    item under one run and does **not** complete the outcome; feedback shows the chosen option's
    rationale ("Not quite. " before a wrong one), "The correct order is: ..." for an order item, the
    keyed option outlined in `var(--pass)`, radios disabled, order pool and "Start over" gone, and "You
    scored k out of n."; "Mark this outcome complete" completes the outcome, writes no attempt, and
    leaves for the module page. The quiz suite uses m2 lo1 because it embeds no simulation. If 4.4
    changes the feedback colour or wording on purpose, update those assertions in the same commit and
    say so.
- 0.2, decision: **(d) was not already covered.** `tests/export.test.ts` tests each rule but holds no
  whole-output snapshot, so a third file was added: `tests/export-snapshot.test.ts`, with its stores and
  pipeline in `tests/fixtures/characterise/export-store.ts` (no tests in it) and the captured output in
  `tests/fixtures/characterise/export.json` (captured from `aef242c`). It covers the student bundle (PCB
  boards left out), the student CSV, the teacher class table through `parseBundle`, `groupByStudent` and
  `includedStudents` (a declined student left out), the codebook and the rubric sheet. Nothing
  regenerates the JSON; a deliberate export change must rewrite it by hand and read the diff.
- 0.2, mutation checks, each restored and `src/` clean afterwards (`git status`): Assessment: `runId`
  per item (4 failed), key removed from `AssessmentForm` (1), a `var(--pass)` span after submit (1), a
  "Correct" word after submit (1, see next note), "Correct" inside the score line (1), retake line
  removed (1), `correct` inverted (3), `competencyGains` arguments swapped (2), Submit never disabled
  (1), stems kept after submit (1), pre-test context set to `formative` (4). Quiz: `onFinish` not
  calling `markOutcomeComplete` (1), context `pretest` (1), `runId` per item (1), "Not quite." dropped
  (1), radios left enabled (1), submit also calling `onFinish` (4), pass outline on the chosen option
  instead of the key (1). Export: bundle keeps `pcb` (1), `includedStudents` returning everyone (1),
  pre and post columns swapped (2), formative-correct count replaced by the total (2).
- 0.2, **a guard that passed against its defect, caught and fixed:** the no-feedback check first read
  `document.body.textContent`, which glues neighbouring elements ("completeCorrect"), so a span saying
  "Correct" after the heading passed. It now reads text nodes one per line.
- 0.2: `npm test` 704 of 704 passed on this run (the `analog-face` timeout did not occur this time; it
  is still intermittent). `npx tsc -b` clean. No browser check (the task has none).
- 2026-11-14, task 0.3 (Sonnet 5.5): wrote `docs/redesign/inventory.md` and saved 24 baseline screenshots to
  `docs/redesign/baseline/` (the browser tool's captures were copyable from its result folder). No code
  changed. `src/index.css` is where the plan said (557 lines).
- 0.3, findings task 0.4 and 1.1 must act on: **19 token names are missing from `design-system.md` 2.3**:
  `--tape`, `--tape-ink`, `--steel-hi` (global, die with `.tape` and the board); ten `.service`-scoped
  (`--night`, `--deep`, `--dusk`, `--teal`, `--amber`, `--sunset`, `--white`, `--grey`, `--phosphor`,
  `--sv-danger`); six `.pcb`-scoped (`--pcb-board`, `--pcb-edge`, `--pcb-copper`, `--pcb-silk`, `--pcb-hole`,
  `--pcb-rat`). The scoped ones belong in section 10 or 13, not the 2.3 table. Proposed values are in
  inventory section 1.
- 0.3, **a conflict for 1.1:** the plan says delete every `prefers-color-scheme` block outside `.instrument` and
  `.service`, but `src/index.css` has a second one on `.pcb` (lines 484 to 493, dark `--pcb-*` values). The
  test in 1.1 would fail on it. Suggested: delete it with the root one. Also `--fill` (inline on `.slot`,
  board only) collides in name with the new `--fill` token; harmless, and the board goes in 3.5.
- 0.3, two `matchMedia('(prefers-color-scheme: dark)')` listeners exist in TS (`meter/Scene3D.tsx`,
  `workbench/Scene3D.tsx`). They only re-read tokens, so they are harmless once the tokens stop changing with
  the scheme; `src/interactives/` is not edited.
- 0.3, the app has a **real dark theme today**, and the dev browser's default is dark, so a screenshot taken
  without forcing the scheme is dark. Baselines are 390 px light and dark, 1280 px light only (800 x 500 frame:
  the top of each page). The multimeter's other three modes, the Workbench's other appliances and modes were
  not opened. Class "used by" lists come from `className` text only; four of the five classes with no hit
  (`.callout--note`, `.tape-heading--*`) are probably built by concatenation, only `.tile` is truly unused.
- 0.3, 273 hard-coded colour literals under `src/interactives/` (list in inventory section 5). The plan's 1.3
  "white on white" check should look at near-white object colours (`#EEEEE6`, `#F3F2EC`, `0xeef1f3`,
  `0xf2f5f4`) against the new white scene ground. `.instrument` is used by `PowerSupplySim.tsx` only.
- 0.3 had no tests; `npm test` and `npx tsc -b` run before the commit (see the commit report).
- 2026-11-14, task 0.4 (Opus 5.5), the Phase 0 review. Read the whole phase diff (`e48d8c8..HEAD`:
  the freeze test, the three characterisation suites and their fixtures, `inventory.md`, this file) and
  the 24 baseline images against `data.md` 6, `test-runner.md`, `player.md` and `design-system.md` 2.3,
  7.14, 10 and 13. Re-checked the inventory's token count independently (53 defined custom properties;
  the six names read but not defined are the inline board ones it lists). No browser check (none listed).
- 0.4, freeze test: mutations chosen apart from 0.1's, each failing exactly its own group: bank m8
  `answer` 2 to 1 (bank); m6 order item two steps swapped (m6 quiz); one character in an m9 rationale
  (m9 quiz); one m8 competency string (competencies); t2 rubric points 5 to 4 and t7 `modules` (tasks);
  survey `fs3` category (survey); m9 troubleshoot `scenario` config, two m9 labs swapped between
  outcomes, and a duplicated m6 lab block (labs; the duplicate also fails the count). Control: an m9
  prose edit passes. `tests/content-freeze.test.ts` was not edited. **Holes found, recorded not fixed**
  (the file must keep a one-commit history): (1) it pins content, not the code that serves it: `bankFor`
  could serve form A for the post-test with every hash green (the test-runner suite does catch that one:
  it fails on the served ids); (2) an `interactive` block put inside a new `ReadingItem`'s `blocks` is
  not collected, so an *added* lab there would pass; `course-content.test.ts` (data.md 7, "no
  `interactive` block") is what must hold it, so the builder of that file must mutation-check exactly
  this case; (3) a `LabItem`'s `id`, `title` and `brief` are not pinned, by design.
- 0.4, characterisation mutations (every one restored; `git status` showed `src/` clean after each run).
  `test-runner`: score line shows total (1 failed), attempts in reverse bank order (2), gain counted from
  `post === true` (1), retake checks the wrong context (1), no-answers sentence on the post-test (1),
  post-test served form A (2), `at` stamped per item (1), Submit enabled after one answer (1), and the
  `written` ref removed: **survived**. `quiz-flow`: rationale of the key instead of the chosen option
  (1), score shows total (2), "Check answers" enabled after one answer (1); **survived**: order pool
  drawn in key order, pool drawn reversed, every feedback line in the pass colour, true/false keyed
  outline inverted. `export-snapshot`: formula guard dropped (2), CSV rows joined with LF (3),
  `newestRun` keeping the first run (2), a codebook line reworded (1), bundle also dropping `tasks` (2).
  `agreed: every` to `some` in `merge.ts` survives both the snapshot and `merge.test.ts`, but it is an
  equivalent mutant (`includedStudents` also requires `!conflicted`), not a gap.
- 0.4, **defects found in 0.2 and fixed**, all by adding tests (no `src/` change):
  - `tests/test-runner.test.tsx`: "writes a sitting once even when Submit is clicked twice in one tick"
    (two `click()`s inside one `act`). Kills the `written`-ref mutation.
  - `tests/quiz-flow.test.tsx`: the order pool is neither the key order nor its reverse, before and after
    "Start over" (kills identity, reverse, and a reset in key order; this is an exploit-family guard the
    restyle of 4.4 must keep); wrong feedback is `var(--caution)`, right is `var(--pass)`, never
    `--danger`; and a new block on m2 lo2 for the true/false branch (recorded `correct` both ways,
    "Not quite." only when wrong, keyed label outlined, radios locked). Each mutation-checked (all killed,
    including passing `!v` to the response). If 4.4 restyles the feedback colour by class instead of an
    inline `var(...)`, rewrite those two assertions in the same commit, deliberately.
- 0.4, **a limit of the export snapshot, for Phase 5**: `tests/fixtures/characterise/export-store.ts`
  re-implements the screens' glue (`forExport` in `Teacher.tsx`, the CSV call in `Progress.tsx`) rather
  than calling it, so a change to that glue in the Progress or Teacher rebuild passes the snapshot.
  CLAUDE.md says consent has broken in the glue three times. Whoever rebuilds those screens must either
  move `forExport` into a `src/lib/` engine the fixture imports, or drive the Teacher screen in the
  browser with a declined and an agreed file and read the class table.
- 0.4, `design-system.md`: 2.3 gains `--tape` (`var(--ink)`), `--tape-ink` (`var(--surface)`) and
  `--steel-hi` (`var(--ink-3)`), plus a paragraph on what the inventory found and that the inline board
  names (`--span`, `--lx`, `--ly`, `--ty`, `--i`, `--fill`) get no `:root` value. The ten `.service`
  tokens (and `.service`/`.instrument` overrides of `--paint`/`--chrome`) are tabled in section 10, the six
  `.pcb` light values in section 13, values unchanged from `master`. No token value changed, so the
  mockups were not rebuilt.
- 0.4, **the `.pcb` dark block: delete it in 1.1.** Written into 1.1's text. `design-system.md` 13 already
  drops the dark copper with dark mode, and CLAUDE.md names only `.instrument` and `.service` as scopes
  that break the world and says nothing about PCB dark mode, so there is no conflict. 1.1's tokens test
  therefore needs no `.pcb` exemption.
- 0.4, **baseline judgement: good enough at 390 px, not at 1280 px.** The 390 shots show each lab's top
  and its first controls in both schemes. The 1280 shots are an 800 x 500 top-of-page frame: they miss
  the PSU panel's lower half, Service Mode's whole control area (the 900 px two-column grid and the red
  "Before you test" window), the multimeter's LCD and control list, and the PCB tray and Board check card,
  which are exactly what 1.2 and 1.3 must call "unchanged". **Task 1.3 must capture its own 1280 "before"
  frames**, full page or scrolled, light scheme forced, from `src/` as it is at `e48d8c8` (identical to
  this branch until 1.1): `git worktree add ../epas-before e48d8c8`, link or install its
  `node_modules`, and run `npx vite --port 5174` there through a second `.claude/launch.json` entry
  (never Bash for the server), then remove the worktree. Compare those against the after frames side by
  side. Also open the multimeter's Test the parts and Read the analog meter modes, which no baseline shows.
- 0.4: `npm test` 710 of 710 passed (704 plus the six added); the `analog-face` timeout did not occur on
  this run. `npx tsc -b` clean.
- 2026-11-14, task 1.1 (Sonnet 5.5): `src/index.css` is where the plan said. It now holds the Warm Paper
  tokens (2.1, 2.2), every legacy alias (2.3), the type, space, radius, shadow and motion tokens, `color-scheme:
  light`, a plain `--paper` body (no pegboard) and `tests/tokens.test.ts` (54 tests). Both `prefers-color-scheme`
  blocks are gone (`:root` and `.pcb`; light `--pcb-*` kept). The Barlow Condensed `@import`s are removed, since
  `--font-display` is now `var(--font-sans)`; the `@fontsource/barlow-condensed` package is still in
  `package.json` (unused, removal left to 7.1). `npm run verify:offline` passes (9 fonts).
- 1.1, decisions: new tokens live in `:root`, not `@theme` (Tailwind v4 drops unused `@theme` variables;
  `@theme` keeps only the fonts and the two legacy radii). Type tokens come in pairs (`--text-md` and
  `--text-md-lh`) and `--text-xl`, `--text-2xl`, `--text-display` step up at 768 and 1024 px inside `:root`
  media blocks. Spacing is `--space-1` .. `--space-11` for 4 .. 64 px. Added `--radius-option` (14),
  `--radius-lead` (22) and `--radius-row` (10). Also added, beyond the letter of the task but from sections 6
  and 4: `prefers-contrast: more`, `::selection` (ink on paper), `::placeholder`, `touch-action`, tap highlight, and
  a 3px `--focus` ring with 2px offset, with a yellow `.instrument` override. The old `:focus-visible` rule's
  `border-radius: 2px` is gone. The page-scrollbar colour rule on `html` is gone (the system's scrollbar).
- 1.1, **the test's `color-scheme` regex needed a negative lookbehind** (`(?<![-\w])`) because a bare
  `color-scheme:...dark` also matches `prefers-color-scheme: dark`. A `sed` edit turned `\w` into `w` once; the
  mutation check caught it (M9 passed), it was fixed with Edit and re-run.
- 1.1, mutation checks, each restored (`diff` against a saved copy): a dark block on `:root` (3 failed), on
  `.pcb` (3), `--danger` and `--plate` changed by one digit (1 each), `url(https://...)` (1), an off-bundle
  `@import` (2), `--steel-hi` deleted (2), a radial-gradient on `body` (1), `color-scheme: light dark` (1), a
  `--pcb-rat` deleted (1). A dark block inside `.instrument` correctly still passes.
- 1.1, browser check (epas-dev, forced dark scheme, 390 and 1280 px): the page is paper `rgb(245,243,238)`
  with `background-image: none` and `colorScheme: light` even with dark emulated, so no dark rule survives.
  Every route (`/`, a module, a lesson, pre-test, consent, evaluate, progress, teacher, a task, labs, the PCB
  lab, a 404, m9) renders with its heading. 3D Workbench (iron and television) and the 3D multimeter show on a
  white ground; the yellow highlight shows on the heating element and the red danger outline on the television
  power board; the iron casing in See-through mode is pale on white but still has an edge (1.3's white-on-white
  check should still look at it). Not looked at: the PSU panel's focus ring, Service Mode, the PCB lab's
  colours (baseline comparison is 1.3's job).
- 1.1, **a known regression until 1.2**: `.plate` (legacy buttons, uppercase with 0.06em tracking) now sets in
  Atkinson instead of the condensed Barlow, so it is wider. At 390 px these overflow the right edge by 7 to 25
  px and are clipped by `body { overflow-x: clip }`: the consent "Use the app without taking part" button, the
  task sheet "Lay out the board on your phone" link, the module page's "Troubleshooting and servicing" plate.
  The Progress table is 469 px wide in a 390 px window (it was before; the wrapper scrolls it). `.plate` and
  `.nav-link` are restyled in 1.2 and 7.14, so nothing was patched here. 1.2 must make `.plate--wrap`-style
  wrapping the default for long labels, and 1.3 must re-check these four screens at 390 px.
- 1.1, checks: `npm test` 764 of 764, `npx tsc -b` clean, `npm run verify:offline` passed. The Android
  `capacitor` gradle changes and `.impeccable/`, `design-concepts/`, `docs/lab-manual/` were left out of the
  commit.
- 2026-11-14, task 1.2 (Sonnet 5.5): added to `src/index.css` the base layer: `.btn`, `.card`, `.chip`, `.scale`, the index (`.index-block`, `.index-head`, `.index-row`), callouts, `.input`, `.label`, `.back`, `.nav-link` and the reading styles (`.reading`, `.learn`, `.steps`, `.example`, `.diagram`, `.summary`, `.table-wrap`). Legacy classes restyled in place: `.plate`/`--primary`/`--quiet` are capsules (ink and secondary fill), `.sign` is a card, `.callout*` have no border or stripe, `.wb-chip` shares `.chip`'s values (the old `.wb-chip` rule is deleted), `.tape`/`.tape-heading*` are plain headings, `.label` and `.back` follow 7.14. New `src/ui/kit/` (`Button`, `ButtonLink`, `Card`, `Chip`, `Callout`, `ProgressBar`, `itemIcon`, `index.ts`). `Plate.tsx` and `Tape.tsx` export what they did and only their comments changed. No tests touched or added (styling); `tests/tokens.test.ts` still passes. `npm test` 764 of 764, `npx tsc -b` clean, `verify:offline` passed.
- 1.2, decisions: (1) **`.plate` now wraps by default** (`white-space: normal`, centred, `max-width: 100%`), which resolves the 1.1 overflow regression. (2) **`.reading` is scoped to block elements** (`:is(div, main, article, section).reading`) because Service Mode already has a `<p class="reading">` (`.service .reading`, the phosphor reading line); an unscoped rule would have given it a 576px max-width and 112px bottom padding. 4.2 must put `.reading` on a block element, not a `p`. (3) **Skipped on purpose, they belong to later tasks:** `.topbar`, `.tabs`, `.tabbar`, `.playerbar`, `.nextbar`, `.outline*`, `.outline-item`, `.lead` helpers, `.page`/`.split`, quiz/option/test styles. `.outline` also collides with the old board's `.slot .outline` svg until 3.5 deletes the board, so the player's drawer must not reuse that bare name before then. (4) `.chips` and `.stack` are new generic classes. (5) `ProgressBar` takes `ticks: {state, sectionStart?}[]` and a `label`; it is a tick scale from the props only, and the engine helper that makes ticks (`design-system.md` 7.12) is 2.2's. (6) `itemIcon` maps `pretest|reading|lab|quiz|task|posttest` to Phosphor icons, with its own local kind type until 2.1 adds `ItemKind` to `types.ts`; rows do not draw it. (7) Old square 3px-shadow frames on `.wb-view`, `.pcb-view` and the dashed `.pcb-part` were left as they are: they are lab internals that 4.3's frame and 1.3's review own. The PCB lab still shows uppercase `.pcb-left` text.
- 1.2, browser check (epas-dev, via preview_start; the pane's screenshot of an emulated width comes back cropped, so measurements were taken with JS `getBoundingClientRect`). **390 px, overflow:** `scrollWidth === clientWidth === 390` on `/`, a module, m9, m1 lesson, pre-test, task t1, labs, progress, evaluate, teacher, PCB lab and m2 lesson 1. Consent: "Use the app without taking part" is now 24 to 295 px (was clipped past 390), "I agree" 24 to 206. Task sheet: "Lay out the board on your phone" plate 24 to 300. m9: "Troubleshooting and servicing" and "Integrated system servicing" plates 24 to 366, 100 and 80 px tall (wrapped to two lines). The only elements past the viewport are wide tables inside their own scrolling wrappers. **1280 px:** PSU `.instrument` panel (dark scope, yellow active stage, mono labels) matches `baseline/1280-light-psu.jpg`, its own frame is now the white card and the "Test the output" plate is the ink capsule; Service Mode (`/labs/fault-fan`) keeps its night-blue panel, DotGothic16 font, 18px padding and pixel scene as in `baseline/1280-light-troubleshoot-fan.jpg`; the 3D Workbench shows the capsule chips (Explore pressed in ink) and the "Not yet reviewed" notice as a caution fill with no border or stripe; the PCB lab's tool chips are capsules at 36px with the Check capsule below. Not looked at: the multimeter and Workbench scenes themselves (no scene code changed), a match, hotspot or sequence activity, and the multimeter's `.instrument`-less panels; 1.3 compares these.
- 2026-11-14, Phase 1 coordinator (Opus 5.5), after 1.2: re-ran `npm test` (764 of 764) and `npx tsc -b`
  (clean) on `b35ff27` and read the diff. 1.2 had not opened the multimeter or an activity, so the
  coordinator did that part of its browser check (epas-dev, light scheme). **Multimeter, 1280 px:** the four
  mode chips are 36px capsules, Free look pressed in ink; the safety callout is `--danger-bg` with a red
  "Safety" lede and no stripe; in Test the parts the disabled Submit is the `--fill`/`--ink-3` capsule and
  the panels are white `.sign` cards at 18px. `--danger` is computed on the safety lede and two SVG
  elements only. The `.wb-reset` overlay buttons ("Reset view", "Look at the part") stay white over the
  scene (their own rule; readable). **390 px:** multimeter and `/labs/lighting-parts` (match) both have
  `scrollWidth === clientWidth === 390` and no element past the right edge. The match activity's "Check
  answers" is the ink capsule (disabled until answered). **For 1.3:** native `<select>` and `<input>`
  inside labs (the meter's dial select, the match pickers) carry no class and keep a 3px radius and the
  browser look; 7.14's `.input` applies only where the class is set, and the labs are not edited, so
  1.3 should decide whether a bare-element rule scoped to lab bodies is wanted. A note callout's ground is
  `--paper`, which is invisible on the paper page ground outside a white surface; 1.3 should look for a
  `.callout--note` sitting straight on the page.
- 2026-11-15, task 1.3 (Opus 5.5), the Phase 1 review. Read the whole phase diff (`fdf330b..HEAD`) against
  `design-system.md` 1 to 7, 10 to 14 and `mockups/_src/shared.css`, and drove both builds side by side.
- 1.3, **how the "before" frames were taken:** a temporary worktree `../epas-before` at `e48d8c8` with a
  junction to this checkout's `node_modules`, served on 5174 by a temporary second `.claude/launch.json`
  entry. **Trap for anyone repeating this:** Vite refused every font through the junction (403, outside
  `server.fs.allow`), so the before page silently fell back to system fonts and every text width differed.
  Setting `server: { fs: { strict: false } }` in the throwaway worktree's `vite.config.ts` fixed it. The
  worktree, the junction and the launch entry are all removed; nothing of them is committed. Both tabs
  were forced to the light scheme at 1280 x 900, then 390 x 844.
- 1.3, **lab comparison at 1280 px** (before on 5174, after on 5173): multimeter in Free look, Test the
  parts (scrolled to the reading input, the verdict chips, Submit and the whole control list) and Read
  the analog meter; PSU; Workbench on all five appliances plus See-through casing; PCB in Place mode
  with a check run; Service Mode (`fault-fan`); match (`control-board`); hotspot (`flat-iron-parts`);
  sequence (`audio-signal`). Every difference was frame, buttons, chips, callouts or label fonts, except
  the defects below. **Service Mode is identical:** a computed-style dump of all 555 elements under
  `.service` (colour, ground, font, size, weight, leading, tracking, case, padding, margin, box shadow,
  border, radius, size, display, grid) differs only by sub-pixel rounding (at most 0.03 px). The PSU's
  `.instrument` panel (scope, stage buttons, mono labels) is unchanged; only its outer `.sign` became the
  white card. The analog face, the hotspot diagram and the sequence pool order are unchanged.
- 1.3, **focus rings, by real Tab presses:** inside `.instrument` (PSU "Secondary") the ring is
  `rgb(242,194,48)` solid; inside `.service` (the first checkbox) `rgb(242,177,56)` solid; elsewhere the
  accent. Both scoped rules are untouched from `master`.
- 1.3, **390 px:** `scrollWidth === 390` on all 21 routes (`/`, m1, m9, two lessons, the m1 pre-test page
  without answering, consent, evaluate, progress, teacher, t1, labs, the eight labs, a 404), no element
  past the right edge outside a scrolling wrapper, and every `.plate`/`.btn` ends by 366 px. The four
  screens 1.1 flagged (consent, task sheet, m9 plates, progress) are fine.
- 1.3, **defects found and fixed** (`src/index.css` only; `tests/tokens.test.ts` gained a "Phase 1
  review" block of 8 tests, written first and failing 8 of 8, then each mutation-checked: a hard shadow
  put back on `.card`, the tick's `!important` dropped, the control `--line` reverted, `.label` back to
  18px, the contrast `--control-line` dropped, the forced-colours border dropped, PCB tracking put back;
  every one failed exactly one test):
  1. **Control rings at about 1.3:1.** Six lab components (`AnswerPanel`, `AnalogMode`, `ControlList`,
     `MeterLab`, `MatchActivity`, `PcbLab`) draw their inputs and selects with an inline
     `2px solid var(--line)`, and `--line` on white fails the 3:1 control floor (it was low on `master`
     too). Fixed without touching them: `input, select, textarea { --line: var(--control-line); }`
     redefines the token on the control itself, so the inline `var(--line)` resolves to `#8B877F`. The
     route inputs (Consent, Teacher, Evaluate, TaskSheet) get the same ring. Their 3px radius is inline
     and stays until a task may edit those files.
  2. **`.label` had a fixed 18px line height** while labs set its font size inline (`h3.label` at
     1.2rem in the match, hotspot and sequence activities), so two-line headings sat on 18px leading.
     Now unitless 1.385 (18/13).
  3. **Hard offset shadows** (`3px 3px 0`, banned in 11) on `.wb-view` and `.pcb-view`: now radius 14 and
     a 1px `--line` ring. `.wb-reset` ("Reset view", "Look at the part") was a white capsule with no
     edge over a white scene; it now has a hairline and `--shadow-1`, and its hover stays opaque.
  4. **PCB lab type and blue:** `.pcb-left` was uppercase, tracked, display face ("3 LEFT, 3 PARTS TO
     PLACE"); `.pcb-part b` tracked display face. Both are sentence case Atkinson now. The tray parts were
     dashed in `--chrome`, which 1.1 made the accent, so every unplaced part was a blue dashed box: now
     dashed `--ink-3`, radius 10, and the picked part solid accent on `--accent-soft` (the token reserved
     for the labs' legacy pressed states). The blue-tinted hovers on the check list and the schematic
     list are `--fill` now.
  5. **The note callout vanished on the paper ground** (lessons have no white surface until Phase 4):
     `.callout--note` is `--fill-strong` on the page and `--paper` inside `.card`, `.sign` or `.reading`.
  6. **Chips with no `aria-pressed`** ("Turn left", "Next", "Good") had no hover: the hover now applies
     to any chip that is not pressed or disabled.
  7. **A primary disabled by `aria-disabled` turned dark on hover:** every button hover now also
     excludes `[aria-disabled="true"]`.
  8. **Missing preference handling, against `shared.css`:** `prefers-contrast: more` now also steps
     `--control-line` to `--ink-2`; reduced motion now removes press scales and arrow slides, and the
     blanket `animation-duration: 0.01ms !important` was cutting the landing tick's 200ms fade to
     nothing, so the tick carries its own `200ms !important`; a `forced-colors` block gives buttons,
     chips, cards and callouts a `CanvasText` border, a pressed chip `Highlight`, and the scale its
     system colours.
- 1.3, **white on white: found, NOT fixed, and the plan's remedy does not work.** On the white scene
  ground the top edge of the rechargeable lamp's handle and the top back edge of the electric fan's base
  nearly vanish (on `master`'s `#EEF2EF` ground they were faint but there). The iron, its see-through
  casing, the television, the control board and the meter are fine. The plan says to give the canvas
  wrapper a scoped `--surface`; **that cannot work**: both `Scene3D.tsx` files read the theme from
  `getComputedStyle(document.documentElement)`, so the WebGL clear colour ignores any scoped token. I
  tried it live (`.wb-view { --surface: #EEEBE5 }`, remounting the scene): only the Reset button
  changed. The only CSS-only route, setting `--surface` on `:root` while a lab is mounted, would grey
  every white surface on the page, which the design forbids. **The fix needs a one-line edit in each
  `src/interactives/{workbench,meter}/Scene3D.tsx`** (read from the canvas's parent instead of
  `documentElement`) plus a scoped token on `.wb-view`; this task may not edit those files (rule 8). I
  recommend 4.3, which builds the lab frame, be allowed to name both files. Not a CLAUDE.md conflict.
- 1.3, **the scroll jank check could not be done as specified.** The translucent bars do not exist yet
  (no rule in `src/` uses `--bar`, `--bar-surface` or `backdrop-filter`; they arrive with the top bar in
  3.1 and the player bars in 4.1), the browser tools offer no CPU throttling, and no phone was available.
  As a proxy I scrolled m2 lo1 (3728px tall) at 390 px by script, 240 frames, with and without two
  injected `backdrop-filter: saturate(180%) blur(16px)` bars: median frame 12.1 ms in both, p95 12.2 ms
  without and 12.3 to 36.4 ms with, and 320 ms stalls in every run with or without the bars, because the
  pane was hidden and its timings are throttled. Inconclusive; the bars were **not** made solid. **3.5
  (the first review with a real bar) must do this check on a phone**, and 4.7 again with the player bars.
- 1.3, **left as they are, on purpose:** the module-map board and `.rack` on Home (blue dashed tiles,
  blue icons, the `--plate` tint on the current module) and the blue `.lesson-rail` icon on lessons all
  read `--chrome`, now the accent; they are deleted with the board in 3.5 and the reader in Phase 4, and
  nothing reaches students before 7.3. Inside the labs, inline styles keep small uppercase tracked labels
  ("QUESTION 1 OF 4", "PARTS TO CHOOSE FROM", the PSU's "RECTIFIER"), 3px input radii and the PCB
  check list's numbered circles (they key each problem to its marker on the board); none can change
  without editing `src/interactives/`. `.callout--note` inside the future `.reading` is `--paper` as 7.8
  says, so 4.2 needs nothing extra.
- 1.3, design checklist (section 14) at 390 and 1280: the screens are still the old screens, so the
  layout lines (split index, one white surface, title first) are Phase 3's. For what Phase 1 owns: no
  colour outside the tokens was added (the two hard-coded greys, the `#A39F97` chevron and the `#C4C0B8`
  scrollbar, are the spec's own); red appears only on safety callouts, the Workbench danger outline and
  `.win--danger`; buttons, chips and callouts look the same in a lesson and inside every lab; focus is
  visible everywhere tried. No token value changed, so the mockups were not rebuilt.
- 1.3, checks: `npm test` 772 of 772 (764 plus 8), `npx tsc -b` clean, `npm run verify:offline` passed
  (22 files, 9 fonts). The `analog-face` timeout did not occur.
- 2026-11-15, Phase 1 coordinator (Opus 5.5), closing the phase: re-read the 1.3 diff and re-ran `npm test`
  (772 of 772) and `npx tsc -b` (clean) on `488c462`; the `epas-before` worktree and launch entry are gone.
  **Decision:** 4.3's Files list now names both `Scene3D.tsx` files, narrowly, so the white-on-white fix
  1.3 found (lamp handle, fan base) lands with the lab frame instead of stalling on rule 8. The edit is
  the token-read line only; scene geometry, colours and the danger and highlight logic stay untouched.
  1.3 was cut off once by an API usage limit and resumed from its saved transcript; nothing was lost.
- 2026-11-15, task 2.1 (Opus 5.5): every file was where the plan said. `src/lib/types.ts` now carries
  the whole of `data.md` section 2: `steps` gains an optional `title`; the `heading`, `example`,
  `diagram` and `terms` blocks; `ReadingItem`, `LabItem`, `OutcomeItem`; `LearningOutcome.name?`,
  `lessons?` and `items?`; `Module.teacherReviewed` removed. `teacherReviewed` is gone from the nine
  modules, the `Appliance` type in `src/lib/workbench.ts`, the five appliance files and the
  `tests/workbench.test.ts` fixture, and both "Not yet reviewed" warnings are deleted (with the
  `Warning` import in `ModuleOverview.tsx`; `Workbench.tsx` still uses it for its safety callouts).
  `grep -rn teacherReviewed src tests` is empty.
- 2.1, **two files outside the plan's list had to change**, because `lessons` became optional and
  `noUncheckedIndexedAccess`/strict made `outcome.lessons.map` a type error: `src/routes/LessonReader.tsx`
  (`(outcome.lessons ?? []).map`, one line; Phase 4 replaces the reader) and `tests/activities.test.ts`.
  In the latter I did not just add `?? []`: the "module content resolves against the registries" block
  now collects both legacy `interactive` blocks **and** `lab` items from `items`, so a lab moved into
  the new shape in Phase 6 keeps its `simId`, `activity` and `scenario` checked. It also gained a test
  that the collected list is not empty. Mutation checks: a lab item in m1 lo1 with `simId: 'no-such-sim'`
  and `activity: 'no-such-activity'` failed both resolve tests (restored from a copy; `git diff` of m1
  afterwards showed only the `teacherReviewed` line); dropping the legacy branch from the collector
  failed the new non-empty test. The `tsc` check itself: with the field removed from `Module` first,
  `npx tsc -b` failed on all nine modules, `ModuleOverview.tsx`, `LessonReader.tsx` and
  `activities.test.ts`, then went clean as each was fixed.
- 2.1, decision: **`ItemKind` was not added to `types.ts`.** 1.2's note expected it here, but `data.md`
  puts `ItemKind` in section 3, exported from `src/lib/course.ts`, so 2.2 adds it there and
  `src/ui/kit/itemIcon` can switch its local type to it then.
- 2.1, **documents now describe a field that no longer exists**: `docs/superpowers/plans/STATUS.md`
  (lines 39, 56, 73), `CARRY-FORWARD.md` (lines 38 and 108; both entries are resolved by R6, mark them
  rather than delete) and `docs/RESEARCH-CONTEXT.md` line 239 (item 7, "Content review status", which
  tells the paper's reader every module shows the banner). 7.2 names the first two; **7.2 should also
  rewrite `RESEARCH-CONTEXT.md` item 7**, since R6 changes what the method section can say. Not edited
  here (no code task edits documents). Not a CLAUDE.md conflict: CLAUDE.md never mentions the flag.
- 2.1, browser check (epas-dev, light scheme). **390 px:** `/m/m1` has no callout and no "reviewed" text;
  the week label, title, competencies card, test and task plates and the outcome list sit as before;
  `scrollWidth === 390`. `/labs/workbench`: switched through all five appliances, each with a canvas,
  no `.callout--caution` and no "reviewed" text; the lab's children are now the appliance chips, the
  mode row and the workbench, nothing else moved; `scrollWidth === 390`. **1280 px:** the same on `/m/m1`;
  the Workbench television in 3D and in the simple view, where the power supply board's red Safety
  callout is still there; `/m/m1/lo/lo1` and `/m/m4/lo/lo1` still render their lesson section and the
  quiz's "Check answers". Console: only Vite HMR websocket noise, no app error.
- 2.1, checks: `npm test` 773 of 773 (772 plus the one added), `npx tsc -b` clean,
  `tests/content-freeze.test.ts` passes untouched.
- 2026-11-15, Phase 2 coordinator (Opus 5.5), after 2.1: read the diff of `c67b7e0`, re-ran `npm test`
  (773 of 773) and `npx tsc -b` (clean); `grep teacherReviewed src tests` finds nothing. **Decision:** 7.2's
  file list now also names `docs/RESEARCH-CONTEXT.md`, whose item 7 tells the paper's reader that every
  module shows the unreviewed banner.
- 2026-11-15, task 2.2 (Opus 5.5): new `src/lib/course.ts` and `tests/course.test.ts` (61 tests), as
  `data.md` section 3 specifies. `board.ts` is untouched (Home still uses it until 3.3/3.5). Routes:
  the test phase segments are `pre` and `post` (`Assessment.tsx` reads `phase === 'pre' | 'post'`), so
  the pre-test is `/m/<m>/test/pre`. Every file was where the plan said.
- 2.2, **exports beyond the data.md list**, all pure and tested: `outcomeItems(outcome)` (the authored
  `items`, or the legacy derivation; the player needs it to render a derived reading's blocks and a
  lab's `simId`/`config`), `findItem(outline, key)` (null for an unknown key), `preparesFor(m, tasks)`
  (named in data.md's rules), and `scaleTicks(outline, facts)`, the tick helper `design-system.md` 7.12
  asks for. It returns `{ state: 'done' | 'current' | 'todo', sectionStart }[]`, the same shape as
  `ProgressBar`'s `Tick`, so a screen passes it straight in (7.12 says `{ sizes, done, current }`; the
  kit's props won). Also the types `ScaleTick`, `ModuleProgress`, `ContinueState`. `ItemKind` lives
  here; `src/ui/kit/itemIcon.ts` still has its own identical `ItemIconKind` (not edited: not in this
  task's files); a later screen task may switch it to `ItemKind`.
- 2.2, **decisions where the specs left a choice open:**
  1. **Strings.** Section ids `start`, the outcome id, `finish`; names "Get started", `name ?? title`,
     "Finish the module". Titles "Pre-test", "Post-test", "Practice quiz", a task's own `title`. Metas
     "Test • n questions", "Practice quiz • n questions" (singular "1 question"), "Reading • n min",
     "Lab • n min", "Bench task • Individual" / "Group". The bullet is U+2022. **`meta` is static**: a
     test row's "Test • Done" after a sitting (`design-system.md` 7.3) is the screen's to show from
     `itemState`; the engine does not take facts when building the outline.
  2. **Competency on a section** is the entry of `module.competencies` equal to the outcome title or
     to the title plus a full stop (every competency string ends in one; no outcome title does). That
     is not a guess, and it is quoted from `competencies` character for character. **m2 lo1 matches
     neither** ("Discuss the procedures for PCB designing" against "...designing, including design
     software and layout transfer techniques."), so its section has no competency and its module page
     line is omitted, as `module.md` says. Phase 6 (m2) or 2.4's guard should decide whether that is
     wanted; the competency string is frozen, the outcome title is not pinned.
  3. **`firstOpenItem`** is the first item that is `todo` (neither done nor locked), **bench tasks
     included**, in outline order. So a student with every counted item done except the post-test is
     sent to an unticked bench task first; "Go to next item" moves on. Skipping tasks would hide them
     from the flow R16 puts them in.
  4. **`continueTarget`.** "Started" means at least one counted item done; a ticked bench task alone
     does not start a module. Order of checks: empty course gives `{ moduleId: '', item: null,
     state: 'first-run' }` (never claims completion of nothing); every module complete gives
     `complete` with the last module and `item: null`; no module started gives `first-run`; else the
     first started-and-incomplete module is `in-progress` (an unstarted earlier module is skipped for
     it), else the first incomplete module is `next-module`. Home's "next item is locked" state needs no
     state of its own: `firstOpenItem` returns the pre-test there.
  5. **Legacy labs.** An unknown `simId` gets "Lab", 10 min (the registry guard keeps that from
     happening). A legacy lesson whose only block is `interactive` still becomes a reading with no
     blocks, then the lab; data.md says each lesson becomes a reading. When an outcome has both
     `items` and `lessons`, `items` wins (2.4's guard should reject that shape).
  6. **`proseWords`** counts `text`, `note`, `safety`, every string of an `example` (title, given,
     steps, result) and each `term` and `meaning` (lessons.md section 2). Not `learn`, `summary`,
     headings, steps, tables, captions. Words are runs of non-space.
  7. `itemsDone` is read only as an own property with a string value, so a damaged or inherited entry
     never marks an item done (2.3's loader also cleans it).
- 2.2, **a spec inconsistency, recorded not resolved**: the `lessons.md` section 6 sample lists its two
  readings as "Reading • 5 min" and "Reading • 7 min", but the `data.md` formula gives **4 and 5**
  (r1 309 prose words plus one table; r2 388 words plus one steps block). The engine follows data.md.
  Whoever builds the mockups or 2.4's good fixture from that sample should expect 4 and 5, or set
  `minutes`. Not a CLAUDE.md conflict.
- 2.2, mutation checks (37, each restored; `diff` against a saved copy clean after): every one killed
  except **"first open = first item not done"**, which survived because on a real outline the pre-test
  is always first and is never locked, so the two agree (an equivalent mutant there). A test on the
  outline without its first section now kills it (1 failed). Killed, with failures: locked checked
  before done (2), post-test never locked (1), tasks lock (1), task in the first module of its list
  (1), labs before their reading (6), labs numbered from 0 (1), `interactive` left in the reading (3),
  quiz done by `itemsDone` (13), tasks counted (10), minutes left counting done items (2), quiz
  minutes floored (2), next wrapping (1), an unknown key giving the first item (1), first open
  skipping tasks (1), in-progress being the first incomplete module (3), a ticked task starting a
  module (1), complete pointing at the first module (1), round as floor (1), steps blocks not counted
  (1), floor of 2 as 1 (3), `minutes` override ignored (3), headings counted as prose (1), example
  title not counted (1), competency exact only (2), competency by index (1), inherited and non-string
  `itemsDone` (1 each), every unfinished tick current (3), ticks for tasks (4), "1 questions" (1),
  `name` ignored (1), lessons preferred over items (1), quiz route without `/quiz` (1), unknown lab
  title (1), psu minutes (2), empty course `complete` (1).
- 2.2, red first: the suite was written before `course.ts` and failed to resolve the module; then 61 of
  61 passed. No browser check (the task has none). `npm test` 834 of 834 (773 plus 61), `npx tsc -b`
  clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-15, task 2.3 (Opus 5.5): `src/lib/store.ts` gains `ModuleProgress.itemsDone?`, `itemsDone(moduleId)`
  and `markItemDone(moduleId, key)`; `SCHEMA_VERSION` is 1 and `STORAGE_KEY` `epas.v1`. New
  `tests/store-items.test.ts` (32 tests) and a six-test block "toBundle, csvRow and check marks" at the end of
  `tests/export.test.ts`. Every file was where the plan said. No browser check (the task has none).
- 2.3, **`src/lib/export.ts` had to change, against rule 8, and I decided to do it.** `data.md` 5 says the
  export leaves `itemsDone` out, and this task's own test says the bundle from a store with `itemsDone` equals
  the bundle without it; `toBundle` deep-copies the whole state, so that test failed (red, 2 of the 6) and no
  edit to `store.ts` alone can pass it. The edit is one call in `toBundle` plus a private `dropCheckMarks`:
  it deletes `itemsDone` from each module entry of the copy, and deletes an entry that check marks alone
  created (nothing left but an empty `completedOutcomes`). An entry with no `itemsDone` is never touched, so
  every store that exists today exports byte for byte as before: `tests/export-snapshot.test.ts` and the rest
  of `tests/export.test.ts` pass unchanged. `csvRow` needed nothing (it counts `completedOutcomes` only). Not a
  CLAUDE.md conflict (CLAUDE.md does not freeze `export.ts`; its toBundle note is the same shape as the
  `pcb` deletion). The phase review should read this diff with that in mind. The alternative, keeping check
  marks under a key of their own outside the store, would have broken `resetAll` (handing the phone to the
  next student) and diverged from data.md 5's design, so I did not take it.
- 2.3, decisions:
  1. **`started` keeps its meaning.** It has only ever been set by `markOutcomeComplete` when it creates a
     module entry. `markItemDone` creates an entry with `completedOutcomes: []` and **no** `started`, and
     `markOutcomeComplete` now fills `started` when the entry it finds has none. So `started` is still the
     time the first outcome was completed, check marks or not. For every store that exists today the added
     line is a no-op (every entry it can meet already has `started`).
  2. **Damage is all or nothing**, as data.md 5 words it: `itemsDone()` returns `{}` when the field is
     missing, not a plain object (null, array, number, string, boolean), or holds **any** non-string value,
     and also when the module entry or the `modules` map is itself damaged. `markItemDone` over a damaged
     field replaces it with a clean map holding the new key. A `modules` map or an entry that is not an
     object is left alone (no mark is written) rather than overwritten for the sake of a check mark.
  3. `itemsDone()` returns a fresh copy, own keys only, built with `defineProperty`, so a key such as
     `__proto__` is an entry and never a prototype.
  4. No loader change: `loadState` and `migrate` are untouched, so a damaged field is cleaned on read by
     `itemsDone()`, never by rewriting the store, and nothing is salvaged.
- 2.3, mutation checks (19, each restored; `cmp` against saved copies clean after; every one killed):
  store: a re-mark overwriting the timestamp (1 failed), string entries kept from a mixed map (2), arrays
  accepted as maps (2), the stored object returned without a copy (4), `markItemDone` setting `started` (1),
  `markItemDone` adding the key to `completedOutcomes` (1), `markOutcomeComplete` no longer filling
  `started` (1), plain assignment instead of `defineProperty` (1), a damaged field kept when marking (8),
  marking not creating an absent entry (8), `SCHEMA_VERSION` 2 (22); export: `dropCheckMarks` not called (2),
  check-mark-only entries kept (1), entries without `itemsDone` dropped (1, after I added a test for it:
  "never touches a module entry that has no itemsDone, even an empty one"), entries with outcomes dropped (2),
  entries with `started` dropped (1).
- 2.3, for the screens that will call this (Phase 4): `course.ts`'s `ModuleFacts.itemsDone` takes
  `itemsDone(moduleId)` straight. `course.ts` also exports a type named `ModuleProgress` (the progress
  counts), which is not `store.ts`'s `ModuleProgress`; import one of them under another name if a file needs
  both.
- 2.3, checks: `npm test` 872 of 872 (834 plus 38), `npx tsc -b` clean, `tests/content-freeze.test.ts`
  untouched and passing. The `analog-face` timeout did not occur.
- 2026-11-15, Phase 2 coordinator (Opus 5.5), on 2.3: the subagent's commit was blocked by the permission
  system because the task edits `src/lib/export.ts`, which rule 8 freezes. The plan conflicts with itself
  here (data.md 5 says check marks are never exported; `toBundle` copies the whole store, so only an
  `export.ts` edit can keep them out). **The teacher approved the edit on 2026-11-15** (one
  `dropCheckMarks(copy)` call and a private helper in `toBundle`; every store without `itemsDone` exports
  byte for byte as before, held by `tests/export-snapshot.test.ts`). The coordinator read the diff,
  re-ran `npm test` (872 of 872) and `npx tsc -b` (clean), and committed it.
- 2026-11-15, task 2.4 (Opus 5.5): new `tests/course-content.test.ts` (111 tests) and
  `tests/fixtures/course/` (`good.ts`, `bad.ts`). Nothing under `src/` changed. The guard is a function
  `checkModule(module, context)` in the test file that returns violations, each tagged with one of 27
  rule ids. It is proved four ways: (1) the nine modules as they are report nothing; (2) the
  `lessons.md` 6 sample, put in as Module 1's `lo3` (the other two m1 outcomes stay legacy), reports
  nothing against m1's quiz keys and the whole bank; (3) 62 bad fixtures each report **exactly** the
  rules they name, so a rule that stops firing and a rule that fires on the wrong thing both fail;
  (4) 21 edge fixtures sit on every limit and must pass. A meta-test fails if a rule has no bad
  fixture. `good.ts`'s items array was cut straight out of the `lessons.md` code block, not retyped;
  its quiz is m1 lo3's own.
- 2.4, **transition mode.** Rules about how a new item is built (at least one reading, labs after a
  reading, an example, no `interactive` block, unique ids, no `quiz` id, the reading and lab caps) apply
  to outcomes with `items` only. Rules about what a student reads (dashes, answer surfaces, bank cases,
  diagrams, section names, the competency line) apply to legacy outcomes too, through the readings and
  labs `outcomeItems` derives, because that is what the outline shows until Phase 6. An outcome with
  both `lessons` and `items` fails `shape` (2.2's note). 6.10 should make `shape` require `items` and
  run the new-shape rules on every outcome.
- 2.4, **decisions beyond the letter of data.md 7** (each has its own bad fixture):
  1. `id-format`: an item id is lower-case letters, digits and single hyphens (`r1`, `lab1`,
     `l1-lab1`). A slash or a space in an id breaks the route `<outcomeId>/<itemId>`.
  2. `steps-title`: every `steps` block in a new reading has a non-blank `title` (lessons.md 3 lists
     "Procedure: steps block with a title" among the parts the guard checks). `reading-blocks`: a reading
     has at least one block (the explanation is required).
  3. `sim` checks an **own** key of `SIMS`. `getSim('constructor')` returns `Object`'s constructor, so a
     truthiness check would let `simId: 'constructor'` through (fixture, and mutation M18 below).
  4. **Answer surfaces** are the section name as the outline shows it (`name ?? title`), every reading
     and lab title, `learn` lines, lab briefs and diagram captions, against this module's formative mcq
     keys and bank keys. Matching ignores case. A key under 12 characters counts only as a whole word:
     a letter or digit on either side breaks it ("continuity" is not in "discontinuity", "270 ohms" is
     not in "1270 ohms"); 12 or more is a substring. It is written with `indexOf`, with no RegExp built
     from a string, so the backslash trap cannot happen in the guard itself; the trap was still
     mutation-checked (M25a below).
  5. **Bank cases** read every string of a derived reading (title, learn, summary, every block) against
     **the whole bank**, not only the module's: a reading in one module must not turn another module's
     post-test into recall. Stems and keyed options, verbatim, with the same matching. **Three bank keys
     are exempt** (`BANK_TERM_KEYS`): "A thermistor", "The main board", "A shaded pole motor". They are
     names of parts, not cases, and today's m3 lo1, m9 lo2, lo5 and lo6 lessons already say them; a
     literal rule would forbid m3 and m9 from naming what they teach. They stay answer surfaces (no
     title may say them). The bank is frozen, so the list cannot grow by accident, and a test holds that
     each is a real keyed bank option of at most three words after its article, with no digit.
     "270 ohms" and "10 kilohms" (numbers, so cases) are not exempt.
  6. `name-unique` compares section names as shown (`name ?? title`), so a `name` equal to another
     outcome's title also fails. `dash` also reads the outcome `title`, and skips `config` (passed to a
     simulation, never shown, frozen).
  7. **The competency line.** `competency-line`: what the module page prints is in
     `module.competencies`. The engine guarantees it and content cannot break it, so its bad fixture is
     a broken outline function. `competency-missing`: every outcome prints a line, except the pinned list
     `NO_COMPETENCY_LINE = ['m2/lo1']`. Outcome titles are not frozen, so without this a Phase 6 title
     edit would drop a line silently. A second test fails if m2 lo1 starts matching, so **6.2 may give
     m2 lo1 the full Budget of Work wording** (the BoW and the competency both read "Discuss the
     procedures for PCB designing, including design software and layout transfer techniques") **and
     must then delete the entry**. `m2.ts` was not edited (not this task's file).
- 2.4, **for 4.2 (the diagram registry):** the guard reads diagram ids from an export named
  **`DIAGRAMS`** (an object keyed by `diagramId`) in `src/content/diagrams/index.ts`, through
  `import.meta.glob`, so the file may be absent today. Until it exists every `diagramId` fails to
  resolve. If 4.2 names the export differently, a test fails and says so. The guard also scans every
  file under `src/content/diagrams/` for U+2014 and U+2013 (a drawing's labels are text a student reads).
- 2.4, **handover 0.4's freeze hole is held:** an `interactive` block added to a new reading's `blocks`
  fails `no-interactive` (two fixtures, one at the end and one at the start of a reading; mutation M5
  fails both).
- 2.4, the sample's outline lines are pinned as the engine computes them: "Reading • 4 min",
  "Reading • 5 min", "Lab • 15 min", "Practice quiz • 3 questions" (2.2's note: `lessons.md` 6 says 5 and
  7). If 6.1 wants 5 and 7 it must set `minutes`, and that test changes with it.
- 2.4, red first: with `checkModule` returning `[]`, 63 of 111 failed (every bad fixture and the broken
  engine). Then 111 of 111, after one fixture of mine was fixed (a caption that did not actually contain
  its key).
- 2.4, mutation checks (44, each restored from a copy; `git status` showed `src/` clean after): every
  one killed. In the guard: neither shape passes (1 failed), has-reading off (2), a lab before a
  reading allowed (1), example off (3), **interactive in a reading allowed (2)**, ids unique up to two
  (2), `quiz` not reserved (2), id format `.*` (3), title 61 (1), learn floor 1 (1), learn cap 5 (1),
  learn floor 3 (1 edge), summary floor 2 (1), summary cap 6 (1), prose 501 (1), prose `>=` 500 (1
  edge), steps 10 (1), table 9 (1), minutes from the override only (1), minutes cap 11 (2), floor 3
  (2), blank steps title allowed (1), reading-blocks off (1), `sim` by truthiness (1), blank brief
  allowed (1), lab minutes 4 (1) and 21 (1), diagrams checked in the new shape only (1), em dash only
  (4), dash skipping name and title (1), **plain `includes` with no word boundary (5)**, **a RegExp
  boundary written as one backslash inside a template literal, the backspace trap (8)**, a correct
  double-backslash RegExp with the key unescaped (1: "4.7" matched "4x7"), haystack not lower-cased
  (6), every key whole-word (2), every key substring (5), learn not a surface (1), brief not a surface
  (1), caption not a surface (1), section name not a surface (1), item titles not a surface (6), bank
  stems of this module only (1), no term exemption (2: m3 and m9), names from `name` only (1), no m2
  exception (1), competency-line off (1), competency-missing off (1), bank keys not read (2), bank-case
  skipping steps blocks (1). In the engine: `competencyFor` returning the title (94), the section name
  ignoring `name` (4). One equivalent mutant was found, and the code was simplified rather than tested:
  walking a legacy outcome's `lessons` blocks for diagrams as well as its derived readings (the
  readings already hold those blocks).
- 2.4: no browser check (the task has none). `npm test` 983 of 983 (872 plus 111), `npx tsc -b` clean,
  `tests/content-freeze.test.ts` untouched and passing. The new files are ASCII only; the dashes in
  them are written as `\u2014` and `\u2013` escapes.
- 2026-11-15, task 2.5 (Opus 5.5), the Phase 2 review. Read the whole phase diff (`e6214f7..HEAD`) and read
  `src/lib/course.ts` line by line against `data.md` 3, `product.md` 2 and 4, `screens/home.md`,
  `module.md`, `player.md` and `design-system.md` 7.3 and 7.12; `src/lib/store.ts` against `data.md` 5 and
  CLAUDE.md "The service worker"; `src/lib/types.ts` against `data.md` 2; and 2.3's `src/lib/export.ts` edit
  on its merits. **Nothing in `src/` but `src/lib/store.ts` names `localStorage`, `sessionStorage` or
  `indexedDB`** (grep of all of `src/`, not only `src/lib/`), and that is now a guard (below).
- 2.5, **the engine is right.** Every rule in `data.md` 3 is implemented as written: section and item order,
  task placement (last module of the list), done (tests by `preTaken`/`postTaken`, a quiz by
  `completedOutcomes`, the rest by own string entries of `itemsDone`), locked (before the pre-test, never
  when done, never the pre-test or a task), counts (tasks excluded), `complete`, minutes (`max(2,
  round(w/90))` plus steps and tables; quiz `ceil(n * 1.5)`; tests and tasks 0), the legacy derivation and
  its lab table, and the key and route table (`/test/pre`, `/test/post`, matching `Assessment.tsx`).
  `continueTarget` gives the five Home states of `home.md`. `firstOpenItem` cannot return null or a locked
  item for an incomplete module (an incomplete module without its pre-test has the pre-test open). No
  defect found in `course.ts` or `types.ts`.
- 2.5, **2.3's `export.ts` edit is right.** `toBundle` deep-copies before `dropCheckMarks`, so the caller's
  store is untouched; an entry with no `itemsDone` is never touched; and key order survives byte for byte:
  an entry made by `markItemDone` gains `started` after `itemsDone`, so deleting `itemsDone` leaves
  `completedOutcomes, started`, the order `markOutcomeComplete` writes on its own.
- 2.5, **my own mutation checks** (not repeats of 2.2 to 2.4's lists; every one restored, `git status`
  clean after each run). `course.ts`, 14: killed 12 (lab `config` defaulted to `{}`, quiz done by any
  completed outcome, an uncounted task taking the section's first tick, `complete` by `some`, in-progress
  ignoring started, competency by prefix, an unknown key stepping from -1, post-test route `pre`, locked
  checked before done, post-test never locked, started counting ticked tasks, locked items left out of
  minutes left); **survived 2**: the own-key check in `legacyLab` dropped, and the `minutes` override
  tested by truthiness. `store.ts`, 6: killed 3; **survived 3**: `markItemDone` overwriting a damaged
  entry, or a damaged `modules` map (both claimed by 2.3's decision 2, neither tested), and dropping the
  own-key check on the `modules` map in `itemsDone()` (equivalent: `__proto__` and `constructor` fall to
  `{}` either way). `export.ts`, 4: killed 2; **survived 2**: an entry of check marks alone kept as `{}`,
  and a damaged `completedOutcomes` string dropped as if empty. The guard, 8: killed 5; **survived 3**:
  `contains` stopping at the first occurrence, the surface rule reading form A bank keys only, and the
  new-shape rules also run on an outcome with both shapes (equivalent until 6.10: `shape` already fires).
- 2.5, **defects found and fixed** (tests written first; each survivor above except the two equivalents
  now fails, re-run):
  1. **The content guard never held the post-test.** Every bank fixture in `tests/fixtures/course/bad.ts`
     used a form A item, so a guard reading only the pre-test form, for surfaces or for bank cases, passed
     all of them, and the post-test (form B) is the measurement a surface must never answer. Four
     fixtures added, each quoting Module 1's form B items from the bank so they cannot drift: a short
     post-test key in a lab title (answer-surface), a long one in a `learn` line (answer-surface and
     bank-case, since a `learn` line is both a surface and reading text), a short post-test key and a
     post-test stem in a reading (bank-case). Killed: surface keys form A only (2 failed), bank-case form A
     only (3).
  2. **`contains` stopping at its first match** survived; a test now holds a whole-word key after an
     earlier match inside a longer word ("a discontinuity to continuity", "1270 ohms, then 270 ohms").
  3. **Untested claims in 2.2 and 2.3's decisions**, now tested: a `simId` named like a prototype member
     (`constructor`, `toString`, `__proto__`, `hasOwnProperty`) gets the plain "Lab", 10 min fallback, not
     a lab with no title and "undefined min"; an authored `minutes: 0` is kept (so the guard's 2 to 10
     rule sees it) and `NaN` falls back; `markItemDone` over a null or array `modules` map, or a null,
     string or array entry, leaves the stored string byte for byte and does not throw (assigning onto a
     string entry would throw in strict mode); `toBundle` drops an entry holding nothing but `itemsDone`
     and keeps a damaged entry as it would be without check marks.
  4. **A store defect older than the redesign** (since `8b4e42a`): `loadState` replaced a payload that is
     not JSON with a fresh state and **kept nothing**, while CLAUDE.md says an unreadable payload is
     salvaged to `epas.v1.unreadable.<timestamp>` first. Only the unknown-version path salvaged. Fixed in
     `src/lib/store.ts` with a private `salvage(raw)` used by both paths; the salvage write is also now in a
     `try`, because on a full storage the old unguarded `setItem` made `loadState` throw on an unknown
     version. A blocked storage (raw still null) salvages nothing, as before. Tests in
     `tests/store.test.ts` (red first: 1 failed); mutation-checked by removing either call (1 failed each).
     Browser, `epas-dev`: a truncated `epas.v1` at 390 px gave one salvage key holding the exact raw
     string, a fresh participant code and the consent screen, `scrollWidth` 390; a reload at 1280 px kept
     the same code and added no second salvage key. `SCHEMA_VERSION` and `migrate()` are untouched.
  5. **A new guard: only `store.ts` touches browser storage.** `tests/store.test.ts` scans every
     `.ts`, `.tsx`, `.js`, `.jsx` and `.mjs` file under `src/` for `localStorage`, `sessionStorage` or
     `indexedDB` outside `src/lib/store.ts`. Mutation-checked: `sessionStorage` in `src/lib/pdfText.ts` and
     `window.localStorage` in `src/ui/Shell.tsx` (1 failed each). It cannot see a name built from pieces.
     **7.2: add it, `tests/course.test.ts`, `tests/course-content.test.ts`, `tests/content-freeze.test.ts`
     and `tests/store-items.test.ts` to CLAUDE.md's guard and engine test lists** ("Twenty-three suites" is
     out of date), and say there that a non-JSON payload is salvaged too. Not edited here (no code task
     edits documents).
- 2.5, **for the builders of Phases 3 and 4, from reading the engine:**
  - `markItemDone(moduleId, item.key)` takes the **course key** (`lo1/r1`, `task/t1`), unprefixed; the store
    tests use keys like `m1/lo1/r1`, which are only arbitrary strings there. A prefixed key never ticks a row.
  - A bench task's row lives in its **home module** (the last of `task.modules`). The standalone
    `/tasks/:taskId` sheet (4.6) must mark `task/<id>` under that module, not under the module it was opened
    from, or the player's row never ticks.
  - `outcomeItems` returns an authored outcome's `items` array itself, not a copy. Never mutate it.
  - `markItemDone` accepts any key, but `pre`, `post` and `<outcome>/quiz` are never done by a check mark
    (tested in `tests/course.test.ts`), so a screen cannot fake a test or a quiz by marking it.
- 2.5: no browser check is listed for this task; the one above covers the only behaviour this review
  changed. `npm test` 995 of 995 (983 plus 12), `npx tsc -b` clean, `tests/content-freeze.test.ts`
  untouched and passing. Nothing under `src/` changed but `src/lib/store.ts`.
- 2026-11-16, task 3.1 (Opus 5.5): `src/ui/Shell.tsx` now draws the four chrome modes of `shell.md`. Built
  from `design-system.md` 6, 7.1, 7.2 and `mockups/_src/shared.css`: the `.topbar` (wordmark "EPAS Grade 12",
  the `.tabs` from 768 px, the participant code from 768 px), the fixed `.tabbar` below 768 px (House, Flask,
  ChartBar; the current icon `weight="fill"`), the `.playerbar` below 1024 px in player mode, the `.testbar`,
  and bare mode (brand only) on `/consent`. Evaluate left the tab row (R15); it is reached from Progress's
  existing link and marks Progress current. A "Skip to content" link is the first focusable element in every
  mode and `main#main` is the only `main`. The gate is unchanged in substance (same `OPEN` list, exact
  paths). The update prompt now sits under the bars, after the skip link; it is not restyled (5.5).
- 3.1, **files beyond the plan's list, and why each was needed:**
  1. `src/lib/chrome.ts` (new): `routeChrome`, `playerModuleId`, `currentTab`, pure, so the mode and tab
     rules are held by a test (CLAUDE.md: behaviour worth testing goes in an engine).
  2. `src/ui/chrome.ts` (new): the shell's context and three hooks. 4.1 and 4.5 do not list `Shell.tsx`
     in their files, so the shell must already offer what they plug into. **For 4.1:**
     `useOutlineDrawer()` returns `{ open, setOpen, focusButton }`; mounting it shows the player bar's
     Outline button (`aria-controls="outline"`, so **the drawer element must have `id="outline"`**); the
     button only opens, the Player closes it, and unmounting hides the button and closes the drawer.
     `useShellRefresh()` re-reads the player bar's count after a write that does not change the route
     ("Mark lab as done", a quiz completed in place); a route change re-reads it anyway. **For 4.5:**
     `useTestMode(name | null, onLeave)`: pass the test's name while the sitting is in progress and the
     shell shows only the test bar; pass `null` before Start and after Submit for app chrome. Leave calls
     the newest `onLeave`; the "Leave the test?" dialog is Assessment's to draw. `Assessment.tsx` was
     **not** wired here (it has no Before state yet, and a Leave without the dialog would lose answers), so
     the test route shows app chrome until 4.5. Every hook is inert outside a `Shell`, so a Player test
     without the shell still works.
  3. `src/lib/store.ts`: `moduleFacts(moduleId)` (read only: both tests, completed outcomes filtered to
     strings, `itemsDone`), because the player bar's "d of t items done" needs `ModuleFacts` and no reader
     existed. **3.3, 3.4 and 4.1 should use it** rather than build facts again, so every count agrees. A
     damaged entry reads as nothing done. `SCHEMA_VERSION`, `loadState` and every writer are untouched.
  4. `src/App.tsx`: the route table is exported as `routes` (the gate test walks the real table, so a
     route added without `Shell` fails it), and every screen is wrapped in a new `LegacyPage` (exported
     from `Shell.tsx`), the old `.wrap` frame. The shell's `main` no longer sets a width, because the
     rebuilt screens bring their own (`.page`, the player) and would otherwise get a double gutter. **A
     task that rebuilds a screen drops `LegacyPage` on its route** (3.3: `<Shell><Home /></Shell>`); 7.1
     deletes it once unused.
- 3.1, decisions: player mode is `/m/<id>/lo/...` and `/m/<id>/task/...` (the outcome redirect included);
  a player route for an unknown module falls back to app chrome, so the not-found card shows with tabs.
  The player bar says "Module n" from the module's position in `MODULES`, and keeps a blank 44px space
  where the Outline button goes until a page registers an outline. The skip link's `href="#main"` has its
  default cancelled (the hash router owns the hash) and focuses `main` (`tabIndex=-1`, no ring on `main`).
  **Tab focus rings are drawn inside** (`outline-offset: -5px`, radius 12) on `.tab` and `.tabbar a`,
  against `design-system.md` 6's 2px outset: those links fill a bar that sits on the viewport edge, and
  the outset ring was cut off at the top at 1280 px (seen in the browser). Every other stop keeps the
  outset ring. `.iconbtn` (from `shared.css`) is now in `index.css`; 4.1 reuses it. `.nav-link` is used by
  nothing now (left for 7.1).
- 3.1, tests: `tests/shell.test.tsx` (55): the gate over the eight `shell.md` paths through the real route
  table and through a mount-counting probe (never mounted, not even once), the open paths and lookalikes,
  the mode and tab rules, each mode's chrome, the player count and its refresh, the Outline button, test
  mode and its newest Leave handler, the skip link in each mode, one `main` on every routed screen,
  `moduleFacts`, and no `prefers-color-scheme` or hex colour in `Shell.tsx`. **The real-route walk uses
  `useRoutes` inside a `MemoryRouter`**, not `createMemoryRouter`: under jsdom a data router's navigation
  builds a fetch Request whose AbortSignal undici rejects, so the redirect never lands (an unhandled
  rejection and an empty body). `tests/updates.test.ts` gains one test (the reading, lab, quiz and task
  paths are allowed); its existing tests are untouched and `mayPrompt` needed no change. The gate tests
  passed against the old `Shell` too, since the gate already existed; the mutation checks are what prove
  them.
- 3.1, mutation checks (17 kept, each restored; the files compared byte for byte with saved copies after):
  gate removed (17 failed), open paths matched by prefix (1), the `/progress` route without `Shell` (3),
  the requested screen rendered beside the redirect (9), `/evaluate` not under Progress (2), tab bar in
  player mode (1), skip link not first (5), skip default not cancelled (1, after adding the
  `fireEvent.click(...) === false` assertion, since a MemoryRouter cannot show the hash jump), stale Leave
  handler (1), Outline button always shown (1), `preTaken` reading the post-test (2), refresh a no-op (1),
  a hex colour in `Shell.tsx` (1), `LegacyPage` rendering a second `main` (1), the player pattern without
  its segment boundary (1), test mode ignored (3), `moduleFacts` dropping completed outcomes (4). One
  mutation of mine changed nothing and was discarded. **Trap for the next mutation script on this
  machine:** Python's text-mode write turns LF into CRLF, so restore from byte copies, not from the script.
- 3.1, browser check (epas-dev, light scheme). **390 x 844:** cleared site data and opened
  `#/m/m1/lo/lo3/r2`: landed on `#/consent` in bare mode (brand only, no tabs, no code, no tab bar), skip
  link first; "I agree" landed on `#/` (Home), as today's gate does. Home: top bar 52px,
  `rgba(245,243,238,0.82)` with `saturate(1.8) blur(16px)`, tabs and code hidden, tab bar fixed at y 786
  and 58px tall, Learn current (ink, 700), Labs and Progress `--ink-3` at 500, shell padding-bottom 58px.
  Real Tab presses: Skip to content (shows at 8,8 with its ring), the brand, then the page. `#/m/m1/lo/lo1`:
  player mode, no tab bar, app bar hidden, player bar 52px on the white material reading "Module 1" over
  "0 of 10 items done", close link 44 x 44 "Back to the module" to `#/m/m1`. Twelve routes (`/`, m1, m9,
  labs, a lab, progress, evaluate, teacher, t1, the pre-test page, an m4 lesson, a 404): `scrollWidth`
  390, one `main`, the right tab current. **1280 x 800:** cleared data, same deep link, consent, "Use the
  app without taking part", Home. Tab: skip link, brand, Learn, Labs, Progress, each `:focus-visible` with
  the accent ring fully visible (after the inset fix above); the code shows at the right. Enter on the
  skip link focused `main#main` and left the hash at `#/progress`; the next Tab reached the first link in
  the page. Player route: the app bar (`topbar--player`) with Learn current, player bar hidden, no tab
  bar. Ten routes with no horizontal overflow. No console errors. **Not seen in the running app:** test
  mode and the Outline button (nothing uses them until 4.5 and 4.1; the suite covers them), the update bar
  with a real pending worker (component unchanged), and the translucent-bar scroll check on a phone (still
  3.5's, handover 1.3).
- 3.1 checks: `npm test` 1051 of 1051 (995 plus 56), `npx tsc -b` clean, `tests/content-freeze.test.ts`
  untouched and passing.
- 2026-11-16, task 3.2 (Opus 5.5): `src/App.tsx` now has `/m/:moduleId/lo/:outcomeId` (the redirect),
  `/m/:moduleId/lo/:outcomeId/:itemId` and `/m/:moduleId/task/:taskId`, each `<Shell><LegacyPage>`. The test
  path and every other path are unchanged. `src/lib/updates.ts` needed no change. Files beyond the plan's list:
  `src/routes/Player.tsx` (new: `Player`, the placeholder, and `OutcomeRedirect`), three pure lookups added to
  `src/lib/course.ts`, `tests/routes.test.tsx` (new, 25 tests) and 10 tests in `tests/course.test.ts`.
  `tests/updates.test.ts` gained 3 tests, one of which walks **every route `moduleOutline` builds** for all nine
  modules (reading, lab, quiz, task may prompt, with and without a trailing slash; both tests never).
- 3.2, the engine additions (CLAUDE.md: behaviour worth testing goes in an engine), **4.1 should use them**:
  1. `outcomeItem(outline, outcomeId, itemId)`: the reading, lab or quiz a player route names. It checks
     `item.outcomeId` as well as the key, because a task's key is `task/<id>`: a lookup by
     `` `${outcomeId}/${itemId}` `` alone served the bench task at `/m/m2/lo/task/t1` (mutation C1 below).
  2. `taskItem(outline, taskId)`: a bench task only in its **home** module, so `/m/m1/task/t1` is not found
     (t1 lives in m2) and the row that ticks is always the one in the home module (2.5's note).
  3. `outcomeEntry(outline, outcomeId, facts)`: the redirect target, "the outcome's first item that is not
     done, or its first item" (`player.md`). **Locked counts as not done**, so before the pre-test the redirect
     lands on the first item and the player shows its lock; with old progress and no pre-test it lands on the
     first locked item, never back on a done one. Null for `start`, `finish`, `task` and any unknown id, so
     those show the not-found card rather than redirecting to a test.
- 3.2, **decision: the placeholder renders the real bodies**, so nothing became unreachable between this task
  and Phase 4: a reading renders the derived reading's blocks through `BlockRenderer`; a lab renders one
  `interactive` block with exactly the item's `simId` and `config` and the module's id (held by a test with
  the registry mocked); the quiz is today's `Quiz`, whose `onFinish` still calls `markOutcomeComplete` and goes
  to the module page; a task renders today's `TaskSheet` (its own `h1`, so the player prints no second one).
  Three things in it are what `player.md` and the plan's traps require, and **4.1 must keep them**: the item is
  looked up from the params on every render; the body is `key`ed by `item.route`; and a locked item renders only
  the lock card ("This opens after the pre-test", primary "Take the pre-test" to `/m/<m>/test/pre`), so a
  deep link mounts nothing of a lesson, a lab or a quiz before the pre-test. A done item is never locked. The
  not-found card says "Not found" with "Back to the module page" (or "Back to home" for an unknown module).
  There is no Next button yet, so nothing marks a reading done and the redirect keeps landing on the first
  reading until 4.1. Styling is minimal (720px column, the kit's `Card` and `ButtonLink`); 4.1 owns the frame.
- 3.2, **`src/routes/LessonReader.tsx` is no longer routed but is not deleted**: `tests/quiz-flow.test.tsx`
  (0.2's characterisation of the quiz) still drives `Quiz` through it. 4.4 should move that suite onto the
  player's quiz route, deliberately, and then delete `LessonReader.tsx` (7.1 at the latest). The old module page
  still links `/m/:m/lo/:o`, which now redirects into the player (`replace`, so Back does not bounce).
- 3.2, `tests/routes.test.tsx` walks the real route table with `useRoutes` in a `MemoryRouter` (3.1's reason).
  It mocks `src/interactives/registry` so **every** `simId` returns **one shared probe component**: the keying
  test only means something if two different labs would otherwise be the same element in the same place (a
  probe per `simId` remounts anyway). 4.1's `tests/player.test.tsx` may absorb these tests; it should not drop
  the lock, key, home-module and outcome-route ones.
- 3.2, red first: the route suite failed 21 of 25 against the old table (then 23 of 25 once the catch-all
  heading "Not built yet" was counted as unresolved, since two tests had passed on it), and the engine tests
  failed 10 with the three functions removed. Mutation checks (each restored from byte copies; `git status`
  clean after): `Player.tsx`: body not keyed (1 failed), never locked (4), lock ignoring done (2), body mounted
  hidden under the lock card (3), redirect without `replace` (1), unknown outcome redirected to the module page
  (1), lab `config` replaced by `{}` (1), ids seeded in a `useState` initialiser (3); `course.ts`: `outcomeItem`
  by key only (2), entry always the first item (2), entry over the pre-test too (7), entry skipping locked items
  (**survived at first**: on real data a locked item is never behind a done one before the pre-test unless old
  progress exists; a test with old progress and no pre-test now kills it, 1), a task served outside its home
  (1); `updates.ts`: silence by "contains /test/" (1), no trailing slash (3), the player silenced (3), `pre`
  only (3).
- 3.2, browser check (epas-dev, light scheme; the pane's screenshots lagged a navigation behind, so the
  observations are JS reads of the live DOM). **390 x 844:** cleared site data, opened `#/m/m1/lo/lo1`: the gate
  sent it to `#/consent` (bare chrome); "Use the app without taking part" led to Home. Then `#/m/m1/lo/lo1`
  landed on `#/m/m1/lo/lo1/l1` with the lock card (no pre-test), `#/m/m4/lo/lo2` on `#/m/m4/lo/lo2/l1`, the
  quiz route on its lock card; `#/m/m2/task/t1` shows the t1 sheet (never locked); `#/m/m1/task/t1`,
  `#/m/m1/lo/nope`, `#/m/m1/lo/lo1/nope`, `#/m/zz/lo/lo1` and `#/m/m2/lo/task/t1` show "Not found";
  `#/tasks/t1`, `#/m/m1/test/pre` and `#/m/m1` unchanged. Player routes get the player bar and no tab bar (3.1's
  chrome), an unknown module's route app chrome. `#/progress` then `#/m/m1/lo/lo1` then Back returned to
  `#/progress`. Lock card 342px wide at x 24, "Take the pre-test" `btn btn--primary` to `#/m/m1/test/pre`.
  With a pre-test attempt added to the store by hand (debug only): the reading `m1/lo3/l1` shows its text, the
  lab `m1/lo3/l1-lab1` mounts the multimeter canvas, `m1/lo1/quiz` shows the questions, `#/m/m1/lo/lo3` lands on
  `l1`. `scrollWidth === clientWidth` on every one. **1280 x 800:** the same redirects (`m1/lo1`, `m4/lo1` to
  `l1`), the lab with its canvas, `m9/task/t8` the t8 sheet, `m9/lo1/zz` "Not found", the quiz; the article at x
  36, 720px wide; `topbar--player`, player bar hidden; `scrollWidth === clientWidth` (1265, the vertical
  scrollbar). No console errors.
- 3.2 checks: `npm test` 1089 of 1089 (1051 plus 38), `npx tsc -b` clean, `tests/content-freeze.test.ts`
  untouched and passing.
- 2026-11-16, task 3.3 (Sonnet 5.5): `src/routes/Home.tsx` (new) is the route `/`, `<Shell><Home /></Shell>` with no
  `LegacyPage` (`src/App.tsx`, two lines). CSS added to `src/index.css`: `.display`, `.sub`, `.page`, `.split*`, the
  `.lead-*` rules, the foot of an index. `.index-*`, `.scale*` and `.card.lead` already existed. **Files beyond the
  plan's list:** `src/lib/course.ts` gained `homeView(all, surveyAnswered)` (plus the `Home*` types), because the
  plan says state the screen needs goes in the engine with a test: heading per state, the lead's words, the Next
  box, the primary label and target, each row's meta and ticks, the "n started" count. `tests/home.test.ts` (22,
  engine) and `tests/home.test.tsx` (11, the real route table). `moduleFacts` is the only reader, so every count
  agrees with the player bar.
- 3.3, decisions: (1) **"Not you?" is kept**, as a quiet line at the foot of the module index ("Working as
  <code>. Not you?", then the confirm and "Clear and start a new participant"). `home.md` does not mention it, but
  `ModuleMap.tsx` is where it lived and 3.5 deletes that file; losing it would let two students on a shared phone
  share one participant record (the comment in the old file says why). Nothing else in the app calls `resetAll`.
  If the design wants it elsewhere (Progress?) move it then; do not drop it. (2) **Lead card, not started:** the
  words read "Not started • t items • about m min" and the lead's scale shows no blue tick, same as a not-started
  row (`home.md`: "every tick short"). A module is started when one counted item is done (the pre-test counts), so
  taking only the pre-test already shows a blue tick. (3) **"Take the pre-test"** only when the lead module is
  `in-progress` and its next item is the pre-test (old progress, no pre-test); first run and between modules say
  "Start". (4) **The Next box is a link to the same target as the button, with `tabIndex={-1}`** so a keyboard or
  screen reader user meets one control, not two with the same name; the box is the mouse and touch target the spec
  asks for. (5) The survey-answered test is copied from `Progress.tsx` (all items numeric and a string
  `respondent`); a shared helper would be better, 7.1 can lift it. (6) Lead `h2` and `.sub` follow the mockup; the
  primary button renders the inked kit `ButtonLink` and `ArrowRight` with class `fwd`, so the hover nudge works.
  `ModuleMap.tsx`, `ToolBoard.tsx`, `board.ts` and the `.rack`, `.map-hero` CSS are now unimported but **not
  deleted** (3.5 does it).
- 3.3, mutation checks (each restored from byte copies, `diff` clean): in-progress pre-test label as "Continue" (2
  tests failed), not-started modules keeping a blue tick (3), "n started" counting only in-progress (2), complete
  state ignoring the survey (2), "Start" only on first run (2), minutes/words branch broken (3), the Evaluate/Progress
  choice, a row scale given a `label` (4), the primary button made secondary (5), a not-started row linking
  elsewhere (2). Two survived at first: the lead's started threshold (`done > 1`, survived because every test had 2
  items done) and the lead aria-label number (`lead.number + 1`); a one-item-done test and a named-progressbar
  assertion now kill both.
- 3.3, browser check (epas-dev, light scheme; screenshots lag one navigation behind in the pane, so figures are JS
  reads of the live DOM, and the images were taken after a pause). **390 x 844:** cleared storage, consent
  ("Use the app without taking part") landed on Home: `h1` "Start your course", the sub line, the lead card for
  Module 1 ("Not started • 10 items • about 55 min", Next box "Pre-test / Next • Test • 3 questions"), one primary
  "Start" to `#/m/m1/test/pre`, nine rows, "0 of 9 started". `scrollWidth === clientWidth` (390). At the end of
  the scroll the "Working as" foot bottom is at 714 and the tab bar top at 786, so the bar does not cover the last
  row. Start opened the Module 1 pre-test (today's page: there is no intro state until 4.5, so "intro" is the
  existing test page with its instructions and "Answer all 3 to submit"); answering the three and submitting
  recorded 3 attempts. With the first reading marked in the store by hand (nothing in the UI marks a reading until
  4.1): `h1` "Pick up where you left off", "2 of 10 items done • about 52 min left", `aria-valuenow` 2 of 10 with
  2 long ticks and 1 blue, row 1 "Week 1 • 2 of 10 items done", "1 of 9 started", primary "Continue" to
  `#/m/m1/lo/lo1/quiz`, and clicking it landed there. **1280 x 800:** two columns (443 and 621 px), `.split-aside`
  `position: sticky`; scrolled 500 px the statement and lead card stayed (top 96, bottom 686 of 800) while the
  rows scrolled away; tab bar hidden, top tabs with Learn current; `h1` 56px. With every module completed by hand:
  "Course complete", "All 9 modules complete" with the green check, primary "Evaluate the app" to `#/evaluate`, no
  Next box, "9 of 9 started", every scale `is-complete`. **Seen and fixed:** the row's check icon sat on its own
  line (preflight makes `svg` a block); `.row-check` is now `inline-block`. No console errors seen (not read
  separately). **Not seen:** the "Not you?" confirm in the browser (tests cover it), the between-modules state in
  the browser (tests cover it), dark scheme (there is none), a real phone.
- 3.3 checks: `npm test` 1122 of 1122 (1089 plus 33), `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched
  and passing.
- 2026-11-16, task 3.4 (Sonnet 5.5): `src/routes/ModuleOverview.tsx` is rewritten to the spec and routed as `<Shell><ModuleOverview /></Shell>` (no `LegacyPage`, `src/App.tsx` one line). New: `src/ui/outline/OutlineRows.tsx` (the row list the side outline will reuse: a link row, or a locked `div` with `aria-disabled` and a third line) and `.outline-item`, `.module-head` CSS in `src/index.css`. **Files beyond the plan's list:** `src/lib/course.ts` gained `outlineRows`, `moduleView`, `LOCK_REASON` and the `ModuleView`/`OutlineRow` types (state the screen needs goes in the engine, as in 3.3); `tests/module-view.test.ts` (14, engine) and `tests/module-page.test.tsx` (12, the real route table). The competency-line rule in `tests/course-content.test.ts` already existed from 2.4 and is untouched; the page test adds that every printed line is `Competency: ` plus a string of that module's `competencies`.
- 3.4, decisions: (1) **Tests were written after the engine code, not before** (I wrote `moduleView` first), so there was no red run; instead every guard was mutation-checked (below). (2) Page states: `not-started` (nothing counted done; a ticked bench task alone does not start it), `pre-done` (the pre-test is the only counted item done: "Start the first lesson"), `in-progress`, `complete`. A module with work recorded but no pre-test (old progress) reads "Start the pre-test". (3) The current row is `firstOpenItem`, the same item Continue opens, so at most one row is current and none when complete. (4) Section counts are over counted items only, so a task row adds nothing to "d of t". A test row already sat reads "Test • Done" (7.3). (5) Complete: the lead card holds only a secondary "Review the module" (to the first reading or lab), "Complete" with the check under the scale, no primary on the page. (6) Not-found is a local card (same words as `Player.tsx`'s, which is not exported); 3.5 or 4.1 may share one. (7) Done and current rows carry visually hidden "Done. " / "Up next. " before the title, because the status icon is decoration. (8) The "Not you?" reset stays on Home. `ModuleMap.tsx`, `ToolBoard.tsx`, `board.ts` are still unimported and undeleted (3.5). `toolFor` is no longer imported by `ModuleOverview`.
- 3.4, mutation checks (each restored from byte copies, `git diff` clean): lock reason nulled (2 failed), reason on open rows instead of locked (2), "prepares you for" listing every task including this module's (2), "Review the module" made primary (2), "Start the first lesson" renamed (2), current row never set (5), section counts over all items (1), locked row drawn as a link (3), competency line replaced by the section name (1). **One survived at first**: rows sorted by state in the route (the test only had the pre-test done, a section of one row); the order test now marks a reading done as well, and kills it.
- 3.4, browser check (epas-dev, light scheme; screenshots come back cropped in the pane, so figures are JS reads of the live DOM). **390 x 844**, cleared storage and declined research: Module 1 `h1` at 36px, "Module 1 • Week 1", scale and "0 of 10 items done • about 55 min left", lead card "Pre-test / Next • Test • 3 questions" with one primary "Start the pre-test" to `#/m/m1/test/pre`; five sections with counts "0 of 1", "0 of 2", "0 of 3", "0 of 3", "0 of 1"; nine rows locked, each `aria-disabled` with "Opens after the pre-test", the only link the pre-test (current ring); three competency lines; "prepares you for" with Tasks 1 and 2 (`#/tasks/t1`, `#/tasks/t2`, "in Module 2"); `scrollWidth` 390, tab bar shown. After submitting the three pre-test questions and returning with no reload: 0 locked, 10 open rows, pre-test "Done. Pre-test / Test • Done", primary "Start the first lesson" to `#/m/m1/lo/lo1/l1`, that row current, "1 of 10 items done". Module 2: "Finish the module" holds Task 1 and Task 2 as open links to `#/m/m2/task/t1` and `t2` and the post-test locked; no "prepares you for". **1280 x 800:** two columns (443 and 621 px), the statement column `position: sticky` (top 128 to 96 after scrolling 600 px), `h1` 56px, tab bar hidden, `scrollWidth` 1265, the "prepares you for" rows read as in the mockup. **Not seen:** the complete state in the browser (the page test covers it), dark scheme (none exists), a real phone.
- 3.4 checks: `npm test` 1148 of 1148 (1122 plus 26), `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-16, task 3.5 (Opus 5.5), the Phase 3 review. Read the whole phase diff (`9c40c2e..HEAD`: 3.1 to 3.4)
  against `screens/shell.md`, `home.md`, `module.md`, `product.md` 3 to 6, `data.md` 3 and `design-system.md` 1,
  6, 7.1 to 7.6, 7.12, 11, 12 and 14. Every file was where the plan said.
- 3.5, **deleted:** `src/routes/ModuleMap.tsx`, `src/ui/board/ToolBoard.tsx`, `src/lib/board.ts` and
  `tests/board.test.ts` (nothing imported any of them), and the board CSS in `src/index.css` (`.board`, `.lamp`,
  `.slot`, `.board-opening`, the `lamp-on` and `outline-in` keyframes, `.map-hero`, `.map-lede`), so the bare
  `.outline` name is free for 4.1 (1.2's note). **Kept:** `src/ui/board/tools.ts` (the lesson reader still draws
  it); its two tests moved unchanged to `tests/tools.test.ts`. `.rack` and `.rack--labs` stay, because
  `Labs.tsx` still uses them (5.1 or 7.1 removes them); `--lamp` stays, `tests/tokens.test.ts` pins it as a legacy
  alias. CLAUDE.md's engine table still lists `board.ts`; 7.2 already names that edit (not a conflict: CLAUDE.md
  describes the code, it does not forbid deleting it).
- 3.5, **defects found and fixed** (tests first, each red before the fix, and each fix reverted afterwards to
  watch the test fail again):
  1. **A complete module offered a primary "Continue" to an unticked bench task.** `moduleView` took the next
     item from `firstOpenItem`, which includes bench tasks (2.2's decision 3), so in a module that is the home
     of a task (m2, m4, m9) "every counted item done" showed the words "Complete" beside a primary "Continue"
     to the task, a raised "Up next" task row and a Next box. `module.md` says a complete module has no primary
     on the page. 3.4's complete test used Module 1, which has no task of its own. Now a complete module has no
     target: secondary "Review the module", no Next box, no current row; the task rows stay open links in
     "Finish the module". Test: every module complete with its tasks unticked (red on the old code). Since
     nothing in the UI ticks a task until 4.6, every task-home module would have shown this to every student
     who finished it. Seen in the browser on m2 at 390 px after the fix: "Complete", one `btn--secondary`, no
     primary, no current row.
  2. **The module page's scale disagreed with Home's for a module not started.** Home drew no blue tick on a
     module with nothing done (3.3's decision 2, `home.md` "every tick short"); the module page drew the first
     tick long and blue, against `module.md` "Not started: every tick short". `moduleView` now uses the same
     `railTicks` as `homeView`. The old test was named "every tick is short" but only checked that no tick was
     done; it now checks every tick is `todo`. A new block holds that the module page's ticks equal Home's row
     ticks for every module in four states (nothing done, pre-test only, pre-test and a reading, everything).
     Mutation: back to `scaleTicks` fails 2.
  3. **`aria-label` on a plain `div`** (both lead cards: "Continue", "Next item", "Review") is a prohibited
     attribute on a generic element and most screen readers drop it. Both now carry `role="group"`. No test
     (markup only); `tests/home.test.tsx` still finds the card by its label.
- 3.5, **exploit family on the new surfaces.** I collected every string Home and the module page draw
  (`homeView` and `moduleView` for all nine modules, before and after a pre-test: 413 distinct surfaces: section
  names, competency lines, item titles and metas, the Next box, button labels, "prepares you for" titles and
  metas, row metas) and searched them for all 56 bank keys and every formative mcq key, whole word under 12
  characters and substring from 12, with and without a leading article: **no hit**. Competency lines and bench
  task titles, which 2.4's guard does not read, are clean too. Lists: Home's rows are course order, the module
  page's rows outline order, "prepares you for" task order; none is an answer pool. The scale shows done or not
  done only, and a sat test row says "Test • Done" with no score. Test mode, the Outline button and the drawer
  are not drawn by anything yet (4.1, 4.5).
- 3.5, **found and NOT fixed: legacy lesson titles that point at a bank key, now on the module page before the
  pre-test.** These are content, not chrome, and Phase 6 rewrites every one under `lessons.md` rule 8; nothing
  reaches students before 7.3. But the module page now prints every lesson title beside "Start the pre-test",
  which is a stronger exposure than `master` (where a title was seen only inside the lesson). By my reading:
  - **m2 lo2 "Heat the joint, not the solder"**: both forms of m2-c2 have a key about the joint not reaching
    temperature (A "not brought up to temperature together", B "the iron touched the pad only") and no
    distractor about heat. Strong. **6.2 must rename it.**
  - **m9 lo6 "Testing by changing what it senses"**: b-m9-c5-b's key is "only a reading that changes when you
    warm it proves it responds". Strong, and it is printed in the same module. **6.9 must rename it.**
  - Weaker, for 6.4 and 6.9 to judge: m4 lo1 "How a heating appliance protects itself" (m4-c2-a key: whether the
    thermal cutout operated); m9 lo3 "How a board keeps the mains away from the logic" (m9-c3-a key: a relay
    switches a load the board could not carry).
  The verbatim guard cannot see these (no key text is in them). 6.11 and 7.3 should re-read every title against
  the bank the way rule 8 says, by meaning.
- 3.5, the rest of the phase **read clean**: the gate (unchanged `OPEN` list, exact paths, nothing mounted before
  the redirect, every route in the exported table under `Shell`); the four modes; the tabs and `aria-current`;
  the player routes, lock card, keying and home-module task lookup; `homeView` against all five `home.md` states;
  `moduleView` against `module.md` (apart from 1 and 2 above); `moduleFacts` (read only, damaged entry reads as
  nothing). No `prefers-color-scheme` and no hex colour in `Shell.tsx`.
- 3.5, browser check (epas-dev, light scheme; the pane was hidden, so every figure is a JS read of the live DOM
  and real key presses were refused). **390 x 844:** cleared storage, `#/m/m1/lo/lo3/r2` landed on `#/consent`
  in bare mode with "Skip to content" the first focusable element; declined, landed on Home. Every tab and
  route (`/`, `/labs`, `/progress`, `/evaluate`, `/teacher`, `/tasks/t1`, `/labs/multimeter`, a 404) and all nine
  module pages: `scrollWidth` 390, nothing past the right edge outside a scroller, one `main`, the right tab
  current, the tab bar shown. Each module page: one primary ("Start the pre-test"), every reading, lab and quiz
  row locked with its reason, only the pre-test and task rows links, the pre-test row current, the primary's
  bottom at 540 (above the fold); m4 and m9 (the most rows) fine. Home: one primary, "0 of 9 started", the
  "Working as" foot bottom 714 against the tab bar top 786. After sitting the m1 pre-test through the page: the
  module page "Start the first lesson" to `lo1/l1`, that row current, 0 locked; Home "Continue" there; with the
  first reading marked in the store by hand, both say "2 of 10 items done • about 52 min left" with the same
  ticks, and "Continue" goes to the quiz. m2 (not started) now shows no blue tick. Player routes: player bar,
  no tab bar; `#/m/m2/lo/lo1` redirects to `l1` and shows the lock card; `#/m/m1/task/t1` "Not found". Every
  link and button on Home, m2 and a player route is at least 44 x 44. **320 x 700:** Home, m4, m9 and two
  player routes, no sideways scroll. **200 percent root text** at 390: Home, m9, a reading, no sideways scroll.
  **1280 x 800:** every tab and route as above with no overflow and no tab bar; each module page split 443 and
  621 px, `h1` 56px, the statement sticky (top 128 to 96 after scrolling; the tallest aside, m1 and m9, ends at
  710 of 800). Console: only Vite HMR websocket noise.
- 3.5, design checklist (section 14), Phase 3 screens (Home, module page, the shell). **Pass:** what to do next
  without scrolling at both widths; one primary (or none on a complete module page); nothing above a title; the
  split and sticky statement at 1280; only section 3 sizes; tabular numbers on counts; the same row on every
  module page and the same scale on Home and the module page (after fix 2); white only on the lead card and the
  current row; blue only on links, the current tick, the current ring and focus; no red anywhere on these
  screens; locked rows say why; the longest title (m9) wraps in balance at 36 and 56px; 44px targets; no sideways
  scroll at 320 or at 200 percent; no animation on arrival. **Not checked, and why:** hover, pressed and focused
  states by hand, keyboard order and the focus ring (real key input was refused with the pane hidden; 3.1 did
  these with real Tab presses and nothing in the shell changed since); reduced transparency, more contrast and
  forced colours (the CSS rules exist, but the tools cannot emulate those media features); the landing tick
  (4.1); `mockups/components.html` was not rebuilt because no token changed. **One risk noted:** at 1280 the
  sticky statement on m1 and m9 is 614px tall; on a laptop window under about 720px tall its button would sit
  below the fold until the end of the page. Not seen at 800; 4.1 or 5.6 may want a `max-height` check.
- 3.5, **the translucent-bar scroll check is still owed, and the teacher needs to know.** No phone was available
  to this session. The proxy failed outright: with the pane hidden the page gets no animation frames, so a
  scripted scroll timed by `requestAnimationFrame` never finished (1.3's run got throttled frames; this one got
  none). The bars were **not** made solid. Someone must scroll Home and a module page on the oldest Android phone
  the class uses, with the top bar and tab bar over the content, and make the bars solid (the two tokens,
  `design-system.md` 6) if it stutters. 4.7 must do the same with the player bars.
- 3.5 checks: `npm test` 1146 of 1146 (1148 minus the 9 board tests, plus 2 moved tools tests, 1 complete-module
  test and 4 tick-agreement tests), `npx tsc -b` clean, `npm run verify:offline` passed (22 files, 9 fonts),
  `tests/content-freeze.test.ts` untouched and passing, the gate test (`tests/shell.test.tsx`) passing.
- 2026-11-16, Phase 3 coordinator (Opus 5.5), after 3.5: re-ran `npm test` (1146 of 1146) and `npx tsc -b`
  (clean) on `05f972a`. **Decision:** the lesson titles 3.5 found hinting at bank keys are written into the
  Phase 6 table's "Watch for" cells for 6.2, 6.4 and 6.9, so the writing tasks see them without reading
  this far. **Owed to the teacher, still:** the translucent-bar scroll check on the oldest Android phone the
  class uses (1.3, 3.5 could not do it; 4.7 repeats it for the player bars).
- 2026-11-16, task 4.1 (Opus 5.5): the player frame. `src/routes/Player.tsx` (rewritten: `Player` looks the
  item up from the params on every render and hands it to `PlayerFrame`, which stays mounted across items;
  the body is still keyed by `item.route`; the lock card still mounts nothing of the item),
  `src/ui/outline/Outline.tsx` (new: the side outline and, below 1024 px, the same `aside#outline` as a modal
  drawer), `src/ui/player/NextBar.tsx` (new), `src/ui/outline/OutlineRows.tsx` (new props `className`,
  `currentPrefix`, `landingKey`, `onSelect`; the module page's defaults are unchanged), player CSS in
  `src/index.css`. **Files beyond the plan's list:** `src/lib/course.ts` gained `playerView` (and the
  `PlayerView`, `PlayerAction`, `PlayerEffect`, `PlayerTick` types): the bar's one action per item and state
  (7.5's table), Previous, the outline's sections with the item on screen as the current row, the head words
  and the ticks, so the route decides no label of its own. `src/App.tsx` drops `LegacyPage` on the two player
  routes and the outcome redirect (the not-found card now brings its own `.page`). `src/ui/kit/ProgressBar.tsx`
  learned a tick's `land` flag. `tests/setup.ts` stubs `window.scrollTo` (jsdom only prints "Not implemented").
  `tests/routes.test.tsx`: two whole-course walks got a 30 s timeout (every item now renders the outline, and
  one timed out at 5 s in the parallel run), and "names the item in its heading" reads `.item-meta`, because
  the outline prints every row's meta too.
- 4.1, **`src/routes/LessonReader.tsx` is NOT deleted**, against the plan's Files line. `tests/quiz-flow.test.tsx`
  (0.2's characterisation of the quiz) imports it, and 4.4 must run that suite "unchanged"; 3.2's note already
  sent the move and the deletion to 4.4 (7.1 at the latest). Deleting it here would have meant rewriting a
  characterisation suite two tasks early. Not a CLAUDE.md conflict.
- 4.1, decisions:
  1. **Previous never leads into a test.** On a module's first reading the item before is the pre-test, and the
     test page today lets a taken test be sat again, replacing the run the gain is computed from. So `prev` is
     null when the previous item is a test, and the bar shows no Previous there. (The outline's done pre-test
     row is still a link to the test page, as on the module page; 4.5's Before state should make an accidental
     retake impossible to start by one tap.)
  2. **A locked item shows no next-item bar.** The lock card holds the one primary ("Take the pre-test").
  3. **Bench task:** "Go to next item", navigation only (4.6 adds "I have done this task" in the body).
  4. **The quiz in 4.1:** not submitted shows a quiet "Skip for now" (navigation only, writes nothing). The
     quiz's own "Mark this outcome complete" still calls `markOutcomeComplete`, then goes to `view.after`, the
     next item (it went to the module page before). After m1 lo3's quiz that is the post-test page. Wiring
     "Check answers" and "Go to next item" into the bar is 4.4's, since `Quiz.tsx` holds the submitted state.
  5. **The landing moment** (design-system.md 5) is in: "Go to next item" on a reading and "Mark lab as done"
     land that item's tick in the outline's scale and pop its check, **only for a pointer press** (`detail > 0`,
     so not for Enter or Space), only when the item is done, and never on a reload: the history state the page
     was opened with is remembered and ignored. The Phosphor `CheckCircle` fill is one path, so the check fades
     and scales in (`check-pop`) rather than drawing its stroke as the mockup's two-element icon does.
  6. **Sections:** from 1024 px all open; below it only the current item's section starts open, and moving to
     an item opens its section. The outline's current row is the item on screen (`aria-current="true"`, no
     hidden "Up next."), not `firstOpenItem` as on the module page.
  7. **"Hide the outline"** from 1024 px is remembered in a module variable (until reload), never in storage,
     so the storage guard holds. Focus goes to "Show outline", and back to the outline's close button.
  8. **Focus on item change** moves to the new `h1` (not on first arrival), after `window.scrollTo(0, 0)`; the
     h1 gets `tabindex="-1"` and shows no ring unless `:focus-visible`. The reading `h1` is now sized
     (`--text-2xl`, 40px at 1280): it was 17px, since preflight flattens headings and nothing sized it.
  9. **Drawer:** `role="dialog"`, `aria-modal`, `aria-label="Module outline"` only while open below 1024 px;
     `inert` while closed. Focus goes to its close button; Tab and Shift+Tab wrap; a `focusin` listener pulls
     focus back in; Escape, the close button and the scrim close it; focus returns to the shell's Outline
     button **after** the drawer has stopped trapping (a pending-focus ref read in an effect; returning it in
     the click handler was pulled straight back in, mutation M11); `body.outline-open` locks the scroll and is
     removed on close and on unmount. Choosing a row closes it and the new `h1` takes focus.
- 4.1, tests: `tests/player-view.test.ts` (20, engine) and `tests/player.test.tsx` (25, the real route table).
  Red first: 37 of 44 failed against the 3.2 placeholder (the 7 that passed were lock and lab-props tests the
  placeholder already met). **Mutation checks (31, all killed; each restored from a byte copy, and a check that
  every original text is back in its file):** ids seeded in a `useState` initialiser (5 failed), body not keyed
  (**survived at first**: both quizzes reset anyway and a reading body is stateless; a lab-to-lab move through
  the outline now counts mounts, 1), locked item mounting its body (3), next on a reading also completing the
  outcome (1), marking nothing (1), every go action marking (1), the lab mark not re-rendering (2), no `h1` focus
  (2), drawer not closed on a row choice (1), no scroll to top (1), focus returned inside the trap (1), Escape
  ignored (1), no Tab wrap (1), no Shift+Tab wrap (1), no scroll lock (1), lock not released (4), no initial
  focus (1), focus allowed out (1), always a dialog (4), dead scrim (1), every section open below 1024 (1),
  current section not opened on a move (1); engine: Previous into a test (2), unmarked lab as primary (1),
  Skip marking (2), current row as the first open item (4), locked next not checked (1), a done reading marked
  again (2), land without done (1), blue tick on a module not started (1), a locked item offering an action (1).
  The session was stopped twice mid-run; the second time two mutations (M2, M7) were found still applied and
  were restored by hand before anything else ran, and the runner now restores a leftover on start.
- 4.1, browser check (epas-dev, light scheme; figures are JS reads of the live DOM, key presses real).
  **390 x 844:** cleared storage, deep link `#/m/m1/lo/lo3/l1` went to consent; declined; the deep link then
  showed the lock card, no next bar, player bar "0 of 10 items done". Sat the m1 pre-test through the page.
  **`m1/lo3/r2` does not exist until 6.1, so `m1/lo3/l1` was read instead:** white column, next bar fixed at
  777 to 844 (Previous 44 x 44, "Go to next item" 304 x 50), the last block ends at 704, above the bar;
  a real click on "Go to next item" stored `lo3/l1` only, opened the lab at the top with focus on its `h1`, the
  row's check `done draw`, one `.scale i.land`, bar "2 of 10". "Mark lab as done" (secondary) made it "3 of
  10", turned into "Go to next item", and the canvas stayed (one canvas, not remounted). The drawer opened as a
  336 px dialog with the scrim, body overflow hidden, focus on "Hide the outline", the current section alone
  open; 12 real Tab presses over its 9 stops ended on the 4th, inside; Escape closed it, focus on "Open the
  outline", scroll released, `inert` set. The quiz: "Skip for now" quiet before submit; after "Check answers"
  and "Mark this outcome complete", m1's module page shows that section "3 of 3" and the quiz row "Done".
  **No WebGL** (`getContext('webgl*')` patched to null, then the lab reopened): no canvas, the flat meter with
  "Try 3D" in place. `scrollWidth` 390 throughout. **1280 x 800:** outline 340 px sticky at top 56, not a
  dialog, not inert, every section open; item column white, the article 656 px; next bar sticky, its row 576 px
  (845 px on a lab); app top bar, no player bar. "Hide the outline" (click) collapsed the column and focused
  "Show outline" at 40,72; Enter brought the outline back with the focus ring on its close button. No console
  errors. **Not done, and why:** full screen and back mid-run (the lab frame and its full-screen class are
  4.3's, nothing in 4.1 draws them); the drawer's slide seen in motion (the pane was hidden, so transitions do
  not run; the computed visibility right after closing still read "visible" mid-transition, while `inert` and
  the off-screen transform were already set); the translucent next bar on a phone (still owed, 4.7).
- 4.1 checks: `npm test` 1191 of 1191 (1146 plus 20 plus 25), `npx tsc -b` clean,
  `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-17, task 4.2 (Sonnet 5.5): the reading body. `src/ui/blocks/BlockRenderer.tsx` (rewritten) now renders `heading` (a real `h2`), `example` (`.card.example`: run-in "Worked example.", given, numbered steps, "Result."), `terms` (`dl.terms`), `diagram` (looks `diagramId` up in `DIAGRAMS`; `figure.diagram` with `role="img"` and the block's `alt` on a wrapper, caption under it; **an unregistered id draws nothing**, the guard is what fails it) and a `steps` `title` (`h3`, then `ol.steps`). The safety callout carries `role="note"` and `aria-label="Safety"`; callout text is now a `p` inside `.callout`. Tables use `.table-wrap`; the old inline styles are gone except the muted "not available yet" line. `src/ui/player/ReadingBody.tsx` (new) draws `learn` under "What you'll learn" and `summary` under "Key points", and neither when the list is empty, so a legacy lesson shows no empty box. `src/content/diagrams/index.ts` exports `DIAGRAMS` (empty, `Record<string, ComponentType>`), the name 2.4's guard reads. `Player.tsx` calls `ReadingBody` (one line). CSS in `index.css` after `.reading h3`: body type at `--text-md`, `h2` and `h3` sized from the scale, `.terms`, callout paragraph margin. `.reading` is on `article`, never a `p`.
- 4.2, **a slip found in the browser and fixed:** my first body-type rule (`.reading :is(p, li, dd)`) also hit `p.item-meta` and made the meta line 17px; it is now `p:not(.item-meta)`, and the meta reads 15px. No test holds a font size; check it again if that rule moves.
- 4.2, **decisions:** (1) `terms` has no mockup; I drew it as a definition list on hairlines, term at 650, meaning in `--ink-2`. (2) Legacy `figure` blocks reuse `.diagram`. (3) `LessonReader.tsx` still renders `BlockRenderer` for old lessons and now gets the new styles; it is not routed. (4) The `learn` line ticks and the `summary` dots were already in `index.css` from 1.2.
- 4.2, tests: `tests/reading-body.test.tsx` (13). Red first (the modules did not exist). **Mutation checks, each restored from a byte copy (`diff` clean):** heading as `h3` (2 failed), callout without `role` (1), `learn` always drawn (1), `summary` always drawn (1), steps title dropped (1), terms as a `ul` (1), unregistered diagram drawing a stray `p` (**survived at first**: the test only looked for an `svg`; it now asserts `innerHTML` is empty, and kills it).
- 4.2, browser check (epas-dev, light scheme; screenshots come back cropped at 390, so figures are JS reads of the live DOM). The `lessons.md` sample was put into m1 locally through `tests/fixtures/course/good.ts` (`sampleOutcome()`), the pre-test sat through the page, and `m1.ts` was restored (`git status` does not list it). **390 x 844:** `m1/lo3/r2` and `r1`: one `h1`; `h2`s "What you'll learn", the three authored headings, "Key points"; learn has the 1px ink rule above and a hairline below (padding 18/22); body 17px, `h2` 22px, `h3` 19px (650), `h2` margin 52/12, `h3` 40/14; safety `role="note"`, `aria-label="Safety"`, fill `rgb(251,238,235)`, 14px radius, label 13px in `rgb(179,55,42)`; note and example on the paper fill, radii 14 and 18; example head "Worked example. A capacitor..."; steps numerals via counters, 40px in; the table's wrapper scrolls on its own (520 in 350) and the page does not (`scrollWidth` 390); th 13px over a 1px ink rule, first column 600. A legacy lesson (`m1/lo1/l1`) shows no learn box, no "Key points" and no `h2`. **1280 x 800:** outline and next bar present, article 656 wide with the paragraph column at 576, `h1` 40px, meta 15px, `h2` 24px, no sideways scroll beyond the existing 1265. **Not seen:** a `diagram` block and a `terms` block on screen (no content uses them until Phase 6; the unit tests render both), the safety icon against `mockups/player-reading.html` side by side (Phosphor `Warning` fill rather than the mockup's hand-drawn triangle), hover or focus states.
- 4.2 checks: `npm test` 1204 of 1204 (1191 plus 13), `npx tsc -b` clean, `tests/content-freeze.test.ts` and `tests/course-content.test.ts` untouched and passing.
- 2026-11-17, task 4.3 (Opus 5.5): the lab item and its frame. `src/ui/player/LabFrame.tsx` (new: the `.lab-frame`
  section, a 48px head with the lab's name and a quiet "Full screen" / "Exit full screen" button with Phosphor
  `ArrowsOutSimple` / `ArrowsInSimple`, and the body). `src/ui/player/LabBody.tsx` (new: the brief, the frame
  holding `getSim(simId)` with the item's `config` and the module's id, then "Your work in this lab is saved on
  this device."). `Player.tsx` calls `LabBody` instead of building an `interactive` block for `BlockRenderer`
  (no `onEvent`, as on `master`'s `LessonReader`). `registry.ts` was only read. **Files beyond the plan's list:**
  `src/lib/course.ts` gained `labName(simId)`, which returns the existing `LEGACY_LABS` title ("Multimeter lab",
  "Fault finding lab", "Activity" for match, hotspot and sequence...), so the frame head adds no new copy and can
  never name an exercise's answers; `tests/tokens.test.ts` (two new blocks).
- 4.3, decisions:
  1. **Full screen** is `is-fullscreen` on the same mounted `section` (`position: fixed; inset: 0; z-index: 50`,
     radius 0, the body scrolls on its own). The flag is `useState` inside `LabFrame`, which lives inside the item
     body keyed by `item.route`, so it ends with the item. While full screen the frame is `role="dialog"`
     `aria-modal="true"` (it covers everything, so the rest of the page must not be reachable), `Escape` on the
     document leaves (skipped if something already handled it; no simulation uses Escape today), a `focusin`
     listener pulls focus back to the toggle, Tab and Shift+Tab wrap, and `body.lab-fullscreen` stops the page
     scrolling; all of it is undone on exit and on unmount. Focus stays on the toggle across the switch.
  2. **The body has padding** (16px and the gutter below 768 px, 20px from 768): 7.13 says "at full frame width",
     which I read as no inner max-width; with no padding every simulation's text touched the frame edge.
  3. **White on white (1.3), done as the coordinator decided:** in both `Scene3D.tsx` files `readTheme` now takes
     the canvas and calls `getComputedStyle(canvas.parentElement ?? document.documentElement)`; its two call sites
     pass `canvas`. That is the whole edit (3 lines each, `git diff` shows nothing else). `.wb-view` sets
     `--surface: var(--surface-2)` (`#EEEBE5`), so the 3D ground and the view's own background are the warm grey.
     The "Reset view" button sat on `var(--surface)` and would have vanished into that grey: it is `--paper` now
     with its hairline and shadow, hover `--surface-3`. No colour literal added.
  4. **Found and fixed: the reading column's type leaked into every simulation.** 4.2's `.reading p`, `h2`, `h3`,
     `:is(p, li, dd)`, table and link rules reach anything inside the article, and the lab sits in the same
     article. A computed-style dump against the same exercise on its Labs page showed 28 of 449 elements of
     Service Mode changed (18px text to 17px, line heights) and the activities' `h3.label` going from 500 to 650.
     Every element rule of `.reading` now ends in `:where(:not(.lab-frame *))` (`:where` so no rule's specificity
     moves; `.reading .learn h2` and `.reading .example h3` still win as before). After it: 0 differences over
     Service Mode (449 elements), the hotspot (21) and the match (48). Guarded in `tests/tokens.test.ts`.
- 4.3, tests, written first: `tests/player.test.tsx` (5 new; the shared probe now also counts unmounts) and
  `tests/tokens.test.ts` (3 new). Red: the 4 frame tests and the 3 CSS/scene tests failed; **the pinned-list test
  passed at once**, because the 3.2 placeholder already passed the right props, so it was proved by mutation
  instead. It renders all 18 labs from their player routes and compares (simId, config, moduleId) per outcome with
  the raw content collected exactly as the freeze test does, plus the count of 18. **Mutation checks (all killed,
  each file restored and compared byte for byte):** `config={{}}` (2 failed), `moduleId 'labs'` (2), only the
  troubleshoot config emptied (1, the pinned list only), `match` served as `hotspot` (1, the pinned list only),
  the simulation wrapped in an extra element when full (2), the body keyed by the flag (2), Escape ignored (1),
  no `focusin` pull-back (1), scroll lock never released (2), the flag kept across items in a module global (1),
  the saved line moved inside the frame (1), each `Scene3D` reading `documentElement` again (1 each), the
  `.wb-view` token dropped (1), the CSS before the exclusion (1), the exclusion dropped from one rule (1, tried on
  two rules). One first attempt at the global-flag mutation was invalid (a `ReferenceError` failed 9 tests); it
  was rewritten so only the behaviour changed.
- 4.3, browser check (epas-dev, light scheme; screenshots lag a step and come back scaled, so figures are JS reads of
  the live DOM, clicks and keys real). Cleared storage, declined consent; **pre-tests for m1 and m4 were added to the
  store by hand (debug only)**. **390 x 844:** `m1/lo3/l1-lab1` (multimeter, Test the parts): frame edge to edge
  (0 to 390), hairlines above and below, no radius or shadow, head 48px "Multimeter lab" 15px 600 with the blue
  quiet "Full screen", body padding 16/20/20, the saved line 13px `--ink-3` under the frame, `scrollWidth` 390,
  scene ground `rgb(238,235,229)`. Mid-run (dial on DCV 20, sample 2 of 5, 1 answered) a real click on Full screen:
  the same frame element and the same canvas, fixed at 0,0 390 x 844, z 50, dialog and modal, body overflow hidden,
  focus on "Exit full screen", run state unchanged; real Escape: back, same canvas, focus on "Full screen", body
  class gone. Answered all five, went full screen again and submitted there: one `SimRecord` `{simId:
  'multimeter', moduleId: 'm1', score, at, evidence}` with evidence keys `version` (2), `mode`, `size`, `seed`,
  `samples`, `mistakes`, `wrong`, the same fields `master`'s `evidenceOf` and `MeterLab` write (`git show master:`).
  `m4/lo2/l1-lab1` (Service Mode, flat iron): three checks ticked and two tests run, full screen by real click,
  readings and ticks kept; real Shift+Tab from the toggle went to the last button inside ("Open heating element"),
  Tab from there back to the toggle; Escape; then an accusation wrote `{simId: 'troubleshoot', moduleId: 'm4'}`
  with evidence `scenario`, `testsUsed`, `answered`, `correct`, as on `master`. `m4/lo3/l1-lab1` (match, lighting
  parts): two selects chosen, full screen and back by the button, same select elements and values; finishing wrote
  `{simId: 'match', moduleId: 'm4'}` with `activity`, `responses`, `wrong`, as on `master`. **1280 x 800:** frame a
  white card (radius 18, 1px `--line` ring plus `--shadow-2`) 845 wide at x 380, the h1 576 wide above it, the
  next bar's row 845 wide; full screen covered the app bar, the outline and the next bar (hit tests at three
  points), the scene canvas widened to 743, and Escape returned with the dial and sample kept. Service Mode and
  the match in their frames, no sideways scroll. **No WebGL** (`getContext('webgl*')` patched): the flat meter and
  "Try 3D" inside the same frame. **White on white, `/labs/workbench` at 1280:** the lamp's handle and the fan's
  base now show their top edges against the grey; the Reset button reads as a light capsule on it. No console
  errors other than Vite's HMR websocket.
- 4.3, **for 4.7 and 5.1, not changed here:** (1) the match, hotspot and sequence activities draw their own
  `.sign` card, so in the player they are a white card inside the white frame (a card in a card); fixing it means
  editing those components or scoping `.sign` inside `.lab-frame-body`, which 7.13's "the frame sets no colours
  inside it" argues against without a design call. (2) "Your work in this lab is saved on this device" is the
  spec's line, but no simulation keeps a run across a reload or a move to another item; only a submitted result is
  recorded (and the PCB lab's board). A student could read it as "my half-done run is kept". Worth a look by
  whoever reviews copy. (3) The Labs gallery route does not use `LabFrame` yet (5.1). (4) Not seen: the Workbench
  and the PSU inside the frame (no lesson embeds the Workbench; the PSU is m2's), and full screen on a real phone
  with a notch (the head and body add the safe-area insets, untested).
- 4.3 checks: `npm test` 1212 of 1212 (1204 plus 8), `npx tsc -b` clean, `npm run verify:offline` passed (22 files,
  9 fonts), `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-17, task 4.4 (Opus 5.5): the practice quiz. `src/ui/Quiz.tsx` restyled to 7.10 (`.quiz`, `fieldset.q`
  with no card and a hairline between questions, "Question n of m" over a 20px 650 stem, `.option` rows, the
  true/false pair side by side from 480 px, `.feedback--pass` / `--caution` boxes with Phosphor `CheckCircle` /
  `Info` fill, the chosen order as numbered `--paper` rows with an empty "Tap the next step below" row and a
  quiet "Remove", the pool as wrapping secondary buttons, "Check answers" as the `btn--lg` primary with "Answer
  every question to check your answers." while it is disabled, the score 24px 700). `src/ui/player/QuizBody.tsx`
  (new: the practice line, then the quiz). CSS in `src/index.css` after `.summary`. `src/routes/LessonReader.tsx`
  **deleted** (`tests/quiz-flow.test.tsx` was its last importer). **Files beyond the plan's list:**
  `src/lib/course.ts` (`playerView` takes `quizSubmitted`; `PlayerEffect` gains `'complete-and-go'`),
  `src/routes/Player.tsx` (the wiring below), `src/lib/updates.ts` (one comment line: it named the deleted
  reader's route, now the quiz route; no code), `tests/player-view.test.ts` and `tests/player.test.tsx`.
- 4.4, **what is revealed, graded, recorded and when: unchanged**, with three deliberate differences the spec
  asks for, none of which reveals, grades or records anything new:
  1. **Finishing moved into the bar.** The quiz's own "Mark this outcome complete" is gone; once the quiz in this
     mount has been checked, the bar's primary is "Go to next item" with effect `complete-and-go`
     (`markOutcomeComplete`, no attempt, then the next item; the tick lands on a pointer press). Before "Check
     answers" the bar offers only the quiet "Skip for now", as in 4.1. The frame keeps the submitted route in
     state, cleared on every item change and compared with the route, so a quiz left and opened again (a fresh
     mount) never offers the finish before its own "Check answers". `Quiz`'s prop is now `onSubmit`, not
     `onFinish`. A quiz already complete and checked again only navigates.
  2. **"Correct."** Every one of the 45 keyed option rationales is authored to open with "Correct." (checked
     across all nine modules), so the word is that one made bold, never a second one: my first version doubled
     it ("Correct. Correct.") and my first test pinned the doubling; found in the browser, fixed, and the test now
     reads each feedback line whole. A true/false rationale and the order line do not open with it and gain it.
     "Not quite." before a wrong one is as before.
  3. **"Remove"** on a chosen step (7.10). The pool is derived: the order `shuffleSteps` drew on mount, less what
     is chosen, so a removed step goes back to its own place and the pool is never a new order or the key's. "Start
     over" is kept (today's, and the 0.4 pool guard uses it). The interleave itself is unchanged.
  The keyed option is still outlined in `--pass` whatever was chosen (`is-key`), which the mockup's q2 does not
  show; the student's wrong choice is additionally ringed in `--caution` (`is-wrong`).
- 4.4, **the legend:** the group is still named by its stem (the suite's `getByRole('group', { name: stem })`
  unchanged): the legend holds the count `aria-hidden` and the stem, so a screen reader hears the stem, not
  "Question 1 of 3". **The legend is floated** (`float: left; width: 100%`, the next sibling clears): as the
  fieldset's rendered legend it sat in the top border, which hid the hairline between questions and put the
  32px padding under the stem (50px gap). Found in the browser at 390.
- 4.4, `tests/quiz-flow.test.tsx` **moved, deliberately**, onto `/m/m2/lo/<o>/quiz` through the real route table
  (the PWA hook mocked, as in `player.test.tsx`). Every assertion changed is marked in the file and said here:
  (a) a pre-test attempt is seeded so the player opens the quiz; attempt checks read what came after it and
  check the seed is still first and alone; (b) the `h2` "Check your understanding" became the `h1` "Practice
  quiz" plus the practice line; (c) finishing is the bar's "Go to next item", not offered before submit, and goes
  to the next item (`/m/m2/lo/lo2/l1`) instead of the module page; (d) the keyed outline and the feedback colours
  are read from the classes `is-key`, `is-wrong`, `feedback--pass`, `feedback--caution`, and the stylesheet rules
  behind each are read from `src/index.css` (pass in `--pass`; caution in `--caution`, never `--danger` or
  `--pass`), replacing the inline `var(...)` checks; (e) the right line's lookup is by role, since its text is
  split by the bold word. **Added:** each feedback line whole (no doubled word), the true/false right line, a
  "Remove" test, and "Skip for now" writing nothing. `tests/quiz-keys.test.ts` untouched.
- 4.4, tests first: red was 2 engine, 6 quiz-flow and 2 player tests. **Mutation checks (27; each file restored
  byte for byte by the runner and then re-checked against every mutation's text):** key outline on the chosen
  option (3 failed), feedback always pass (1), caution feedback in `--danger-bg` (1), key ring in `--caution` (1),
  pool in key order (2), pool in key order once a step is chosen (1), no reset of the submitted flag on item
  change (1), finish offered before submit (8), submitted quiz finish only navigating (4), finish also marking
  `itemsDone` (1), `Quiz` reporting submitted on mount (4), no "Correct." word (1), "Correct." doubled (1), no
  added "Correct." where the text lacks it (2), "Remove" left after submit (1), no landing tick (1), wrong choice
  ringed in `--danger` (1), "Check answers" enabled early (1), true/false key inverted (1), "Remove" dropping the
  wrong step (1); and 0.2's and 0.4's against the moved suite: `runId` per item (1), context `pretest` (2), radios
  left enabled (1), the key's rationale instead of the choice (1), score showing the total (3), finish not
  completing (1). **Survived, equivalent:** the submitted flag not compared with the route (the item-change reset
  already clears it before any click can land; the comparison only covers one transient render).
- 4.4, browser check (epas-dev, light scheme; storage cleared, the deep link went to consent, declined; **pre-tests
  for m1 and m2 added to the store by hand, debug only**; figures are JS reads of the live DOM, clicks real unless
  said). **390 x 844**, `m2/lo1/quiz`: h1 "Practice quiz", meta, the practice line 17px `--ink-2`; questions 32px
  over a 1px `--line` hairline (none above the first), "Question 1 of 3" 15px `--ink-3`, stem 20px 650 18px above
  the options; option rows 14px radius, white with the inset `--line` ring, 22px radio in `--control-line`;
  selected: 2px accent ring, `--accent-soft`, accent radio. Pool drawn [Clean, Inspect, Drill, Print, Transfer,
  Etch] (the interleave, neither key nor reverse); two picks and a real "Remove" put Print back in its place; the
  slot row and the pool vanish when all are chosen. Bar before submit: Previous and quiet "Skip for now". Real
  click on "Check answers": key `rgb(24,106,63)` ring on `--pass-bg` with a pass radio, the wrong choice
  `rgb(138,80,10)` ring on `--caution-bg`, feedback boxes `--pass-bg` / `--caution-bg` with the icon in their
  colour, "Correct." once, "Not quite." on the wrong one, score 24px 700 "You scored 2 out of 3.", three
  formative attempts under one run, `modules.m2` still absent, no element in the danger colours, bar "Go to next
  item". Real click on it: `#/m/m2/lo/lo2/l1`, `completedOutcomes ['lo1']`, no new attempt, one landed tick,
  focus on the new `h1`, "2 of 11 items done". `scrollWidth` 390 throughout. **1280 x 800**, `m2/lo2/quiz`: the
  article at x 474, 656 wide, questions 576 wide, the true/false pair side by side (284 px each), next bar row 576.
  False by real click, Enter on "Check answers": True outlined pass as the key, False ringed caution, "Not quite.
  Braid lifts...". Previous and back to the quiz: a fresh mount, nothing checked, the same drawn pool, "Skip for
  now", lo2 not completed. No sideways scroll (1265, the scrollbar). `npm run verify:offline` passed and the
  built CSS keeps both `@starting-style` rules. **Console:** "Verdict is not defined" from the HMR moment between
  two of my edits (its module timestamp predates the reload; everything after rendered), and Vite's websocket
  after the server restart; nothing else.
- 4.4, **for 4.7, not changed here:** (1) after "Check answers", "Remove" or a pool pick the pressed button
  unmounts and focus falls to `body`, as it did before the redesign; a keyboard user has to Tab from the top.
  Moving focus to the first feedback or the score would be an a11y addition worth a decision. (2) The practice
  line says "try again if you want", but nothing on the submitted quiz offers a retry; a student must leave and
  reopen the item (choosing its own outline row does not remount it). Copy or a button, a review call. (3) The
  feedback's fade under reduced motion is restored past the blanket rule (`transition-duration: var(--dur-fade)
  !important`), so it does fade; not seen with the OS setting on. (4) The option press scale and the transitions
  were not seen in motion (the pane was hidden at times: the first read after submit caught the rings mid-
  transition, still blue).
- 4.4 checks: `npm test` 1222 of 1222 (1212 plus 10), `npx tsc -b` clean, `npm run verify:offline` passed (22
  files, 9 fonts), `tests/content-freeze.test.ts` and `tests/quiz-keys.test.ts` untouched and passing.
- 2026-11-17, task 4.5 (Opus 5.5): test mode. `src/routes/Assessment.tsx` rewritten into the three states of
  `test-runner.md`: **Before** (app chrome, quiet back link "Module n", `h1` "Module n pre-test", meta "Test • n
  questions", a `--paper` card of three dotted lines and the primary "Start the pre-test"), **Sitting**
  (`useTestMode(name, onLeave)` so the shell shows the test bar alone; a visually hidden `h1` takes focus; one
  `fieldset.q` per item named "Question i of n", the stem, the shared `.option` rows; a `.nextbar.test-foot` with "a
  of n answered" and "Submit", disabled until all are answered; Leave opens a `role="alertdialog"` "Leave the
  test?"), **After** (app chrome, `h1` "Pre-test recorded", "Test • Done", today's `role="status"` score line, the
  scale at its large size with this test's tick landing, "d of t items done", one primary). The submit body is
  byte for byte today's loop (`written` ref, one `runId`, one `at`, bank order, `gradeForm`), and the form is still
  keyed by `moduleId/phase`. CSS block "the test runner (7.11)" in `src/index.css` before the lab frame, with no
  feedback rule in it; the dialog gets `CanvasText` borders in forced colours. **Files beyond the plan's list:**
  `src/lib/course.ts` gained `testView` and `TestPhase` (the name, meta, lock, unfinished count, ticks with the
  landing, words and the after-submit primary, so the route decides no label of its own; it is never told a
  score); `src/ui/NotFound.tsx` (new: the not-found card moved out of `Player.tsx` unchanged, so the test route can
  show it as the spec says; `Player.tsx` imports it, nothing else there changed); `src/App.tsx` drops
  `LegacyPage` on the test route; `tests/test-view.test.ts` (new, 20); `tests/routes.test.tsx` (one line, below).
- 4.5, **"`tests/test-runner.test.tsx` passes unchanged" could not hold, and I decided to follow `test-runner.md`.**
  The spec renames the headings, adds a Before step and names Submit "Submit" while disabled, all of which the 0.2
  suite pinned by text. This is a plan-versus-spec difference, not a CLAUDE.md conflict. Every assertion about what
  is served, recorded or revealed is untouched; each one that moved is marked "4.5" in the file: (a) sittings press
  "Start the pre-test" first (`start()`); (b) `h1` "Module 1 pre-test" / "Pre-test recorded" / "Post-test recorded"
  (were "Pre-test: ...", "... complete"); (c) groups are named "Question i of n" (were "Question i"); (d) the
  disabled button is "Submit" beside "a of n answered" (was "Answer all n to submit"); (e) after a first pre-test
  the link is "Start the first lesson" to the first reading (was "Back to" the module page); (f) an unknown phase
  or module shows the not-found card (was "That test does not exist."); (g) **the one 0.2 marked for rewriting**:
  a post-test with no pre-test now shows "Take the pre-test first", a link to the pre-test, and mounts no
  question. The no-feedback sentence was kept verbatim ("You will not be told which answers were right.") in the
  Before card, so that assertion did not move. `tests/routes.test.tsx`'s old-URL walk matched `/Pre-test/` and
  `/Post-test/` case-sensitively; it is now `/pre-test/i` and `/post-test/i`, marked.
- 4.5, **added tests:** the lock also holds with an old post-test on record and no pre-test (a post sat before the
  pre counts for nothing); the Before state mounts no question and writes nothing; the unfinished warning ("You
  have d of t items left in this module. You can still take the post-test now.", d = counted items not done other
  than the post-test, t = every counted item, as the scale counts them; bench tasks never count) shows with Start
  enabled, does not show when only the post-test is left, never on the pre-test; no quiz class and no `--pass`,
  `--caution` or `--danger` while sitting; the tick lands on a pointer Submit (`detail > 0`) and not on a keyboard
  one; a pre-test sat again and a post-test lead "Back to the module"; and through the real route table with the
  shell: app chrome before Start and after Submit, the test bar alone while sitting, Leave opening the dialog with
  focus on "Keep going" (primary) and "Leave" (secondary), "Keep going" and Escape keeping every answer and
  returning focus to the test bar's Leave, "Leave" going to `/m/<id>` with nothing recorded and test mode ended,
  the focus trap (Tab, Shift+Tab, `focusin`), `body.dialog-open` set and cleared, the lock in app chrome, and the
  lessons open from "Start the first lesson" without a reload. A source scan: `Assessment.tsx` names no quiz module
  in any specifier and no quiz feedback class; `BankItem` has no `rationale`.
- 4.5, decisions: (1) **Retake** keeps today's path and words: the Before card shows "You have taken this before.
  Submitting again replaces your earlier result." in a caution callout above Start. With the Before state a retake
  now takes two taps from the outline's done pre-test row (4.1's ask). (2) **After a retake of the pre-test** the
  primary is "Back to the module", not "Start the first lesson" (first sitting is read before the attempts are
  written). (3) **What opened:** pre-test "The lessons in Module n are now open.", then today's no-answers sentence
  in `--ink-3`; the post-test keeps today's gain sentence (or "There is no pre-test...") and adds nothing, since
  nothing opens. (4) **Leave** goes to the module page. (5) **Focus:** Start and Submit unmount their buttons, so
  focus moves to the new state's `h1` (hidden while sitting) after scrolling to the top; "Keep going" returns focus
  to Leave **in an effect after the dialog has gone**: returning it in the click handler was pulled straight back by
  the dialog's own `focusin` trap, then lost to `body` (caught by the test, the same trap as 4.1's M11). While the
  dialog is open the questions and the foot are `inert`. (6) The post-test intro lines are mine: "This test matches
  the pre-test, with one question on each competency in this module." and "Take it after the lessons, so that it
  shows what you have learned." The score line is 24px 700, as the mockup draws it.
- 4.5, mutation checks (38 run, all killed; each file restored from a byte copy by the runner and compared after;
  `git status` showed only this task's files): engine lock always open (5 failed), lock ignoring an old post-test
  (2), unfinished count including the post-test (6), count on the pre-test too (2), firstSitting ignored (2), land
  on every done tick (1); Assessment: lock card not drawn (3), test mode never entered (5), test mode in Before (2),
  Leave navigating without the dialog (4), Escape ignored (1), no `focusin` pull-back (1), no Tab wrap (1), no
  Shift+Tab wrap (1), focus not returned (1), tick always landing (1), never landing (1), firstSitting always true
  (1), `dialog-open` never removed (1), form not keyed (1), `runId` per item (5), `written` ref removed (1), `correct`
  inverted (3), Submit never disabled (1), stems shown after submit (1), context `formative` (7), post served form A
  (2), `at` per item (4), `feedback--pass` on the score line (2), `is-key` on the keyed option while sitting (2),
  retake line dropped (1), gain arguments swapped (2), Before skipped (25), warning on the pre-test (2), a `quiz`
  class on the foot (2), `import { Quiz } from '../ui/Quiz'` (1). **Survived at first, fixed:** a bare
  `import '../ui/Quiz'`, because the scan looked for `from '...Quiz'`; it now matches any specifier naming Quiz or
  QuizBody, and kills both forms.
- 4.5, browser check (epas-dev, light scheme; figures are JS reads of the live DOM; clicks and keys real).
  **390 x 844:** cleared storage, `#/m/m1/test/pre` went to consent; declined. Before: app chrome with the tab bar,
  screen white, `h1` 30px, the card `rgb(245,243,238)` radius 18 with three 5px-dot lines at 17px, "Start the
  pre-test" `btn--lg`, no radio, `scrollWidth` 390. Real click on Start: `shell--test`, test bar "Module 1 pre-test"
  and Leave, no tabs or tab bar, focus on the hidden `h1`, scroll 0; questions 32px apart over a 1px `--line`
  hairline (none on the first), "Question i of 3" 15px `--ink-3`, stem 20px 650, option rows white with the inset
  `--line` ring, radius 14; foot fixed 777 to 844, "0 of 3 answered", Submit disabled; the last question ends above
  the foot. Two real picks: only the accent ring and `--accent-soft`, class `option` only, "2 of 3 answered", Submit
  still disabled. Real click on Leave: alertdialog 336 wide centred, white, radius 22, `--shadow-3`, scrim
  `--scrim` over the whole viewport at z 70, focus on "Keep going", body `dialog-open` and overflow hidden,
  questions `inert`. (The pane's screenshots showed the scrim barely; a temporary red background proved it paints
  across the viewport, then it was cleared.) Real Escape: dialog gone, focus on Leave, both answers still chosen.
  Third pick, real click on Submit: `h1` "Pre-test recorded" focused, "You answered 2 of 3 correctly.", "The lessons
  in Module 1 are now open.", the no-answers sentence, the large scale `role="progressbar"` 1 of 10 with one tick
  `land` (the first), "1 of 10 items done", "Start the first lesson" to `#/m/m1/lo/lo1/l1`; three `pretest`
  attempts under one `runId`, `modules` still `{}`; no element in the pass, caution or danger colours; no radio.
  App chrome returned one render after Submit (the shell's exit runs in an effect cleanup). The lesson opened with
  no lock card; the module page showed no locked row. **Reopened `#/m/m1/test/pre`:** the Before card with the
  caution retake line and Start, no question mounted until Start: today's retake path behind one more tap.
  `#/m/m1/test/post`: the warning "You have 8 of 10 items left in this module. You can still take the post-test
  now." in `--caution-bg`, Start enabled. `#/m/m2/test/post` (no m2 pre-test): "Take the pre-test first" and a link
  to `#/m/m2/test/pre`, no radio, no Start, app chrome. **1280 x 800, keyboard only:** the m1 post-test Before card
  at x 352, 576 wide, ends at 670 (above the fold); Tab reached Start with its focus ring; Enter started it (test
  bar 56px, questions 576 wide at x 344, the foot sticky at the bottom with its row 576 wide); Tab and Space or
  ArrowDown answered all three, Tab to Submit, Enter: "Post-test recorded", score line, "Comparing this with your
  pre-test, 1 of the 3 competencies moved from wrong to right.", "2 of 10 items done", "Back to the module", three
  `posttest` attempts under one run, the pre-test's three untouched, **no landing tick** (keyboard), `scrollWidth`
  1280. Console: the HMR websocket, and 4.4's stale "Verdict is not defined" entries (same module timestamp as 4.4
  recorded); nothing from this run. **Not done, and why:** the update-pending check: the dev server registers no
  service worker, so no worker can be made to wait; `src/lib/updates.ts` and the route path are unchanged and
  `tests/updates.test.ts` and `tests/update-prompt.test.tsx` pass untouched, which hold the bar withheld on this
  route. The dialog's entrance and the tick's growth were not seen in motion (screenshots lag), and the Leave
  dialog's Tab trap was proved by the suite, not by real Tab presses.
- 4.5, **for 4.7:** (1) the sitting has no visible heading (the test bar carries the name, as the mockup draws it);
  a screen reader hears the hidden `h1` on Start. (2) Arriving on the test page keeps the previous page's scroll
  (seen once at 390 after consent: 58px down, the back link under the top bar); that is the router's behaviour on
  every app-mode route, not new here. (3) The update prompt is unchanged and was not restyled (5.5).
- 4.5 checks: `npm test` 1260 of 1260 (1222 plus 20 engine, plus 18 net in the test-runner suite), `npx tsc -b`
  clean, `npm run verify:offline` passed (22 files, 9 fonts), `tests/content-freeze.test.ts`, `tests/assess.test.ts`,
  `tests/bank.test.ts` and `tests/updates.test.ts` untouched and passing. No em or en dash in the new copy.
- 2026-11-17, task 4.6 (Sonnet 5.5): the bench task item. `src/routes/TaskSheet.tsx` is restyled to `screens/task-sheet.md` and gains
  the secondary "I have done this task" button, which calls `markItemDone(home, 'task/<id>')` with `home` the last of
  `task.modules` and the plain course key (2.3 and 2.5's notes), from both routes. After it the button is replaced by a
  "Marked as done" status line that takes focus (the button unmounts); a task already marked opens that way. It writes only
  `itemsDone`: no outcome, no attempt, no task record (tested), and the scale still counts nothing for a task. In the player the
  sheet gets an `onMarked` prop so the outline row ticks without a reload (`Player.tsx`, two small edits; `setReads` plus
  `refreshShell`). The standalone route is `TaskSheetPage` (a named export: `<div className="reading"><TaskSheet /></div>`),
  routed as `<Shell><TaskSheetPage /></Shell>`; `LegacyPage` is gone from it. The default export `TaskSheet` is unchanged for
  the old suite. CSS: block "the bench task item" in `src/index.css` before the test runner block (`.task-brief`, `.task-steps`,
  `.task-step` 52px checkbox rows with a square 22px box, `.task-notes`, `.task-done`, `.task-help`); no new colour literal.
- 4.6, decisions: (1) **meta under the `h1`**, as every other player item, not above it as the spec's layout line lists it.
  (2) The meta reads "Bench task • Individual" / "Group" (the old "Individual task" label is gone). (3) The "Lay out the board on
  your phone" link is a secondary `ButtonLink` (to `/labs/pcb`). (4) The `Tape`, `PlateLink` imports and every inline style left
  `TaskSheet.tsx`. (5) No undo for "done": the store has no unmark, so the status line is final, as with "Mark lab as done".
  (6) Not-found text unchanged ("That task sheet does not exist."), as `task-sheet.test.tsx` pins it.
- 4.6, tests: `tests/task-sheet.test.tsx` kept whole (its 7 old tests unchanged and passing) and gained 10 through the real route
  table (`useRoutes(routes)`): moving t1 to t2 inside one mounted player (clean sheet, no write under t2 after the debounce),
  the done mark not carried across a move, one `h1` with the brief source, `role="note"` safety and the table, ticks shared between
  player and standalone both ways, the mark under the home module for all eight tasks from both routes (and never under the
  other listed module), only `itemsDone` touched, an already-marked task opens as done with its first time kept, the outline row
  ticking live, a read-only sheet writing nothing in either route, and an unknown task. Mutation checks (each restored, `cmp` clean):
  home as `modules[0]` (4 failed), the `key` on `Sheet` removed (2), done state always false (1), `onMarked` not called (1), the key
  prefixed with the module (4), `touched` initialised true (6): all killed. `npm test` 1270 of 1270, `npx tsc -b` clean,
  `tests/content-freeze.test.ts` and `tests/tasks.test.ts` untouched and passing.
- 4.6, browser check (epas-dev, light scheme; figures are JS reads of the live DOM, the done press a real click; the pane's
  screenshots at 390 come back cropped). **390 x 844:** consent declined, `#/m/m2/task/t1`: one `h1` 40px, meta "Bench task •
  Individual", the brief on `--paper` (`rgb(245,243,238)`) headed "From the Budget of Work", the safety callout `role="note"`, the
  lab link `#/labs/pcb`, the rubric table scrolling inside its wrapper (520 in 350) with `scrollWidth` 390, nine 52px+ step rows
  (a ticked one on `--accent-soft`), notes at 17px. Two steps ticked in the player were ticked at `#/tasks/t1`; moving to Task 2 in
  the same session showed zero ticks and an empty note, ticking its step 3 stored `t1: [0,1]` and `t2: [2]`, and back on Task 1
  two were still ticked. The real click on "I have done this task": stored `m2.itemsDone = {"task/t1": ...}`, `completedOutcomes`
  still `[]`, the button gone, "Marked as done" in `--pass` with focus, the outline row "Done. Assembly...", Task 2's row not, and
  the player bar still "0 of 11 items done" (a task never counts). **1280 x 800:** article 656 at x 474 beside the 340 outline, brief
  and step rows 576 wide, next bar present; `#/tasks/t3` standalone: the top bar and tabs, a 656 column, one `main`, no lab link
  (t3 has none), `scrollWidth` 1265 (the scrollbar). **Not seen:** the sheet on a real phone, the step press scale in motion.
- 2026-11-17, task 4.7 (Opus 5.5), the Phase 4 review. Read the whole phase diff (`b2b35ab..HEAD`, 4.1 to 4.6) against
  `screens/player.md`, `test-runner.md`, `task-sheet.md`, `design-system.md` 7.3 to 7.14, 11, 12 and 14, and `lessons.md` 3
  and 4. Every file was where the plan said. **The research layer reads clean:** `Assessment.tsx`'s submit loop is `master`'s
  (one `runId`, one `at`, the `written` ref, bank order, `gradeForm`, the form keyed by `moduleId/phase`), it imports nothing of
  the quiz, no feedback class or colour is reachable before or after submit, and the post-test cannot mount before the
  pre-test; `Quiz.tsx` grades and records exactly as before (`ready`, `gradeItem`, one formative run, the outcome completed
  only by the bar's finish); a lab gets its block's `simId`, `config` and `moduleId`; `itemsDone` stays out of the bundle.
- 4.7, **Module 1 walked twice from a fresh store** (epas-dev, light scheme; figures are JS reads of the live DOM).
  **390 x 844, by pointer (real clicks except where said):** consent agreed, Home "Start", the pre-test Before, Start, three
  picks (1 right, 2 wrong), Submit: "You answered 1 of 3 correctly.", one landed tick, three `pretest` attempts under one run,
  no element with a feedback class, no radio, nothing in the pass, caution or danger colours. "Start the first lesson"; the
  drawer (dialog, `body.outline-open`, 14 real Tabs stayed inside, Escape closed it and focus went to "Open the outline"); the
  reading's last block ends at 704 against the bar's top at 777; "Go to next item" stored `lo1/l1` alone and landed one tick;
  the quiz (real picks, the pool by script), "Check answers", 2 of 3, the bar's finish completed `lo1` and wrote no attempt;
  both labs, and `lo3`'s "Test the parts" mid-run (dial on 20 V DC, a part judged) went full screen by real click (same frame
  and canvas, 0,0 390 x 844, dialog, focus on "Exit full screen") and back by real Escape with the run kept; all three quizzes;
  the post-test all right: "3 of 3", "2 of the 3 competencies moved from wrong to right", every tick in `--pass` (a finished
  module, not the score). **1280 x 800, keyboard only** (real Tab, Space, arrows, Enter, Escape; JS only to read): a second
  fresh store, the same path, pre-test 2 of 3, quizzes 2, 3 and 2 of 3, post-test 3 of 3, "1 of the 3 competencies"; no
  landing tick on any keyboard press; the focus ring visible at every stop; full screen and Escape on the lab frame.
  **The export from both runs, through `/src/lib/export.ts` in the page:** 141 header cells and 141 row cells; the pre, post
  and gain cells equal the answers given (run 1: pre 1,0,0, post 1,1,1, gain 0,1,1; run 2: pre 1,0,1, post 1,1,1, gain 0,1,0,
  matching the screen's sentence); `lessons_completed` 3; `formative_attempted` 9 with `formative_correct` 8 and 7 (the scores
  shown); `in_study` "yes"; the bundle parses, holds no `itemsDone` and only `schemaVersion`, `participant`, `modules`,
  `attempts` and `sims`, as `tests/export.test.ts` and `tests/export-snapshot.test.ts` expect. `sims_run` 0: neither run
  finished "Test the parts" (its Submit waits for readings; 4.3 already matched a `SimRecord` with `master`).
- 4.7, **defects found and fixed** (tests first, each red before the fix and killed when the defect was put back):
  1. **Scroll carried across routes** (4.5's note 2). A link pressed low on one page opened the next part way down: the
     post-test Before page arrived at `scrollY` 58 with its back link under the top bar, and the player's first reading the
     same. `Shell` now scrolls to the top when the path changes by a push or a replace, never on POP (back and forward keep
     the browser's restore; seen: Home at 600, the module page at 0, back to 600). Test in `tests/shell.test.tsx`. Mutations:
     no scroll (1 failed), scroll on POP too (1). Equivalent: the ref seeded empty (the router's first entry is a POP anyway).
     A hash typed or assigned by hand is a POP to the router and is not reset (seen once, left).
  2. **"Mark lab as done" by keyboard dropped focus to the page body** (a button replaced by a link). The player now puts
     focus on the new "Go to next item" (`NextBar` takes a `primaryRef`). Test in `tests/player.test.tsx`; seen with a real
     Enter at 1280. Mutations: flag never set (1), ref not attached (1).
  3. **The quiz dropped focus to the body** after "Check answers", a pool step, "Remove" and "Start over" (4.4's note 1).
     Focus now goes to the score line (`tabIndex -1`), to the pool step that took the chosen one's place (the one before it
     when it was last), to that step's "Remove" when the pool empties, to the next chosen step's "Remove" (the pool's first
     step when none is left), and to the pool's first step after "Start over". Five tests added to
     `tests/quiz-flow.test.tsx` as "Added (4.7)"; the 0.2 and 0.4 assertions are untouched, and nothing revealed, graded or
     recorded moved. Exploit check: holding Enter picks the pool in its drawn order, which tapping down the list always did,
     and the drawn order is guarded against the key and its reverse. Mutations: no score focus (1), always pool 0 after a
     pick (1), pool 0 after Remove (1). Equivalent: "Start over" asking for a Remove (none exist then, so the pool is the
     fallback), and the fallback order swapped.
  4. **A card inside the lab frame** (4.3's note 1; banned by section 11). The match, hotspot and sequence activities and the
     power supply draw their whole body as a `.sign`. `.lab-frame-body > .sign` now drops the card's shadow, radius and
     padding and sets no colour (7.13); a `.sign` deeper inside a lab (the meter's panels) and the Labs gallery are
     untouched. Seen at 1280 on `m4/lo3/l1-lab1`: no inner card, the activity's text at the frame head's x (400). Guard in
     `tests/tokens.test.ts` (fails with the rule removed).
  5. **The bench task sheet scrolled sideways at 200 percent text** (533 at 390 px). "Lay out the board on your phone" kept
     the capsule's no-wrap. `.task-sheet .btn` wraps now (350 x 100 at 200 percent; 276 x 44 and 193 x 44 at 100). Guard in
     `tests/tokens.test.ts`.
  6. **Previous led to a locked item.** A bench task opens before the pre-test, and on `m2/task/t1` Previous went to the
     `lo4` quiz's lock card. `playerView` no longer offers Previous to a locked item; test in `tests/player-view.test.ts`
     over every item of every module with no pre-test (red on the old code). Seen after the fix: no Previous on t1.
  7. The task sheet's safety callout had `role="note"` and no name; it is `aria-label="Safety"` now, as the reading's (7.9).
     Assertion added to `tests/task-sheet.test.tsx`.
- 4.7, **exploit family on the new surfaces.** I collected every string `playerView` and `testView` draw for every item of the
  nine modules, before and after a pre-test, with the quiz submitted and not (149 distinct: titles, metas, section names and
  counts, lock reasons, bar labels, test names, metas and after-labels, and every lab frame head `labName` gives), and searched
  them for all 56 bank keys and every formative option key (whole word under 12 characters, substring from 12, with and
  without a leading article): **no hit**. The fixed copy (the test intro lines, the practice line, "Question i of n", "a of n
  answered", the lock card) names no answer. Lists: the outline is teaching order; the quiz pool is `shuffleSteps` less what
  is chosen (guarded); the test options are the bank's own order (held by `tests/bank.test.ts`); the scale shows done or not
  done; a test row says "Test • Done" with no score; the recorded screen's green ticks mark a finished module whatever the
  score. The scan was a throwaway test file, deleted before the commit.
- 4.7, **items left by earlier tasks, decided:** (a) "Your work in this lab is saved on this device" (4.3's note 2) is **kept**:
  it is the spec's line (7.13 and the `player-lab.html` mockup), and only a finished run is ever recorded, so the risk is a
  student losing a half-done run, never research data. **7.2 or 7.3 should put the wording to the teacher** ("Your results are
  saved on this device when you finish" would be true of every lab). (b) "try again if you want" with no retry button (4.4's
  note 2) is **kept**: the line is mandated by `lessons.md` 4 and 7.10, a retry is possible by Previous and back, and a
  prominent retry button would put inflating `formative_correct` (an export column) one tap away. (c) No visible heading
  while sitting (4.5's note 1) is **kept**: the mockup draws the name in the test bar, and the hidden `h1` takes focus on
  Start. (d) On arrival at the player from another route focus is on the body, and the next Tab at 1280 enters the outline
  (16 stops before the reading on m1). That is the DOM order the layout gives (outline first); item changes inside the player
  focus the `h1`. Left.
- 4.7, design checklist (section 14), Phase 4 screens (reading, lab, quiz, bench task, the three test states, the lock card,
  the drawer). **Pass:** what to do next without scrolling at both widths (the bar's primary, the test's Start and Submit);
  one primary per screen (a lab's own primary inside the frame counts; the unmarked lab's bar action is secondary); meta under
  every title; the reading at 576 inside a 656 article, the lab frame up to 845; only section 3 sizes in the phase's CSS;
  tabular counts; the same outline row on the module page and in the player, the same scale in the outline, the module page
  and the recorded test; red only in safety callouts (a scan of five player and test screens at 390 found no danger colour
  outside `.callout--safety`); the lock card says why and offers the pre-test; 44 px targets on every control measured (the
  bar's Previous 44 x 44, primaries 50 tall, pool buttons 44, option rows 54); no sideways scroll at 320 px on nine player,
  test and task routes, or at 200 percent text at 390 px on six (after fix 5); the keyboard alone completes Module 1 with a
  visible ring at every stop. **Not checked, and why:** reduced motion, reduced transparency, more contrast and forced colours
  (the pane cannot emulate those media features; the rules exist and `tests/tokens.test.ts` holds them); hover and pressed
  states by hand and every motion in flight (the pane lags; the landing tick was confirmed by class only); 320 px and 200
  percent text together, where the test page reaches 347 px (the Start capsule in a 160 px-equivalent column, beyond what the
  checklist asks); `mockups/components.html` was not rebuilt (no token changed).
- 4.7, **still owed to the teacher:** the translucent-bar scroll check on the oldest Android phone the class uses, now for the
  player's top bar and next-item bar as well as Home and the module page (1.3, 3.5). No phone was available; the bars were not
  made solid. Also owed: a full "Test the parts" run inside the player on a phone, and full screen on a phone with a notch.
- 4.7 checks: `npm test` 1280 of 1280 (1270 plus 10), `npx tsc -b` clean, `npm run verify:offline` passed (22 files, 9 fonts),
  `tests/content-freeze.test.ts` untouched and passing. No em or en dash in any new user-visible string.
- 2026-11-17, task 5.1 (Sonnet 5.5): Labs gallery and lab full screen. `src/routes/Labs.tsx` rewritten (gallery: `.page.split`,
  statement and filter chips in the aside, one `.index-block` per kind; full screen: back link "Labs", `h1` with the lab's
  title, `LabFrame` at 1040px, `moduleId="labs"`, frame and sim keyed by lab id). Both routes lost their `LegacyPage`
  wrapper in `src/App.tsx`. New pure helper `src/lib/labsGallery.ts` (`kindOfLab`, `groupLabs`, `moduleNumbersFor`,
  `moduleLine`) with `tests/labs-gallery.test.ts` and `tests/labs-route.test.tsx` (chip filter, no done or score text,
  `moduleId: 'labs'` and the card's config reach the sim, unknown lab). Three CSS lines (`.lab-page`, `.lab-page-title`).
  `src/content/labs.ts` and `tests/registry.test.tsx` untouched; full suite 1293 passing, `tsc -b` clean.
- 5.1, decisions: (1) **The meta line is derived, not authored:** the spec asks for "the module" but the registry carries
  none, so `moduleNumbersFor` scans `MODULES` (through `outcomeItems`, so it survives 6.10) for lab items with the same
  `simId` and, for a shell, the same `activity` or `scenario`. The 3D workbench and PCB layout are embedded by no lesson,
  so they read "Extra practice" (the mockup's "Modules 3, 4 and 9" for the workbench is a stand-in). The module number is
  not an answer. Spec line "no string not in the registry" is therefore met except for these module lines, the `h1`,
  intro and chip labels. (2) Chip labels and index headings come from `groupLabs`, so a kind that empties loses its chip.
  (3) The lab page's frame head shows `labName(simId)` ("Multimeter lab" etc.), the h1 the card title. (4) The unknown-lab
  card is a plain `.page` with "Not found", "There is no lab by that name." and a "Labs" back link; 5.5 owns the shared
  not-found card and may replace it. (5) The old `.rack`/`.rack--labs` CSS is now unused by `Labs.tsx`; left for 7.1
  because `tests/tokens.test.ts` pins parts of it.
- 5.1, mutation checks (each failed its test, restored): exercise match ignored (needed a stronger test, now compares
  another scenario's modules), empty groups kept, `moduleId` 'm1', chip filter ignored, troubleshoot sorted as a lab.
- 5.1, browser check (epas-dev, JS reads plus screenshots; storage cleared, consent declined). **390:** gallery 19 cards in
  Labs 4, Fault finding 8, Activities 7, chips All pressed, no sideways scroll; frame edge to edge on all nine labs
  opened (multimeter, workbench, PCB, psu, fault-fan, lighting-parts, flat-iron-parts, tv-boards, control-board,
  audio-signal), canvas present for the two WebGL labs, psu and Service Mode still dark; unknown lab shows the not-found
  card. Multimeter full screen by real click: same frame and canvas, fixed 0,0 390x844, dialog, Escape returns, canvas
  unchanged. **1280:** aside sticky at x 64 (443 wide), list at x 580; Fault finding chip leaves only that index (8);
  frame 1040 wide for every lab, h1 above it. Not done: finishing a run to read the stored `SimRecord` (covered by the
  unit test on props, and the sims are unchanged), and comparing each body pixel by pixel against the Phase 0 baseline.
- 2026-11-17, task 5.2 (Opus 5.5): Progress. `src/routes/Progress.tsx` rewritten to `screens/progress.md` as a `.page
  split` (aside: `h1` "Your progress" and the "You" card with the code in Geist Mono, the name if any, and the consent
  answer; main: the Modules index, "Your data file", the Evaluate card, the quiet "Teacher" link). The `/progress` route
  no longer has `LegacyPage`. New engine `src/lib/progress.ts`: `progressView` (row words, test states, gain line,
  ticks), `consentWords`, `surveyStatus`, and **the export glue the screen used to hold inline: `dataFile(state, at)`
  and `spreadsheetFile(state, at)`**. `src/lib/course.ts` only gained `export` on `railTicks` (so a not-started row
  has no blue tick, as on Home). CSS: one `Progress` block in `src/index.css` (`.progress-*`, `.quiet-link`).
- 5.2, **the 0.4 snapshot hole is closed for Progress**: `tests/fixtures/characterise/export-store.ts` now calls
  `dataFile` and `spreadsheetFile` for the student bundle and CSV, so a change to what the screen saves fails
  `tests/export-snapshot.test.ts` (mutation-checked: `filesFromStudent: 2` and an altered bundle each failed it). The
  class table there is still a copy of `forExport` in `Teacher.tsx`: **5.4 must move that into an engine the fixture
  imports, the same way.** `downloadJson`/`downloadCsv` (indentation, BOM) are unchanged.
- 5.2, decisions: (1) row words: "Not started • t items" (Home's wording; satisfies the spec's "Not started" state),
  "d of t items done", or "Complete" with the green check; second line "Pre-test Done • Post-test Not taken"; third
  line "Competencies gained g of m" only when m > 0, computed exactly as the old table (`competencyGains`, `ordered`
  and both sides measured). The old "Lessons done" column is replaced by the items count. Rows are links to the module
  page, as the old titles were. (2) Consent words: "Taking part in the study", "Not taking part in the study", and for
  a legacy record with no `research` field "No answer recorded on taking part in the study". (3) The declined note
  and the survey-count note from the old screen are kept word for word inside "Your data file". (4) The Evaluate card
  always says what the survey is ("20 statements on how well the app works for you, each answered from strongly
  disagree to strongly agree.") and adds "Answered" with a check when complete; its button stays secondary, so the
  save is the screen's one primary. (5) **No reset control was added**: Progress had none; "Not you?" stays on Home's
  foot (3.3). (6) The spec's itemsDone assertion already existed in `tests/export.test.ts` (2.3); not duplicated.
- 5.2, tests: `tests/progress.test.ts` (16, engine) and `tests/progress-screen.test.tsx` (12, the real route table,
  `src/ui/download` mocked to capture both saves). Red first: the engine file failed to resolve; 8 of 12 screen tests
  failed against the old screen. Mutation checks (19, each restored by the runner and checked): glue `filesFromStudent`
  2, bundle without the time, bundle of altered state, file name changed, screen saving raw state, CSV missing the
  header, `ordered` dropped from the gain filter, pre/post facts swapped, legacy consent read as declined, survey
  complete without a respondent, blue tick on unstarted rows, "Complete" never shown, Evaluate button primary, Teacher
  link removed, declined-note condition flipped, "Answered" always shown, page order broken, tests line removed. All
  killed. `tests/export.test.ts`, `tests/merge.test.ts`, `tests/content-freeze.test.ts` unchanged and passing.
- 5.2, **byte comparison** (epas-dev; `URL.createObjectURL` and the anchor click intercepted in the page, the clock
  pinned to `2026-11-14T08:00:00.000Z` for the two clicks, real buttons pressed): (a) the fixture `AGREED` store put in
  `epas.v1`: the saved `epas-EPAS-FIX2A3.json` (4996 bytes) and `epas-EPAS-FIX2A3.csv` (2044 bytes, starting EF BB BF)
  are byte-identical to master's output in `tests/fixtures/characterise/export.json` (written on master at `aef242c`).
  (b) The same store with `itemsDone` on m1 and an `itemsDone`-only m5 entry: still byte-identical to master's, and the
  JSON never says `itemsDone`. (c) The `DECLINED` store: both files byte-identical to the old screen's glue
  (`toBundle(state)` and the header plus `csvRow(..., filesFromStudent: 1)`) run in the page from `src/lib/export.ts`.
- 5.2, browser check (epas-dev, light scheme; screenshots come back cropped, so figures are JS reads). **1280:** h1 56px,
  aside sticky at x 64 (443 wide), card under it; Modules at x 580 (621 wide), 9 rows; m1 row "3 of 10 items done",
  "Pre-test Done • Post-test Done", "Competencies gained 1 of 3" (the old table's figure for that store); one primary
  (`rgb(29,28,26)`) "Save my results for my teacher" 44px, secondary beside it; Evaluate card then Teacher link (52 x
  44, `--ink-3`). No dash in `main`. **390:** `scrollWidth` 390, nothing past the right edge; order h1, card, Modules,
  data file, Evaluate, Teacher; both save buttons full width 44px; the Teacher link ends above the 58px tab bar. Fresh
  declined store with the survey answered: every row "Not started • t items", "0 of 9 started", no blue tick, card "Not
  taking part in the study", Evaluate card shows "Answered", the survey-count note gone. Keyboard: Tab from "Open the
  survey" reaches Teacher with a 2.4px blue focus ring; Enter goes to `#/teacher` with Progress the current tab.
- 5.2 checks: `npm test` 1321 of 1321, `npx tsc -b` clean.
- 2026-11-18, task 5.3 (Sonnet 5.5): Evaluate. `src/routes/Evaluate.tsx` restyled to `screens/evaluate.md` (`.reading.evaluate`, back link to Progress, respondent as the shared `.option` rows, each category an `h2` with its statements as hairline-parted fieldsets, each a five-pill `.likert` scale of real radios, end labels "Strongly disagree" and "Strongly agree" under it, a `.textarea`). CSS block "Evaluate" appended to `src/index.css`. Save logic (debounce, unmount flush, `setSurvey` on every click), the 20 items, the reserved keys and all copy are untouched; `tests/survey.test.ts`, the freeze test and the rest pass (1321 of 1321), `npx tsc -b` clean. No new test (styling only, as the plan says).
- 5.3, **decisions:** (1) the spec says "One primary Submit", but today nothing is submitted: answers save as you click, and CLAUDE.md and the spec both pin when they are saved. A Submit that does nothing would be false, so the primary plate is "Done" (a link to Progress; the unmount flush writes the last keystroke), and the status line still says there is nothing to submit. (2) A pill shows 1 to 5; its word is a visually hidden span inside the label, so a screen reader hears "3 Neutral" while only the two end words are drawn (the end labels are `aria-hidden` to avoid reading them twice). (3) The word "Strongly agree" etc. are the existing LIKERT strings, unchanged.
- 5.3, browser check (epas-dev, declined consent, storage cleared; JS reads plus screenshots). **390:** no horizontal scroll (scrollWidth 390), 100 pills (20 items x 5), every pill 44 px high and at least 54 px wide, h1 30 px; keyboard only: focused the first pill, three ArrowRights selected 4, the focus ring is a 3 px solid outline on the pill, and `epas.v1` `survey` held `{fs1: 4}` after the debounce, matching what was chosen. **1280:** reading column 656 px, pills 44 x 109, no horizontal scroll, categories and hairlines read cleanly. Not done: a pass answering all twenty by keyboard only, and the respondent rows by keyboard (same native radio behaviour).
- 2026-11-25, task 5.4 (Opus 5.5): Teacher and Consent. Both files were where the plan said, and both were identical to
  `master` (`e48d8c8`) before this task. Both routes dropped `LegacyPage`. CSS: one "Consent and Teacher" block at the end
  of `src/index.css` (`.page.consent`, `.page.tool`, `.field-label`, `.input--text`, `.field-error`, `.consent-answers`,
  `.tool-*`, `.file-input` with its picker button drawn as the secondary capsule, `.tool-table`).
- 5.4, **the 0.4 snapshot hole is closed for Teacher too.** New engine `src/lib/teacher.ts` holds every line of glue the
  screen used to hold: `checkPin` (the two PIN messages as constants), `readExport` (a file's text to a `LoadedFile`, or a
  rejection with `parseBundle`'s reason), `foldRejected`, `mergeView`, `fileRows`, `forExport`, and the three saves
  `classFile(groups)`, `codebookFile()`, `rubricFile(groups)`. **`classFile` takes every group and filters through
  `includedStudents` itself**, so no caller can hand it a list that skipped the consent rule. Nothing in it decides who
  is in the study; it only calls `merge.ts`. `tests/fixtures/characterise/export-store.ts` now reads each fixture file
  through `readExport` and builds the class table, codebook and rubric through the engine; the snapshot still passes
  against `export.json` unchanged. `merge.ts`, `export.ts`, `tests/merge.test.ts`, `tests/export.test.ts`,
  `tests/export-snapshot.test.ts`, `tests/shell.test.tsx` and `tests/content-freeze.test.ts` are untouched and passing.
- 5.4, decisions: (1) **The spec's "per-file table" did not exist on master**, so it was added, derived in `fileRows`:
  one row per file read (in load order), then one per file that could not be read; columns File, Student code, Taking
  part (Yes, No, "No answer" for a file from before the choice) and In the class table ("Yes" only for the included
  student's newest file, "No, a newer file is used", "No, left out", "Could not be read"). Consent is per student here
  too: the agreeing file of a student whose files disagree reads "No, left out" (tested, mutation-checked). (2) The
  existing summary messages are kept word for word; "Left out on purpose" and the repeated hand-in warning are now
  `callout--caution` (the warning gained the lede "Handed in more than once"; its `role="alert"` is kept). (3) Four cards
  as the spec lists: the PIN (locked state), "Files handed in", the read summary with the table, "Files to save". The
  card headings "Files handed in" and "Files to save" and the table's headers are new words; the file input is labelled
  by the first. (4) The PIN field gained a visible `<label>` "PIN" and `aria-describedby` to its error; the Consent name
  field's label is now tied to it with `htmlFor` (it was not on master). Neither changes a word of the screen. (5) A name
  or a PIN is typed in the sans face (`.input--text`), not the mono `.input` face, which design-system.md 11 keeps for
  measurements. (6) No form element was added, so Enter in the PIN field still does nothing, as on master. (7) Both
  screens are one 720 px column at every width (neither is an index, so neither splits at 1024).
- 5.4, tests (written first, red against the old screens): `tests/teacher.test.ts` (17, engine),
  `tests/teacher-screen.test.tsx` (12, real route table, `src/ui/download` mocked, files selected through the real input;
  jsdom's `File` has no `text()`, so the test gives each file one), `tests/consent-screen.test.tsx` (7). The Consent text
  test pins every text node of master's screen in order; it passed against master's file before the restyle, which is
  what proves the pin right. The Teacher screen test compares `toCsv` of each saved file with `export.json`, and walks a
  declined student from the Consent screen to the class table.
- 5.4, mutation checks (byte-safe runner, every file compared with `cmp` afterwards): engine: `classFile` without
  `includedStudents` (killed by all three files), `filesFromStudent: 1`, the oldest file reported, `research` read as
  true (killed by all three), PIN length 3, PIN trimmed, `foldRejected` keeping read names, `fileRows` newest swapped,
  `fileRows` deciding consent per file, the rubric filtered by consent (all three), `repeated` counting single files;
  screen: rubric from the included list, Save not primary, the left-out callout red, the repeat warning without
  `role="alert"`, PIN never stored, the table unwrapped, Start again keeping files, a second selection replacing the
  first, the screen forcing `research: true`; Consent: "I agree" primary, decline recorded as yes, one word changed,
  navigating elsewhere, the label untied. All killed. Three first survived and the tests were strengthened before the
  rerun: `forExport` reporting `files[0]` (both files of the "twice" case had the same state), per-file consent (the
  agreeing file was the older one), and `filesFromStudent` on the screen. `filesFromStudent: 1` still survives the
  snapshot alone, unavoidably: `export.json` has one file per student. It is killed by both other files.
- 5.4, **byte comparison** (epas-dev; `URL.createObjectURL` and the anchor click intercepted in the page, raw bytes read
  with `arrayBuffer`, because `Blob.text()` silently drops the BOM and made an identical file look 3 bytes short): the
  three fixture students' files (AGREED, DECLINED, LEGACY saved at the `export.json` times) selected through the real
  file input with a `DataTransfer`, the three real buttons pressed: `epas-class.csv` 2282 bytes, `epas-codebook.csv`
  19749, `epas-rubric-sheet.csv` 10268, each starting EF BB BF and **byte-identical** to BOM plus master's
  `classCsv`, `codebookCsv`, `rubricCsv`. Table: FIX2A3 Yes/Yes, FIX3B4 No/"No, left out", FIX4C5 Yes/Yes.
- 5.4, **declined-student path** (390 x 844, real clicks): cleared storage, deep link `#/m/m1/lo/lo3/r2` landed on
  `#/consent` in bare chrome (no tabs, no tab bar); typed "Ana Cruz", pressed "Use the app without taking part": stored
  `research: false`, no name, `consentedAt` set, Home with the tab bar. Opened m1, an m1 lesson, the lighting-parts lab and
  Progress, all rendered. "Save my results for my teacher" wrote `epas-EPAS-7P6T7Q.json` (321 bytes, `research: false`,
  no name). On `#/teacher`: "123" gave "Choose at least four characters." in the caution brown, "1234" opened "Merge a
  class". That real file plus AGREED and LEGACY: "2 students will be in the table, from 3 files.", the declined code in
  the caution callout with "chose not to take part in the study", its table row "No, left out"; the saved class table
  (2282 bytes) and rubric sheet (10268 bytes) are byte-identical to master's glue run in the page (`take` and the inline
  `forExport` from `git show master:src/routes/Teacher.tsx`, over the unchanged `merge.ts` and `export.ts`); the class
  table lacks the declined code and the rubric sheet has it. "Start again" emptied the table and the file input.
- 5.4, browser check, layout. **390:** Consent card 350 wide, `h1` 30px in `--ink`, the code in Geist Mono, both answers
  `btn--secondary` 310 x 44 stacked, no primary, `scrollWidth` 390. Teacher locked: one primary "Set this PIN". Teacher
  open: three cards 350 wide, one primary "Save the class table", the picker button a 44px capsule, the 520px table
  scrolling inside its 310px wrapper, nothing else past the right edge. **480:** both answers side by side, 195 x 60 each
  (the long label wraps; the grid keeps both the same height). **1280:** Consent card 720 at x 272, answers side by side
  327 x 44 each, no tabs; Teacher column 720, `h1` 40px, Progress the current tab, table 664 wide with no scroll. Tab from
  the name field reached "I agree to take part" with the 2.4px accent ring; Enter recorded `research: true` with the
  trimmed name and went Home. Console: only the Vite HMR websocket noise. Screenshots of an emulated width come back
  cropped, as earlier tasks noted, so figures are JS reads.
- 5.4 checks: `npm test` 1357 of 1357, `npx tsc -b` clean. Not done: Windows forced-colours on the picker button (a
  `ButtonText` border is set for it), and the Teacher screen with a file that reads but fails `csvRow` (the "Saved, with
  gaps" callout; its logic is unchanged and `classTable` holds it in `tests/export.test.ts`).

- 2026-11-25, task 5.5 (Sonnet 5.5): update prompt and not-found. `src/ui/UpdatePrompt.tsx` keeps its logic untouched
  (`useRegisterSW`, `mayPrompt(pathname)`, in flow, `updateServiceWorker(true)` from one button); only the look changed:
  a `.update-bar` band (paper fill, hairline under it, `--text-sm` copy in `--ink-2`, one secondary `Button` "Update now",
  full width under 480 px). The button is **secondary, not primary**, so a notice never takes a screen's one primary; the
  old plate was primary. Copy unchanged word for word. `tests/update-prompt.test.tsx` and `tests/updates.test.ts`
  unchanged and passing. `src/ui/NotFound.tsx` is now the one not-found card for all four places: it gained optional
  `message` and `back` props (`module` is optional). The catch-all route in `App.tsx` showed "Not built yet", which is
  false for a mistyped address, so it now renders `<NotFound />` (back link home) and `NotBuiltYet` and the `Tape`
  import are gone. `ModuleOverview` and the unknown-lab card in `Labs.tsx` (the plain 5.1 one) use it too; the lab card's
  back link is labelled "Labs" because `tests/labs-route.test.tsx` looks for that name. `LegacyPage` is still used by
  `/evaluate` in `App.tsx` (5.3 restyled the screen but left the wrapper), not touched here.
- 5.5, tests: new `tests/not-found.test.tsx` (3: catch-all, unknown module, unknown lab; red first, 3 of 3 failing).
  Mutation checks: `back` ignored in `NotFound` killed the lab test; the catch-all reverted to a "Not built yet" page
  killed the catch-all test; both restored. `npm test` 1360 of 1360, `npx tsc -b` clean.
- 5.5, browser check (epas-dev; JS reads plus one screenshot). **Not-found:** 390 card 350 wide, `h1` 22 px "Not found",
  link 44 px high, `scrollWidth` 390, tab bar present, no "Not built" text; `#/m/zz` and `#/labs/nope` show the same card
  (560 px at 1280) with links to `#/` and `#/labs`. **Update bar: could not be reached in the browser.** The dev server
  registers no service worker, so `needRefresh` never becomes true, and I did not stand up a production preview with a
  second worker version. What I checked instead: the bar's exact markup and classes injected after `.topbar` on the live
  page. 390: 390 wide and 147 high (copy wraps to three lines, button full width 350 x 44), no sideways scroll; 1280: one
  row, 69 high, copy 958 wide, button 126 x 44. Its in-flow position, `mayPrompt` and the button's call are covered by
  the unchanged unit tests, not by this check. Not done: `docs/OFFLINE-CHECK.md`'s real update sequence on a phone.
- 2026-11-25, task 5.6 (Opus 5.5), the Phase 5 review. Read the whole phase diff (`564c7f2..HEAD`, 5.1 to 5.5) against
  `screens/labs-gallery.md`, `progress.md`, `evaluate.md`, `teacher.md`, `consent.md` and `shell.md` (update bar), ran the
  design-system.md 14 checklist at 390 and 1280 (and 320, and 200 percent text), and drove every screen in `epas-dev`.
  **Four defects found and fixed**, each with a test written first and seen red against the defect
  (`tests/phase5-review.test.tsx`, 11 tests): (1) **`/evaluate` was still wrapped in `LegacyPage`** (5.3 restyled the screen,
  5.5 noted the wrapper): the reading column sat inside the old `.wrap`, so at 390 the survey was 302 px wide (two gutters,
  every other screen 350) and the `h1` sat at 140 px. The wrapper is gone from `App.tsx`; now 350 px at 390, `h1` at 128,
  576 px measure at 1280 like the player's reading. **`LegacyPage` is now used by no route**; its export in `Shell.tsx` is left
  for 7.1 to delete, as planned. (2) **The update bar was a `--fill` band** (the hover token, and a tinted box, design-system.md
  11); `shell.md` says `--surface` and `--shadow-2`. Now a white surface with `--shadow-2`. (3) **A survey pill's selection
  vanished under forced colours**: it was drawn only with `box-shadow` and a tinted fill, both dropped by forced colours, and the
  radio is opacity 0. A forced-colours block now gives every pill a `CanvasText` border and the chosen one `Highlight`.
  Not seen in a browser (the pane cannot emulate forced colours); held by the CSS test. (4) **200 percent text at 320 px**:
  "Save my results for my teacher" needed 364 px in a 280 px capsule and ran off the screen, and "Save the rubric scoring
  sheet" already overflowed its card at 320 px at normal size; `.progress-actions .btn, .tool-actions .btn` now wrap
  (as `.consent-answers` does), still one line and 44 px at 390 and 1280. `.index-head` (shared with Home and the module
  page) gained `flex-wrap: wrap` so "0 of 9 started" can drop under "Modules".
- 5.6, **found and not fixed, outside Phase 5's screens** (for 7.3 or whoever owns the shell): at 200 percent text on a
  320 px screen the phone tab bar (`.tabbar`, `repeat(3, 1fr)`) grows to 384 px because the bold "Progress" label cannot
  shrink, and the module page's lead card (`#/m/m9`, "Start the pre-test", `.btn--lg`, `white-space: nowrap`) reaches
  373 px. Both are 3.1/3.4 surfaces; fixing them needs a decision on how a tab label may wrap inside a 58 px bar, so they
  are recorded, not patched here. Everything else at 200 percent and 320 px had no sideways scroll.
- 5.6, decisions: (1) **Evaluate's "Done" link stands** in place of the spec's "Submit": answers save on every click and on
  unmount, and nothing is submitted, so a Submit would be false; "Done" is the one primary, goes to Progress, and the status
  line says there is nothing to submit. (2) The not-found card at 1280 sits left in the 1216 px `.page` (x 72), not centred;
  it lines up with the page grid, so left as is. (3) The Labs gallery's derived module lines ("Module 4", "Extra practice")
  name a module, never an answer; the blurbs are the registry's and `tests/registry.test.tsx` holds them. No new list
  follows an answer order (gallery and Progress are in registry and course order). (4) No token changed, so
  `mockups/components.html` was not rebuilt.
- 5.6, **consent promise, end to end** (epas-dev, 1280, real clicks for the decision): cleared storage, deep link
  `#/labs/meter` went to `#/consent`; pressed "Use the app without taking part"; Progress's real "Save my results for my
  teacher" saved `epas-EPAS-M6SRJN.json` (`research: false`, no name). On `#/teacher` (PIN set), three files through the real
  input: an agreeing student, the declined file, and an older copy of the declined student's file edited to `research: true`.
  Screen: "1 student will be in the table, from 3 files.", the declined code in "Left out on purpose" (files that disagree),
  the repeat warning, rows Yes/Yes, No/"No, left out", Yes/"No, left out". The saved class table has 2 lines (header and the
  agreeing student) and **does not contain the declined code**.
- 5.6, **update bar with a real waiting worker** (the item 5.5 could not do): built the PWA, served `dist/` with `vite
  preview` through a temporary `epas-preview-tmp` entry in `.claude/launch.json` (removed with `git checkout` before
  committing), let the worker control the page, then made `dist/sw.js` byte-different and called `registration.update()`.
  With a worker `installed` and waiting: **withheld on `#/m/m1/test/pre` and on `#/consent`, shown on `#/progress` and
  `#/labs`**, in flow under the top bar, one secondary "Update now" (the screen's one primary still "Save my results for my
  teacher"). Rebuilt with the fixes, pressed "Update now" by real click: the page reloaded on `#/progress` under the new
  worker with the new CSS file and `research: false` still stored. Then a third worker change showed the restyled bar: white,
  `--shadow-2`; 390: 390 x 146, button 350 x 44, `scrollWidth` 390; 1280: 68 high, copy 958 wide, button 126 x 44. The
  test origin's worker and caches were unregistered afterwards. Not done: `docs/OFFLINE-CHECK.md` on a real phone.
- 5.6, browser check (epas-dev; JS reads, screenshots cropped as before). **390:** Labs 19 cards (Labs 4, Fault finding 8,
  Activities 7), chips 36 px inside the 44 px hit area, all 19 lab pages open with the frame 390 wide, Service Mode scope on
  the 8 fault labs, canvas on the multimeter and workbench, `.instrument` on the psu; Progress, Evaluate, Teacher, Consent,
  not-found: one `h1`, at most one primary, `scrollWidth` 390, every control 44 px or more. Evaluate by keyboard: focus on
  the first pill, ArrowRight twice, Tab, ArrowRight stored `{fs1: 3, fs2: 2}`, ring visible on the pill. **1280:** Labs and
  Progress split (aside sticky at x 64, 443 wide; index at x 580, 621 wide), lab frame 1040, Teacher and Consent one 720
  column, Evaluate 656 column. Not done: hover and pressed states by pointer (CSS read instead), reduced motion,
  transparency and contrast switched on (the pane cannot emulate them), and the oldest-phone scroll test.
- 5.6, **release file**: `npm run build:file` wrote `release/EPAS-Grade-12.html` (1771 KB). **It could not be opened from
  the file system**: the built-in browser cannot open `file://` and the Playwright tool refuses the `file:` protocol. Checked
  instead: one HTML file, two inline scripts, no `src`/`href` to anything but `data:` URIs (the only other `href=` strings are
  inside the bundled JS), no `serviceWorker.register`, and both 5.6 CSS fixes present in it. It also ran when served by the
  dev server at `/release/EPAS-Grade-12.html` (Vite injects its client there, so that is not the file:// check): Labs,
  Progress, Evaluate (no `.wrap`), Teacher and not-found rendered, `scrollWidth` 390.
- 5.6 checks: `npm test` 1371 of 1371 (67 files), `npx tsc -b` clean, `npm run verify:offline` passed (22 emitted, 22
  precached, 9 fonts), `npm run build:file` and `npm run build:apk` (web bundle and `cap sync`) succeeded. `cap sync` left
  only the two known line-ending-only `android/*.gradle` changes, which are not committed. `tests/content-freeze.test.ts`
  untouched and passing.
- 2026-11-25, task 6.1 write (Opus 5.5): Module 1 is in the new shape, commit `b644d43`. `lo3` is the `lessons.md` 6
  sample **pasted unchanged** (diffed string for string against the document, and now held by a new test in
  `tests/course-content.test.ts`, "is Module 1 lo3 as shipped, pasted unchanged (A3)", which compares it with
  `SAMPLE_ITEMS` in `tests/fixtures/course/good.ts`). Its outline reads 4 and 5 minutes, as 2.2 and 2.4 said; no
  `minutes` was set, because setting one would change the approved sample. `lo1` "Servicing electronic products": r1
  "Electronic products as systems" (stages of a mains radio, symptom against fault, a `terms` block), r2 "The service
  procedure" (safety, a seven-step procedure, a worked example: a mains radio with a blown fuse and a shorted rectifier
  diode). `lo2` "Identifying components": r1 "Passive and active components" (the old table, polarity marks as `terms`,
  a safety block), r2 "Reading the value on a part" (four and five band codes, the one diagram, ceramic codes, printed
  ratings), then lab1 "Multimeter lab: explore the meter" (the frozen `identify` preset, 10 min). Prose: lo1 291 and 444,
  lo2 231 and 371 words; outline 4, 6, 4, 5 minutes. Old item ids `l1`, `l1-lab1` are gone from m1 (routes
  `#/m/m1/lo/lo3/l1` and any `itemsDone` key on them now point at nothing; nothing has shipped, so nothing to migrate).
- 6.1, **for the 6.1s safety read, every safety sentence and power transition.** Old lo1 safety, both sentences, are
  word for word in lo1 r2's safety block. Added there: the positive list from the sample ("only two things may touch
  the inside: the insulated meter probes and the insulated clips of a bleeder resistor"), the A3 line "Open a mains
  appliance only in the workshop, with your teacher present." (reused from lo3), and **one new rule of mine**: look at
  cord, plug and case before plugging a unit in to see its fault, and if the insulation is cut, the case cracked or it
  smells burnt, do not plug it in but show it to the teacher. Old lo1 steps: all six are in the new seven (1 confirm,
  2 isolate, 3 inspect, 5 test stage by stage, 6 repair, 7 reassemble and test), plus a new step 4 (check the filter
  capacitor on DC volts and discharge it, pointing to the lo3 section by name). Power: step 1 connected with the case
  closed; 2 isolates; 3 to 6 each open "With the supply still isolated"; 7 closes the case and only then restores the
  supply. The worked example traces the same way (given: powered, closed; step 1 isolates; steps 2 to 5 each say
  isolated; the result restores only after the case is closed). Old lo2 had no safety block; **new** in lo2 r1: an
  electrolytic fitted the wrong way round can burst when power is applied (restated in its summary). lo3's statements
  are the sample's, already checked in `lessons.md` 7.
- 6.1, **hand checks.** Surfaces (rule 8): every title, section name, `learn` line, brief, caption and the diagram's
  `alt` swept against all m1 mcq keys and all six m1 bank keys by word overlap; the hits are subject words
  ("symptom", "fault", "component", "tolerance"), none names a key, by my reading. Bank (rule 9): no stem, keyed option
  or number reused; the band cases are brown green yellow gold (150 kilohms), green blue gold gold (5.6 ohms) and red
  red black brown brown (2.2 kilohms, 1 percent), against the bank's red violet brown gold and brown black orange
  gold and the quiz's yellow violet red gold; the lo1 example avoids any open-circuit (OL) reading, which is
  b-m1-c3-a's case. **For 6.1s to judge:** lo1 r1 says "Replacing a part before testing it wastes the part and does
  not prove where the fault was" (the wording of m1-lo1-q1's rationale), which teaches the idea b-m1-c1-b keys
  without its words or case. Rule 11: all six lo1 and lo2 items answered from the new text; no rationale contradicted.
- 6.1, **found, not mine to fix (frozen):** the lo2 Free look lab's only bench part is a fixed 4.7 kilohm resistor,
  banded yellow violet red gold, which is exactly m1-lo2-q1's case, and it sits right before that quiz with a working
  meter (it read 4.73 kilohms in the browser). It was the same on `master` (the lab and quiz are frozen, and the part is
  fixed in `src/interactives/meter/MeterLab.tsx`). Measuring it is doing the work, and the 5 versus 10 percent choice
  still needs the band read, so I judge it a weak tell, not an exploit; 6.11 or 7.3 should decide.
- 6.1, **files beyond the plan's list, each forced by the rewrite:** `tests/player.test.tsx`, `tests/player-view.test.ts`
  and `tests/routes.test.tsx` drove the player over the real m1 by its legacy keys; they now use the new keys, with
  each test's meaning kept (a reading whose next item is the quiz is now `lo1/r2`; the outline section buttons are
  found by `name ?? title`; the redirect test reads the first item through `outcomeItems`). Their m2 keys are
  untouched (m2 is still legacy), so **6.2 will break the m2 keys in `tests/player.test.tsx` the same way**.
  `tests/fixtures/course/bad.ts`: the three legacy-lesson fixtures used m1 lo1 as their legacy outcome; a helper
  `legacyLo1` now turns lo1 back into master's lesson inside the fixture, and "a name equal to another outcome's
  title" deletes lo1's new `name` first. `tests/course-content.test.ts`: `check()` now unions the registry's real
  diagram ids with a fixture's, because every fixture is built on m1, which now draws `resistor-bands`.
- 6.1, **decisions.** (1) One diagram, `resistor-bands` (`src/content/diagrams/ResistorBands.tsx`): which end to read
  from is a spatial fact. Real band colours as objects, no red, the reading arrow the one accent, `maxWidth` 460 so
  labels are 13.4 px at 390 and 17.6 px at 1280. (2) The colour code is two two-column tables (0 to 4, 5 to 9), not
  one of four columns: every reading table has a 520 px minimum width, and at 390 px the fourth column (the digits 5 to
  9) sat off screen. (3) lo2 r2 also teaches five bands, the ceramic code and the J, K and M letters, and black and
  gold as the third band, because the lo3 graded lab hands out exactly those parts. (4) The lab brief uses the lab's
  own words ("Tap any part of the meter to see what it is for").
- 6.1, mutation checks (each restored from a byte copy, `cmp` clean): diagram unregistered (88 failed), an em dash in
  lo2 text (82), "continuity" in a lo1 `learn` line (75), "270 ohms" in lo2 text (83), one word of the pasted lo3
  changed (1, the new test), an lo1 quiz option changed (1, freeze), the lo2 lab preset changed (1, freeze). Red
  first: none possible as the plan says (no new test is listed; the guard passed on legacy m1 before the rewrite).
- 6.1, browser check (epas-dev, light scheme; figures are JS reads of the live DOM). **390 x 844:** cleared storage,
  declined consent, the module page lists 13 items with the outline lines above; sat the pre-test through the page;
  read all six readings: one `h1`, the authored `h2`s, safety `role="note"` before each procedure, steps 7 and 9,
  examples, `dl.terms`, `scrollWidth` 390 on every one; the radio table scrolls inside its wrapper (520 in 350); the
  diagram 350 x 155 with no label overlap. Free look lab: canvas, safety callout, the meter read 4.73 kilohms once
  switched on and wired up. Test the parts lab: canvas, "Sample 1 of 5", 0.00 V on DC volts then over-range on 200
  kilohms. lo2 practice quiz: three questions, feedback, "You scored 2 out of 3". **1280 x 800:** outline shows the
  three section names, article 656, tables 576 with no scroll, diagram 460 wide. No console error after a reload and a
  walk of all six readings (an earlier duplicate-key warning came from the four-column table, since split).
  **Not done:** a full graded run of the Test the parts lab (it is the frozen lab 4.3 exercised); the old
  localhost:4173 tab in the pane had its storage cleared by my mistake before I switched to the dev server tab.
- 6.1 checks: `npm test` 1372 of 1372 (1371 plus the new lo3 test), `npx tsc -b` clean, `tests/content-freeze.test.ts`
  untouched and passing.
- 2026-11-25, task 6.1s safety read (Opus 5.5, did not write m1): `docs/redesign/safety-reads/m1.md`. Every old safety
  sentence and power transition found. Six fixes, all in lo1 r2 of `src/content/m1.ts`: (1) step 4 now re-measures
  after discharging, until close to zero, before anything else touches the board (it let a student bleed once and
  handle the board unproven); (2) the plug-in rule was a negative list ("if cut, cracked or burnt, do not plug in"),
  now "only when its cord, plug and case are whole", listing what whole means, "if not, or if you are not sure",
  in the safety block, step 1 and the summary; (3) step 1 stops at once on sparks, smoke or a hot smell; (4) step 7
  names the transition for a repair that fails ("go back to step 2 and isolate it again before the case is opened");
  (5) the example said the rectifier was "one stage after the fuse", it is two by the reading's own table; (6) the
  example now refits the lifted diode legs before closing. Three non-safety phrases were cut to hold lo1 r2 at 448
  words (was 444, rose to 465), still 6 minutes; one of them, "Note what it does and when", echoed `b-m1-c1-a`'s key.
  lo2 and lo3: none. **Open questions judged:** lo1 r1's "Replacing a part before testing it..." against
  `b-m1-c1-b` is the competency taught, not its case: kept. The Free look lab's fixed 4.7 kilohm part (= `m1-lo2-q1`)
  is a weak tell, not an exploit; **6.11 or 7.3** should change `FREE_SAMPLE`'s nominal in
  `src/interactives/meter/MeterLab.tsx` to a value no m1 item, bank item or reading uses. Also for 6.11: lo3's summary
  "reads the part and not the rest of the board" paraphrases `b-m1-c3-b`'s key (approved sample, judged a concept,
  not changed); for 6.8s and 6.9s: keep "capacitors" plural where an appliance has several, since the m1 sample
  says "the filter capacitor". No browser check (none for a safety read). `npm test` 1372 of 1372, `npx tsc -b`
  clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, coordinator (Opus 5.5), after 6.1s: re-ran `npm test` (1372) and `npx tsc -b` (clean) on
  `a39efc3`. **Decision:** 6.11 now names `src/interactives/meter/MeterLab.tsx` for the one `FREE_SAMPLE`
  value 6.1s flagged (the Free look part is m1-lo2-q1's case). Free look writes no `SimRecord`, so the
  research data is not touched.
- 2026-11-25, task 6.2 write (Opus 5.5): Module 2 is in the new shape, commit `015517e`. Outline: lo1 "Designing and
  making a PCB" (r1 "From schematic to layout", r2 "Transferring and etching the board"), lo2 "Soldering and
  desoldering" (r1 "Making a solder joint", r2 "Removing solder from a joint"), lo3 "Kinds of power supply" (r1 "Four
  kinds of power supply"), lo4 "Building a regulated power supply" (r1 "Following the voltage through a supply", r2
  "Assembling the supply and powering it up", lab1 "Power supply lab: build and test a supply", `psu` preset
  `assembly`, 10 min). Prose words 320, 340, 266, 440, 404, 436, 347; every reading computes to 5 min. **lo1's title is
  now the full Budget of Work wording** ("..., including design software and layout transfer techniques"), so its
  competency line prints; `NO_COMPETENCY_LINE` in `tests/course-content.test.ts` is now `[]` with its comment
  rewritten (mutation: the short title back fails `competency-missing`). The 3.5 rename is done: "Heat the joint, not
  the solder" is gone from every surface (the phrase survives only as body teaching, "heating the pad and the lead
  together", which is the skill, not a surface).
- 6.2, **for the 6.2s safety read, every safety sentence and power transition.** Old lo1 safety (etchant, UV, transfer
  iron): word for word in lo1 r2's safety block. Old lo1 steps: all six in lo1 r2's steps; **the PCB lab toner-sheet
  sentence is word for word in step 1**; added: measure the 50 mm bar (step 1), rest the iron on its stand and switch it
  off and unplug it after the transfer (step 3), gloves and eye protection named in the etch step (5). Old lo1 note
  (track width) word for word in lo1 r1. Old lo2 safety (300 to 400 degrees, stand, ventilation, never flick solder):
  word for word in lo2 r1's safety block; **added there**: solder only on an unplugged board; if it has ever been
  powered, measure the filter capacitor on DC volts, discharge through a bleeder and measure again until close to zero
  before the iron touches it; wash hands, no eating or drinking at the bench. lo2 r1 steps: the old five word for
  word as steps 2 to 6, plus a new step 1 (the unplugged and discharged check) and "Rest the iron in its stand" in
  step 5. **New lo2 r2 safety**: pump and braid solder as hot as the tip, point the pump away from people, let braid
  cool, and the same unplugged and discharged board rule. Old lo3 had no safety; **new lo3 safety**: a switching
  supply's input capacitor charges to about 310 V from a 220 V outlet and can stay charged; a positive list (only
  insulated probes and bleeder clips until a meter on DC volts shows it close to zero); open one only in the workshop
  with the teacher. Old lo4 safety (primary at mains; wire and insulate the primary before an outlet; never work on
  the primary plugged in): word for word in lo4 r2's first safety block. Old lo4 note (electrolytic backwards heats,
  vents, bursts; check the stripe twice; easy and loud): word for word, **promoted to a `safety` block** (it injures).
  **Added in lo4 r2 safety**: plug a built supply in only in the workshop with the teacher; while plugged in, only meter
  probes and clips touch the board, only on the low voltage side named as a positive list (rectifier, filter capacitor,
  regulator, output terminals), everything else including primary wiring, inlet, fuse and switch off limits; clip leads
  on before the plug goes in; a probe may be moved while running only on the low voltage side by its insulated grip
  (this is what Task 2 step 6 requires, so it is permitted, not banned; Task 1's "connect your meter before you apply
  power" is the default); measure, discharge and measure again before anything else touches; heatsink before the
  loaded test and let the regulator cool. **lo4 r2 power trace:** 1 to 5 "unplugged"/"Still unplugged"; 6 meter clipped
  with the supply still unplugged and no load, only then plugged in, stop at once on sparks, smoke or a hot smell; 7
  pull the plug, measure, discharge, measure again to close to zero, connect the load while isolated; 8 restore and read
  under load, same stop condition; 9 pull the plug, discharge and re-measure, let the regulator cool, correct a fault
  while isolated, disconnect the load and go back to step 6. Old step "Power up with no load and confirm the output
  voltage, then repeat under load" is steps 6 to 8 with the isolation between them (Task 1 step 7's pattern). The note
  says the supply is plugged in only in steps 6 and 8.
- 6.2, **hand checks.** Rule 8: every title, section name, `learn` line and the lab brief read against the 12 m2 quiz
  keys and the 8 bank keys by meaning. Changed one learn line during the check ("Estimate the ripple left on a filter
  capacitor" to "Work out how far a filter capacitor droops between pulses") so the word "ripple" is not on a surface
  beside b-m2-c3-a, whose key is the only option saying "ripple". **For 6.2s to judge:** lo4 r1 "Describe how a
  variable supply sets its output" and its body sentence (output can be set only as high as the input trough less about
  2 V) teach the concept b-m2-c4-b keys, without its case (no 9 V, no "will not rise"); lo4 r1's text on a bridge
  topping up twice per cycle teaches what b-m2-c3-b and m2-lo4-q2 key, in neither's words. Rule 9: the bank's numbers
  are 12 V, 13 V and 9 V; the readings use a 7805 at 5 V (0.4 A from 11 V for the heat example; 8 V RMS, bridge,
  1000 uF, 0.3 A, 60 Hz for the ripple example, trough 7.4 V against 7 V), a 50 mm print bar measured at 47 mm, a 220 uF
  capacitor desoldered at 350 degrees. The old lo3 case "12 volt regulator fed from 20 volts at half an amp" is gone (it
  was also the lab's own 12 V and 500 mA). No example value equals a lab capacitor choice (100, 470, 2200, 4700 uF).
  Rule 10: no example uses a formative case (m2-lo4-q1 is 12 V, 10.5 V, 500 mA). Rule 11: all twelve m2 quiz items
  answered from the new text; lo1-q2 was not answerable from the old lesson (it never said why the print is mirrored),
  so lo1 r2 now explains it; no rationale contradicted (lo4-q2's "two diodes" agrees with lo4 r1's 1.4 V drop).
- 6.2, **decisions.** (1) No diagram: nothing spatial needed one that the tables and steps do not already say. (2) lo3
  is one reading (404 words); a second would be padding. (3) The lab sits after both lo4 readings (lessons.md 2's
  order), and its brief says how it scores ("the fewer configurations you test before one holds, the higher your
  score", which is `PowerSupplySim`'s 1 minus 0.2 per extra configuration) and never which rectifier or capacitor.
  (4) lo1 r1 states the PCB lab's numbers (1.5 mm, 2.0 mm on a power pad, 1.0 mm minimum width, 0.5 mm clearance, from
  `pcb.ts` and `pcbCheck.ts`); these are rules the lab's own check prints, not a layout.
- 6.2, **files beyond the plan's list:** `tests/player.test.tsx` (one m2 key, `lo2/l1` to `lo2/r1`, as 6.1 predicted;
  no other m2 key in any test pointed at a legacy item) and `tests/course-content.test.ts` (the pinned exception).
- 6.2, mutation checks (each restored from a byte copy, `cmp` clean): lo1's short title back (`competency-missing`, 1
  failed); an em dash in a reading title, b-m2-c1-b's keyed option pasted into lo1 r1 text, and the lab preset changed,
  together (`dash`, `bank-case`, and the freeze's labs hash: 2 tests failed). Red first: none possible (no new test).
- 6.2, browser check (epas-dev, light; JS reads of the live DOM). **390 x 844:** cleared storage, declined consent; the
  module page lists 14 items, **four competency lines** (lo1's now printed), every lesson row locked with "Opens after
  the pre-test"; sat the 4-question pre-test through the page; read all seven readings: one `h1` each, the authored
  `h2`s, safety notes where written (two in lo4 r2), steps 6, 6, 9, examples, the terms list, `scrollWidth` 390 and no
  element past the right edge outside a table wrapper. Lab from its item: brief shown, simulator mounted; tested half
  wave 100u (not stable, score 0), then full wave bridge 4700u (stable): two `psu` records for m2 with
  `preset: 'assembly'`, the second score 0.8. lo2 practice quiz: answered from the reading, "You scored 3 out of 3",
  "Go to next item" shown. **1280 x 800:** article 656 on every reading, tables 576 with no inner scroll, the lab
  frame 925, outline with the four section names, `scrollWidth` 1265 as before. Console: only the dev server's
  WebSocket noise and a duplicate-key warning on "Colour" and "Digit" in the tab's log, the one 6.1 traced to m1's
  old four-column table (no m2 table has a repeated header); I did not reload to confirm it is only old history.
- 6.2 checks: `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.2s safety read (Opus 5.5, did not write m2): `docs/redesign/safety-reads/m2.md`. Every old safety
  sentence and power transition found; every procedure traced and checked against Task 1's and Task 2's steps and
  rubrics. Five fixes, all in `src/content/m2.ts`: (1) lo1 r2 step 6, drilling, now names eye protection (the PCB
  lab's print file already says so); (2) lo2 r1 and r2's dead board rule: "unplugged" is now "its mains plug pulled,
  and no battery or bench supply connected", "if it has ever been powered" adds "or you are not sure", and "its filter
  capacitor" became "each filter capacitor" (Task 2 boards can have several); (3) lo2 r1 adds the iron's own mains
  cord kept clear of the tip; (4) **lo3's switching supply block never said to pull the plug before opening one**: it
  now does, and reads the 310 V capacitor on the highest DC volts range (a low range's lone over-range "1" can be
  misread as 1 volt); (5) lo4 r2: the live positive list is now the four listed points only, with the transformer named
  off limits; a moved probe goes only to another listed point; a variable supply's output control may be turned live
  by its insulated knob only (the outcome is a *variable* supply and a Task 2 bench supply's functional test needs it,
  so the old "hands and tools off" was a latent ban); and the plug kept in sight whenever it is pulled (Task 1 and m1
  lo3's rule). **Open questions judged:** lo4 r1's variable supply rule against `b-m2-c4-b` and its twice per cycle
  text against `b-m2-c3-b` are the competency taught, not the case: kept. **For 6.11/7.3:** `m2-lo4-q2` and
  `b-m2-c3-b` are near duplicates in frozen items (the formative rationale shows the bank key's idea), and the in-body
  headings "Where the surplus goes" and "Ripple and headroom" each share a key-only word (judged acceptable: headings
  render only inside the reading). lo3 r1 now computes to 6 minutes (408 words). No browser check (none for a safety
  read). Mutation: an em dash put into the new lo4 r2 sentence failed `dash` in `tests/course-content.test.ts`;
  restored, `cmp` clean. `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and
  passing.
- 2026-11-25, task 6.3 write (Opus 5.5): Module 3 is in the new shape, commit `12c134b`. Outline: lo1 "How appliance
  motors work" (r1 "Motors in household appliances", r2 "Servicing a motor appliance safely"), lo2 "Testing a motor
  appliance" (r1 "Testing from the plug to the motor", r2 "Reading what the meter shows", lab1 "Fault-finding lab:
  find the fault in a fan", `troubleshoot` `{ scenario: 'fan' }`, 10 min). Prose 287, 447, 259, 381 words; 5, 6, 4, 5
  minutes. Old ids `l1` are gone from m3; no test pointed at an m3 item key, so no test file changed.
- 6.3, **for the 6.3s safety read, every old safety sentence and power transition.** Old lo1 safety: "Unplug the
  appliance before opening it, every time, with no exception for a quick look." word for word in lo1 r2's safety
  block; the second sentence **made exact**: the old "A fan or blender that appears dead can still hold charge in its
  run capacitor" put a run capacitor in a blender (a universal motor has none, as r1's own table says), so it now
  reads "A fan that appears dead can still hold charge in its run capacitor, and a fan or blender motor that starts
  unexpectedly while your hand is near the blades causes serious injury". Old lo1 note (never bridge a thermal fuse,
  house fire): word for word, **promoted to a `safety` block** in lo1 r1 (fire injures; 6.2's precedent). Old lo1 six
  steps: all in lo1 r2's nine, in order (unplug = 2, open and photograph = 3, shaft = 4, inspect = 5, test from the
  plug inward = 6, clean, lubricate = 7, reassemble and run under load = 8), so `m3-lo1-q3` reads straight off them.
  The old step 1 "let any capacitor discharge" is now stronger: step 2 says the capacitor may still hold its charge
  and step 3 measures it on the highest DC volts range, discharges through a bleeder and measures again to close to
  zero before anything else touches. Old lo2 safety: second sentence word for word in lo2 r1's safety block; the
  first **changed on purpose**: "before you put a meter or a finger on its terminals" banned the DC volts probe the
  house pattern (and step 1) requires (rule 3), so it is now "before you measure it in ohms or capacitance, and
  before a finger goes near its terminals", with the positive list and the DC volts check after it. Old lo2 texts
  (fixed order, continuity question) word for word in lo2 r1; old lo2 table in lo2 r2, with the first row
  **corrected**: "Plug pins, switch on: under an ohm, meter beeps" is wrong for a motor appliance (across the pins with
  the switch on you read through the winding), so the row is now "Each cord conductor, flexed", pin to its terminal
  inside, which is Task 3 step 4.
- 6.3, **added (the row's "watch for", written in from the start):** blades coast after switch-off, wait until blades
  and shaft have stopped (safety, lo1 r2 steps 2 and 9, lo2 r1 steps 1 and 9, both examples); a resettable thermal
  cutout can restart a stopped motor that is still plugged in (lo1 r2 intro); hands, hair, loose clothing and tools
  away from blades and shaft while plugged in; plug in only with cord, plug and case whole (m1's list) **and** the
  blade guard, or a blender's jar and lid, fitted; set the switch to off before the plug goes in and switch on with
  hands clear; a motor that does not turn is switched off within a few seconds (a stalled winding heats fast); stop
  at once on sparks, smoke or a hot smell; positive list (insulated probes and bleeder clips only) until each motor
  capacitor reads close to zero on the highest DC volts range (6.2s); workshop with the teacher (A3); the plug kept in
  sight; a run recharges the capacitor, so a failed repair goes back to the discharge step (Task 3 step 10's rule);
  capacitance measured with one lead lifted (Task 3 step 7); earth pin to touchable metal only if there is an earth
  pin (Task 3 step 5); "never put the meter on continuity or resistance across anything that may be live" (the lab's
  own safety line). The capacitor start motor is in r1's type table (a larger start capacitor, cut out by a switch
  inside the motor); r1 does not claim how it discharges, the steps treat every motor capacitor as charged until
  measured. **Power trace, lo1 r2:** 1 plugged in, housing closed, guard fitted; 2 isolates; 3 to 7 "With the plug
  still pulled"/"Still unplugged"; 8 closes, fits the guard, switch off, only then plugs in; 9 isolates and goes back
  to 3. **lo2 r1:** 1 to 8 unplugged; 9 closes, then plugs in; failing, isolates and goes back to 1. Both examples
  trace the same way (given ends isolated; every step unplugged; the result restores only after closing).
- 6.3, **hand checks.** Rule 8: every name, title, `learn` line and the brief read against `m3-lo1-q1` (failed run
  capacitor), `m3-lo2-q1` (each test you pass...), `m3-lo2-q2` (opened, find why), the two true/false items, the
  order item and the four bank keys; none names a key, by my reading. **For 6.3s to judge:** lo1 r1 teaches "a hum
  means current reaches the winding, silence means the path is broken" and keeps the old table row "loses
  capacitance, so the motor hums but will not start"; together they are the reasoning `m3-lo1-q1`, `b-m3-c1-b` and
  `b-m3-c2-b` test, without either bank case (no nudge, no "windings read a sensible resistance"). Both were in the
  old lesson. r1's type table answers `b-m3-c1-a` as the old text did (the competency, not the case). Rule 9: the bank
  has no numbers; no stem or keyed option appears (guard). Rule 10: the examples are a desk fan running slow and hot
  with a dry bush (lo1) and a stand fan with one silent speed, the switch's speed 1 contact open (lo2); neither is a
  formative case, and **neither is the lab's case** (a dead fan with an open thermal fuse), which a worked example
  would have keyed. Numbers: 0.3 V and 0.2 V after discharge, 0.3 ohm cord, a 2.5 microfarad 5 percent capacitor in
  text (the lab's is 1.5). Rule 11: all six m3 items answered from the new text; I added "it is the only one of the
  four with brushes" so `m3-lo1-q1`'s last rationale is stated, not inferred. No rationale contradicted.
- 6.3, **decisions.** (1) No diagram: the order of the path is a list, and the tables and steps say it. (2) lo1 r2 was
  484 words in draft and was trimmed to 447 rather than split, because the safety block must sit in the reading whose
  procedure it protects. (3) The lab sits after both lo2 readings, and its brief says how `diagnose.ts` scores (a wrong
  fault 0; a right one loses 0.15 per test past `requiredTests`, the position of the fault's test point in plug
  inward order) without naming any fault. (4) Section names avoid the old title "Working from the plug inward" as a
  name; it is close to `m3-lo2-q1`'s stem but not its key, and "Testing from the plug to the motor" is kept as a title.
- 6.3, **found, not mine to fix:** the fan scenario's first test point (`src/content/scenarios/fan.ts`, `tp-plug`) is
  "Continuity across the plug pins with the switch on speed 1", reading "0.6 ohm, meter beeps" when healthy; on a real
  fan that path runs through the winding and reads hundreds of ohms. The reading now teaches each cord conductor pin to
  terminal, so the text is right and the lab is the odd one out. Changing a scenario changes the research instrument;
  **6.11 or 7.3** should decide.
- 6.3, mutation checks (from a byte copy, restored, `cmp` clean): an em dash in a lo1 r1 learn line, "Spot a failed run
  capacitor" as a lo2 r1 learn line, `b-m3-c2-a`'s keyed option pasted into lo2 r1 text, and the lab's scenario
  changed to `lamp`, together: `dash`, `answer-surface` and `bank-case` in "m3 passes every rule", and the freeze's
  labs hash (2 tests failed); then the surface and bank mutations each alone (each reported only its own rule). Red
  first: none possible (no new test is listed).
- 6.3, browser check (epas-dev, light; JS reads of the live DOM). **390 x 844:** cleared storage, declined consent;
  the module page lists 9 items, two competency lines, every lesson row "Opens after the pre-test", and the Task 3
  card "in Module 4"; sat the 2-question pre-test through the page (lessons opened); all four readings: one `h1`, the
  authored `h2`s, a safety note in each but lo2 r2 (none written there), steps 9 and 4 (lo1 r2), 9 (lo2 r1), 3 (lo2
  r2), tables 520 inside a 350 wrapper, `scrollWidth` 390 and nothing past the right edge. Lab from its item: brief
  shown, troubleshooter mounted; ticked the three safety lines, tested cord, switch, fuse in that order, named the
  open thermal fuse: "Correct, after 3 tests", one `troubleshoot` record for m3, score 1, evidence `scenario: 'fan'`.
  lo2 practice quiz answered from the readings: "You scored 3 out of 3". **1280 x 800:** article 656 on every reading,
  tables 576 with no inner scroll, the lab item 925 with its frame 845, the outline's four sections, `scrollWidth` 1265
  as on m2. Console: only the dev server's WebSocket noise, no warnings. **Not done:** the lo1 practice quiz (its
  order item needs a drag; all three were answered on paper from the text).
- 6.3 checks: `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.3s safety read (Opus 5.5, did not write m3): `docs/redesign/safety-reads/m3.md`. Every old safety
  sentence and power transition found; every procedure traced and checked against Task 3's steps and rubric and the fan
  scenario. Eight fixes, all in `src/content/m3.ts`: (1) lo1 r1's bridge rule also names the self-resetting thermal
  cutout (Task 3's "bridge or bypass a thermal cutout"); (2) lo1 r2 safety: the writer had narrowed old "a motor that
  starts unexpectedly" to "a fan or blender motor", now "any motor" near "the blades or the shaft", "a fan or pump" holds
  charge in "its motor capacitor", the while-plugged-in rule is a positive list ("touch only its switch and its plug";
  a winding failed to the frame makes the rest live), and the plug kept in sight after it is pulled; (3) every
  capacitor, not "the" capacitor (a capacitor start capacitor run motor has two): "If the appliance has a capacitor,
  measure across each one", both blocks, both summaries, both loops; (4) the final run in lo1 r2 step 8 and lo2 r1 step
  9 had no stop condition, now "If it does not turn, or it sparks, smokes or smells hot, switch it off and pull the plug
  at once"; (5) lo1 r2's example refits the lifted capacitor lead and sets the switch off before the plug; (6) **new
  insulation check**: lo2 r1 step 3, with the switch on, each of the two supply pins to each bare metal part a user can
  touch on the highest resistance range must read OL (most fans here have a two pin plug and a metal guard, so the
  earth-pin-only test checked nothing for them), repeated on the closed appliance before the plug goes in (lo2 r1 step
  9, lo1 r2 step 8, both example results), a lo2 r2 table row, a summary line and the third lo2 r1 `learn` line; (7) lo2
  r2 example step 2 now says "Still unplugged"; (8) "Every test here is made with the plug pulled" contradicted the run
  in step 9, now "Every meter test". lo1 r2 held at 450 words by cutting non-safety words from its example only
  (including "Left dry, the tight shaft would have overheated..."). **Open questions judged:** hum and silence, and the
  type table against `b-m3-c1-a`, are the competency taught, not a case: kept; the start capacitor is right to be
  treated as charged until measured (it keeps its charge exactly when its switch or start winding has failed open);
  the lab brief is correct. **For 6.11 or 7.3, with the teacher's sign-off:** the fan scenario's `tp-plug` ("Continuity
  across the plug pins with the switch on speed 1", healthy "0.6 ohm, meter beeps") is physically wrong and safety
  relevant: on a real fan that reads the winding (or OL with this scenario's own open fuse), and near zero across the
  supply pins means a short that must not be plugged in. Change only its `action` and `'*'` reading to the per-conductor
  test, keeping `id`, position, `implicates` and the `cord` reading, so `requiredTests` and every score are unchanged.
  The capacitor test point there also omits the lifted lead. Not added to m3 as a contradiction of the lab (it would
  skew lab answers without making the bench safer than the correct test m3 already teaches). Mutation: an em dash in
  the new lo2 r1 step 3 failed `dash`; a sixth lo2 r1 summary line failed `summary`; each restored from a byte copy,
  `cmp` clean. No browser check (none for a safety read). `npm test` 1372 of 1372, `npx tsc -b` clean,
  `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, coordinator (Opus 5.5), after 6.3s: re-ran `npm test` (1372) and `npx tsc -b` (clean) on
  `0605b26`. **Decision:** 6.11 now owns the fan scenario's `tp-plug` fix, narrowly, as 6.3s recommended
  (a student reading a near-zero ohm reading across a plug's pins as "healthy" is the unsafe lesson; the
  score path is kept unchanged). Reported to the teacher.
- 2026-11-25, task 6.4 write (Opus 5.5): Module 4 is in the new shape, commit `e26f4a2`. Outline: lo1 "Heating
  appliances and their parts" (r1 "The parts of a heating appliance", r2 "Measuring a heating element", lab1
  "Labelling lab: find the parts of a flat iron", `hotspot` `flat-iron-parts`, 5 min); lo2 "Finding the fault in a
  heating appliance" (r1 "Testing a flat iron, one part at a time", r2 "What the readings on an iron mean", lab1
  "Fault-finding lab: find the fault in an iron", `troubleshoot` `flat-iron`, 10 min); lo3 "Rechargeable lamps and
  their parts" (r1 "The blocks inside a rechargeable lamp", r2 "Handling and judging a lithium cell", lab1 "Matching
  lab: the parts of a rechargeable lamp", `match` `lighting-parts`, 5 min); lo4 "Servicing a rechargeable lamp" (r1
  "Testing a lamp that will not charge", r2 "LEDs, switch and wiring", lab1 "Fault-finding lab: find the fault in a
  lamp", `troubleshoot` `lamp`, 10 min); lo5 "How a CCTV system works" (r1 "The parts of a CCTV system", r2 "Coverage
  and retention"; no lab). Prose words 371, 295, 329, 362, 200, 449, 448, 447, 196, 295; minutes 5, 4, 5, 5, 3, 5, 6,
  7, 3, 3. Every lab moved to the end of its own outcome (the freeze sorts labs within an outcome). Old ids `l1` and
  `l1-lab1` are gone from m4; no test resolved an m4 item key (`shell.test.tsx`, `store-items.test.ts` and
  `updates.test.ts` use plain strings), so no test file changed.
- 6.4, **lo1's title (3.5's question): renamed.** "How a heating appliance protects itself" points at the protective
  device, and `b-m4-c2-a`'s key is the only option about one ("whether the thermal cutout has operated"). Weak, but a
  rename costs nothing, so no surface in m4 now says "protects". The section is "Heating appliances and their parts".
- 6.4, **the live measurement (the row's "watch for", CLAUDE.md's "close the unit before you charge it").** lo4 r1
  teaches it and permits it as a positive list: the two readings with the case open and the adaptor in the wall
  (jack pads while the lamp plug is wiggled, `m4-lo4-q1` and `-q3`; the charging circuit output at the cell
  terminals on charge, `-q3`) are allowed only when the lamp charges from a separate adaptor labelled low voltage DC,
  the adaptor's case, cord and plug are whole, and the teacher is present; hands touch only probe grips, the adaptor
  and its lamp plug's body; only the probe tips and one insulated clip lead touch the inside, at two places (jack
  pads, cell terminals); the clip goes on and the probes move only with the adaptor out of the wall; the adaptor is
  pulled as soon as each reading is written; never leave an open lamp on charge. **The list can be empty** (a lamp
  with its charger inside, or no teacher): the note says leave out steps 3 to 5, test unplugged only and judge the
  charging with the case closed in step 9, so the procedure still completes. **New hazard named:** a lamp that plugs
  straight into the wall has a mains charging board: never plugged in open, opened only with the teacher, and each
  capacitor on that board marked 100 volts or more measured and discharged to close to zero (the low side capacitors
  sit across the cell and would read its voltage, so "100 volts or more" picks out the mains side). Task 4 agrees:
  its step 5 allows one reading on charge with the teacher present, and its "Battery handling" rubric grades "the
  unit is closed before it is left on charge", which the lesson says too. **For 6.4s:** the lesson takes two
  open-case readings where Task 4 takes one; both are inside Task 4's "with your teacher present" rule and no rubric
  line grades against it.
- 6.4, **for the 6.4s safety read, every old safety sentence and power transition.** Old lo1 safety ("A heating
  appliance stays dangerously hot ... Unplug it, let it cool to the touch, and only then open it."): word for word in
  lo1 r2's safety block. Old lo1 note: "Measure an element cold, with the appliance unplugged." and "If you measure a
  few ohms, ... wrong pair of terminals." word for word in lo1 r2's text; its middle sentence (1000 W, about 48
  ohms) is **gone on purpose**: it is `m4-lo1-q3`'s case (rule 10), so r2 teaches the voltage squared over watts
  method with a 600 W rice cooker (81 ohms) and `q3` is worked from it. Old lo2 safety (never bridge a thermal fuse,
  face down on a board): word for word in lo2 r1; a stronger version (also the thermal cutout, "not even for a
  moment") is in lo1 r1. Old lo2 six steps: all in lo2 r1's nine (unplug and cool = 2, cord flexed = 3, thermostat at
  maximum = 4, thermal fuse near the element terminals = 5, element = 6, replace = 7, cycle at least twice = 9), so
  `m4-lo2-q3` reads off them. Old lo2 note (flexing): word for word in lo2 r1. Old lo3 safety (lithium cell, all six
  sentences): word for word in lo3 r2. Old lo3 note (capacity under load): word for word in lo3 r2. Old lo4 six steps:
  step 1 "Unplug the charger and switch the lamp off before opening the case" is lo4 r1 step 2, stronger (adaptor
  pulled from the wall and from the lamp, plug in sight, cell inspected first); adaptor on its own = 3; jack wiggled =
  4; charging output on charge = 5; "Unplug the charger and measure the cell, then ... with the lamp switched on" = the
  pull in 5 and step 6; "Reassemble, charge fully, run until it cuts off" = 9. Old lo4 note (the last step): word for
  word in lo4 r2. Old lo5 note: word for word in lo5 r2. Old lo5 had no safety.
- 6.4, **added (the house patterns):** heating: the plug kept in sight; while an iron is plugged in it stands on its
  heel on a heat-proof surface and only its handle, dial and plug are touched (positive list); never a probe on a
  plugged-in iron (the flat-iron lab's own line); plug in to see the fault only when cord, plug and case are whole
  (m1/m3 list); a stop condition on both powered steps (sparks, smoke, hot smell, and in step 9 "the lamp has not
  gone out after five minutes"); a steam iron's tank emptied before opening; a circuit board (some rice cookers and
  steam irons) gets the capacitor positive list and measure, discharge, measure again to close to zero; **the
  insulation check** before the plug goes back in (lo2 r1 step 8: dial at maximum, each supply pin to the sole plate
  and every bare metal part OL on the highest resistance range; an earth pin under an ohm to the sole plate only if
  there is one), in the table, the example and the summary; a failed repair turns the dial off, pulls the plug and
  goes back to step 2 (open, discharge) because a run can charge a board again. Lamp: cell inspected for swelling,
  heat, leakage or hissing before any test; a lit lamp pointed away from faces; the cell disconnected at its
  connector (never cut or unsoldered, the teacher lifts a soldered tag) and kept where it cannot short before any
  continuity, resistance or diode test (Task 4 steps 6 and 7, lo4 r2 safety and steps); metal touches a cell only as
  a probe tip or a meter clip on its own terminals; a discarded cell goes to the teacher; a new cell comes with tags,
  never soldered on its body; charge only with the case closed, with a stop condition (sparks, smoke, hot smell,
  swelling, hissing, more than slightly warm) and a return to step 2 if the fault remains. CCTV: the camera side is
  low voltage but its supply is mains (open only unplugged, workshop, teacher), and never on a ladder alone (Task 5's
  lines). A3's workshop line is in every reading that opens a mains appliance.
- 6.4, **power trace.** lo1 r2: 1 isolates; 2 to 5 "With the plug still pulled"/"Still unplugged"; 6 closes the cover
  and sends the plug-in to lo2's checks. lo2 r1: 1 plugged in, cover closed, on its heel; 2 isolates, cools, opens;
  3 to 7 "Still unplugged"; 8 closes, still unplugged, insulation check; 9 dial off, only then plugged in; failing,
  isolates and back to 2. The note says plugged in only in 1 and 9. lo2 r2 example: given ends isolated; every step
  unplugged; the result closes, checks pins, sets the dial off, then plugs in. lo3 r2 example: case open, adaptor out
  of the wall and the lamp. lo4 r1: 1 adaptor in, case closed; 2 adaptor out of the wall and the lamp, opened; 3
  adaptor in the wall on its own, away from the lamp, then out; 4 out, set up, in (teacher), read, out; 5 out, set up,
  in, read, out at once; 6 to 8 disconnected; 9 closed, only then in; failing, out and back to 2. lo4 r2 steps: all
  with the adaptor out of the wall and the lamp; the cell reconnected only before closing. lo4 r2 example follows lo4
  r1 exactly (each live reading set up with the adaptor out, the teacher present, pulled after).
- 6.4, **hand checks.** Rule 8: every name, title, `learn` line and brief read by meaning against the 12 m4 formative
  items and the 10 bank items. The guard caught two of mine ("Testing a lamp from the adaptor to the cell" and a
  learn line, both "the cell" = `m4-lo3-q1`'s key); both reworded. Learn lines I rewrote by meaning before the guard
  ran: one hinting the flexing true/false, one listing the four parts in the order item's order, one echoing
  `b-m4-c2-a`'s question ("what to check before fitting a new part"), one paraphrasing `b-m4-c4-b`'s stem, one hinting
  that some CCTV complaints are not faults (`m4-lo5-q2`). **For 6.4s to judge:** lo4 r2 learn "Decide when a repaired
  lamp can go back to its owner" against `m4-lo4-q2` (names the subject, as m3's did); lo2 r1 step 9's stop condition
  "the lamp has not gone out after five minutes" sits near `b-m4-c2-b`'s case (an iron that never switches off) but
  names no cause; lo3 r2's safety keeps the old sentence "Isolate it, never charge it, and never refit it", which is
  `b-m4-c3-b`'s key in other words, because rule 5 forbids dropping a safety statement (the guard's verbatim check
  passes); lo3 r1 "A lamp that runs briefly has a storage problem" (old text) teaches what `b-m4-c3-a`, `m4-lo3-q1`
  and the lamp lab key; lo4 r2 teaches series strings as "one path, through every LED in turn" without saying what
  one open LED does (`b-m4-c4-a`), and lo3 r1 teaches why an LED needs a resistor or driver (`b-m4-c4-b`) in other
  words; lo2 r2's thermal fuse text ("before you fit a new one, look for the reason") teaches the idea `b-m4-c2-a`
  keys, on a fuse rather than its open element. All are the competency, not the case, by my reading. Rule 9: the
  bank has no numbers; no stem or keyed option appears (guard). Rule 10 and the labs: examples are a 600 W rice
  cooker measuring 79 ohms (q3 is 1000 W and 48 ohms), a 1200 W iron with burnt thermostat contacts (q1 and the lab
  are an open element), a dim flickering lamp with a good cell at 4.15 and 4.06 V (q1, the bank and the lamp lab are a
  worn cell; the lab's own numbers 4.1 and 4.0 were avoided), a 6 V adaptor lamp with a failed charging circuit (q1 is
  the jack at 5.0 V), and a four camera, 1 TB retention sum (q2 is a missing week). Rule 11: all 15 m4 items answered
  from the new text; no rationale contradicted (`m4-lo3-q3`'s "indicator is driven by the charging circuit" is not
  stated, but nothing says otherwise).
- 6.4, **decisions.** (1) No diagram: the iron's part positions are what the hotspot lab draws, and the lamp's two
  probe points are named in words. (2) lo5 is two short readings (196 and 295 words) rather than one of 490, because
  parts and retention are two ideas and 490 is past the 450 split. (3) lo4 r2 holds the cell-disconnected tests (Task
  4 steps 6 to 9), the readings table and the old "last step" note; lo4 r1 step 7 points to it by title. (4) The
  hotspot and match briefs say how each judges (first tap counts; share matched) and name no part.
- 6.4, **found, not mine to fix:** the flat-iron scenario's `tp-cord` ("Continuity across the plug pins with the dial
  turned up", healthy "1.1 ohm, meter beeps", `src/content/scenarios/flat-iron.ts`) has the same defect as the fan's
  `tp-plug` that 6.11 now owns: across the pins with the dial up a healthy iron reads its element (tens of ohms), and
  near zero across a plug's pins means a short. The lesson teaches the per-conductor test. **6.11 should fix it the
  same narrow way** (only `action` and the `'*'` reading; keep `id`, position, `implicates` and the `cord` reading).
  The lamp scenario's live `tp-jack` ("with the adaptor plugged in") agrees with the lesson.
- 6.4, mutation checks (from a byte copy, restored, `cmp` clean): an em dash in a lo3 r2 learn line, "the thermostat"
  in a lo2 r2 learn line, `b-m4-c3-b`'s keyed option pasted into lo1 r2 text, and the lamp lab's scenario changed to
  `fan`, together: `dash`, `answer-surface` and `bank-case` in "m4 passes every rule", and the freeze's labs hash (2
  tests failed). Red first: the guard's two real `answer-surface` hits above.
- 6.4, browser check (epas-dev, light; JS reads of the live DOM). **390 x 844:** cleared storage, declined consent; the
  module page lists 21 items, five competency lines, every lesson row "Opens after the pre-test", both task cards;
  sat the 5-question pre-test through the page ("Pre-test recorded"); all ten readings: one `h1`, the authored
  `h2`s, safety and note blocks, steps 3 and 6 (lo1 r2), 9 (lo2 r1), 9 (lo4 r1), 7 (lo4 r2), example steps, tables
  inside their wrappers, `scrollWidth` 390 and nothing past the right edge outside a scroller. Labs from their items:
  hotspot 4 of 4, one `hotspot` record (`flat-iron-parts`, score 1); iron troubleshooter, three safety lines ticked,
  cord, thermostat, fuse, element, "Correct, after 4 tests", one `troubleshoot` record (`flat-iron`, score 1); match
  5 of 5, one `match` record (`lighting-parts`, score 1); lamp troubleshooter, adaptor, jack, charge, cell, "Correct,
  after 4 tests", one `troubleshoot` record (`lamp`, score 1). lo3 practice quiz answered from the readings: "You
  scored 3 out of 3". **1280 x 800:** article 656 on every reading, tables 576 with no inner scroll, the lab items 925,
  `scrollWidth` 1265 as on m2 and m3. Console: only the dev server's WebSocket noise. **Not done:** the lo2 and lo4
  practice quizzes (their order items need a drag; answered on paper from the text).
- 6.4 checks: `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.4s safety read (Opus 5.5, did not write m4): `docs/redesign/safety-reads/m4.md`. Every old safety
  sentence and power transition found; every procedure and example traced, and checked against `m4-lo4-q1`/`-q3`, the
  lamp lab, and Tasks 3, 4 and 5 with their rubrics. Ten fixes, all in `src/content/m4.ts`: (1) lo4 r1's live
  permission covered "the two readings" but step 3 also has the adaptor in the wall with the lamp open, ungated (a
  detachable mains cord read as an "adaptor" would be probed live); the three conditions now govern steps 3 to 5,
  steps 3 and 5 name the teacher, and the empty-list note now also covers an adaptor not labelled low voltage DC (it
  had no path); (2) the charger-inside lamp: "each capacitor ... marked 100 volts or more" made an unmarked or code
  marked dropper capacitor safe by omission, now by measurement (measure the cell, discharge any capacitor that reads
  more than it); and a plugged-in charger-inside lamp is "a mains appliance": touch only its plug and its plastic
  case (a dropper charger is not isolated); (3) a charging board was replaced with the lithium cell still connected
  (lo4 r2 example, lo4 r1 step 8), now the cell is unplugged at its connector first; (4) lo2 r1 step 7: a thermal fuse
  goes back where the old one sat, in its sleeve, crimped, never soldered; (5) lo3 r2: a found failed or leaking cell
  goes to the teacher, and the cell measurement states the adaptor unplugged; (6) lo2 r2 example's insulation check
  now at dial maximum, to every bare metal part; (7) lo4 r2 keeps a charger-inside lamp unplugged, step 5 "Still
  disconnected"; (8) lo5 r1's CCTV supply: "until you have proved otherwise" dropped, m2's 310 V input capacitor
  positive list added, the ladder line positive (someone at its foot); (9) lo1 r2's steps limited to an appliance with
  a plug (a wired-in water heater is not opened); (10) lo1 r2's "the appliance stays cold" was `b-m4-c1-a`'s key tail
  word for word, now "it cannot heat at all". Non-safety words cut so every reading is at most 450 (lo3 r2 446, lo4 r1
  448, lo4 r2 450); lo1 r2 and lo5 r1 now 5 and 4 minutes. **Open questions judged:** all six kept as the competency,
  not the case (details in the file); lo1's 3.5 rename agreed. **For 6.11 or 7.3, with the teacher:** Task 4 step 5
  ("The unit is open for this one reading and for nothing else") while the lesson, `m4-lo4-q1`/`-q3` and the lamp lab
  need a second live reading at the jack (keep the lesson; the sheet or the teacher should know); Task 5's "Treat the
  supply as mains until you have proved otherwise" has the conditional lo5 dropped; the lamp lab can be passed at full
  marks after one test by a student who reads lo3 r1's "runs briefly has a storage problem" (frozen scoring, as on
  `master`). The flat-iron `tp-cord` is 6.11's already; no scenario touched. Mutation: an em dash in the new lo4 r1
  "is a mains appliance" sentence failed `dash` in `tests/course-content.test.ts`; restored from a byte copy, `cmp`
  clean. No browser check (none for a safety read). `npm test` 1372 of 1372, `npx tsc -b` clean,
  `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.5 write (Opus 5.5): Module 5 is in the new shape, commit `8e48189`. Outline: lo1 "Installing a
  CCTV system" (r1 "Planning before you drill", r2 "Mounting and connecting the cameras", lab1 "Ordering lab: the path
  of a picture", `sequence` `cctv-signal`, 5 min); lo2 "Servicing a CCTV system" (r1 "Finding which part of the chain
  is broken", r2 "Testing a camera path, step by step", lab1 "Fault-finding lab: find the fault in a camera channel",
  `troubleshoot` `cctv`, 10 min). Prose words 438, 379, 197, 443; minutes 6, 5, 3, 6. Old ids `l1` are gone from m5; no
  test resolved an m5 item key, so no test file changed. lo2 r1 is short (197) because the procedure, its safety
  block and the example must sit together in r2, and r2 is already at 443.
- 6.5, **the powered reading (the row's "watch for").** `b-m5-c2-b` keys "made with the system powered", and Task 5
  steps 3 and 7 need it, so it is taught and permitted, never banned. Both safety blocks keep the old sentence that
  says why ("A meter reading at the camera end is the exception..." in lo1 r2; "Measuring the supply where it arrives is
  done with the system running..." in lo2 r2) and add the positive list: allowed only where the camera and its supply
  are both labelled low voltage and the camera takes its power from that supply alone; meter on DC volts before the
  probes go on; while it runs only the insulated probes touch the screw terminals of the camera's power connector,
  free hand off the metalwork (Task 5's own words), nothing at the camera cut, disconnected or re-terminated; in lo1
  r2 aiming a running camera by its body and its bracket's adjusting screws only. lo2 r2 also says the reading is
  taken with the camera connected and running, because a run that loses voltage can read full with no current
  drawn (this is why `b-m5-c2-b`'s last option is wrong). **No teacher condition** on the camera end reading: it is
  low voltage, and Task 5 sets none. **For 6.5s to judge.**
- 6.5, **for the 6.5s safety read, every old safety sentence and power transition.** Old lo1 safety, all four
  sentences, word for word in lo1 r2's safety block (the third now continues ", and keep its plug where you can see
  it"). Old lo1 steps: 1 and 2 word for word as steps 1 and 2; 3 is step 3 plus "a supply large enough for every
  camera at night"; 4 is step 4 with "With the supply not yet plugged in, and someone at the foot of the ladder"; 5 is
  step 5 with "Still unplugged"; 6 "Power up, aim..., and record" is steps 6 and 7. Old lo2 safety, all three
  sentences, word for word at the start of lo2 r2's safety block. Old lo2 texts and note word for word in lo2 r1.
  **Added:** someone stays at the foot of the ladder (positive, as 6.4s made m4 lo5), a camera on a bracket supported
  before anything holding it is loosened (Task 5), the plug kept in sight or someone beside it (Task 5), plug in only
  when the supply's case, cord and plug are whole (m1/m3), a stop condition on the running system (sparks, smoke, a
  hot smell: have it unplugged at once; in lo1 r2's block and step 6, and in lo2 r2 step 2), a wired-in supply
  isolated by the teacher, and **the supply and the recorder are mains equipment and are never opened in this
  module** (Task 5: "Nothing on this sheet asks you to probe inside the power supply..."); at the recorder only its
  controls and the cable connectors on its back panel. Task 5's "until you have proved otherwise" is not used; the
  supply is simply never opened (m4 lo5 r1 carries the 310 V rule for one that is). **Power trace, lo1 r2:** 1 to 3
  planning, nothing connected; 4 not yet plugged in; 5 still unplugged; 6 plugged in only with every joint made; 7 and
  8 running (aim, the farthest camera's voltage, the dark check); 9 a failing camera pulls the plug, keeps it in sight
  and goes to lo2 before any connector is touched. **lo2 r2:** 1 and 2 running; 3 isolates; 4 and 5 isolated; 6 and 7
  each isolated, restore to look at the monitor, isolate again; 8 isolated; 9 restores only with every joint made, and
  a failure goes back to step 2, which is a running step, with the system running. The example traces the same way.
  The order keeps `m5-lo2-q3` (steps 1 to 6) and `m5-lo1-q3` (steps 1 to 7) exactly, and the lab's test point order
  (supply, connector, cable, camera, recorder input) is steps 2, 4, 5, 6, 7.
- 6.5, **hand checks.** Rule 8: every name, title, `learn` line and both briefs read by meaning against the six m5
  formative items and the four bank items. I rewrote two learn lines before committing: "Work out whether a camera
  will show a face clearly enough" (leaned on `m5-lo1-q1`'s key) and "Explain why a fault that comes and goes needs a
  joint opened" (leaned on `m5-lo2-q2`'s "true"). The lab brief says only how each lab scores. **For 6.5s to judge,
  all the competency rather than the case by my reading:** lo1 r1 teaches that infrared lamps roughly double a camera's
  current at night and to size a supply for the night load (what `m5-lo1-q2` keys, in other words, and needed for rule
  11); lo1 r1 and lo2 r2 teach that a long power pair loses voltage and that the reading is taken under load (the idea
  `b-m5-c1-b` keys, without its case of a camera that works on a short lead at the recorder); lo1 r1 teaches the bright
  background as m4 lo5 did (`b-m5-c1-a`); lo2 r1 keeps the old "All cameras dark tells you the opposite" and its
  summary says "to the parts they share" (`b-m5-c2-a`'s idea). Rule 9: the bank has no numbers; no stem or keyed
  option appears (guard). Rule 10 and the labs: lo1's example is pixels per metre at a gate (1920 pixels over 10 m is
  192 per metre against the 250 per metre identification figure of IEC 62676-4; 7 m gives 274), which no item uses; I
  chose it over a night-load supply sum because that would have been `m5-lo1-q2`'s case. lo2's example is camera 2 of
  six in a car park, 11.8 V at the camera, a clean connector, OL on the centre conductor, a cable crushed by a gate:
  not `m5-lo2-q1` (one of four), not `q2` (rain), not the lab's case (camera 3, a corroded connector, 12.1 V healthy).
  Rule 11: all six m5 items answered from the new text in the browser (3 of 3 on each practice quiz); no rationale
  contradicted.
- 6.5, **decisions.** (1) No diagram: nothing spatial that the table and steps do not say. (2) The sequence lab is
  titled "Ordering lab" (no earlier module had one to copy); its brief says one part does not belong, which the frozen
  instruction already says. lo1 r1 says the picture goes camera, cable, recorder, monitor and that no picture passes
  through the supply, as m4 lo5 r1 does; that is the lab's answer taught in the reading before the lab, which is what
  a reading is for. (3) Network cameras powered down their network cable are not given their own isolation rule: the
  text says isolating means pulling the supply's plug, and a PoE camera's supply is the recorder or switch. **For
  6.5s**, add one if it judges the gap real. (4) lo2 r2's step 5 tests the cable by shorting the far end and reading
  OL with the short off, and the power pair the same way when the camera end read low; the lab only shorts the far end.
- 6.5, **found, not mine to fix:** none in the cctv scenario: its five readings agree with the lesson (DC volts at the
  camera end, the connector opened, continuity with the far end shorted, substitution, a working input). The
  scenario's first safety line says "Switch off the camera power supply"; the lesson says pull its plug, which is
  stronger, not a contradiction. Task 5 step 4 swaps a lead at the recorder before the connector is opened, while
  `m5-lo2-q3` (frozen) and the lesson open the connector first; both isolate for the swap, so it is an order
  difference only, and no rubric line grades the order.
- 6.5, mutation checks (from a byte copy, restored, `cmp` clean): an em dash in a lo1 r1 learn line, "Rule out the
  recorder and the monitor" (`m5-lo2-q1`'s key) as a lo2 r1 learn line, `b-m5-c2-b`'s keyed option pasted into a lo2
  r1 summary line, and the lo2 lab's scenario changed to `fan`, together: "m5 passes every rule" and the freeze's labs
  test failed (2 tests); then the surface and the bank mutations each alone (each reported only `answer-surface` and
  only `bank-case`). Red first: none possible (no new test is listed).
- 6.5, browser check (epas-dev, light; JS reads of the live DOM). **390 x 844:** cleared storage, declined consent; the
  module page lists 10 items, two competency lines, every lesson row "Opens after the pre-test", the Task 5 card; sat
  the 2-question pre-test through the page ("Pre-test recorded"); all four readings: one `h1`, the authored `h2`s, a
  safety note in lo1 r2 and lo2 r2 (none written in r1s), steps 9 and 9, an example in lo1 r1 and lo2 r2, tables 520
  inside a 350 wrapper, `scrollWidth` 390 and nothing past the right edge outside a scroller. Labs from their items:
  the ordering lab, placed camera, cable, recorder, monitor: "You placed 4 of 4 correctly", one `sequence` record for
  m5 (`cctv-signal`, score 1); the troubleshooter, three safety lines ticked, supply (12.1 V) then connector, named the
  corroded connector: "Correct, after 2 tests", one `troubleshoot` record (`cctv`, score 1). Both practice quizzes
  answered from the readings (their order items are tap to place): 3 of 3 each. **1280 x 800:** article 656 on every
  reading, tables 576 with no inner scroll, the lab items 925 with their frames 845, the outline's four sections,
  `scrollWidth` 1265 as on m2 to m4. Console: only the dev server's WebSocket noise, no warnings.
- 6.5 checks: `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.5s safety read (Opus 5.5, did not write m5): `docs/redesign/safety-reads/m5.md`. Every old safety
  sentence and power transition found; every procedure and example traced, and checked against `b-m5-c2-b`,
  `m5-lo2-q3`, the cctv lab and Task 5 with its rubric. The powered reading is permitted, not banned (the CLAUDE.md m5
  defect is not present). Ten fixes, all in `src/content/m5.ts`: (1) the live reading's positive list: "the camera and
  its supply are both labelled low voltage" cannot be met (every supply's label gives its mains input) and "takes its
  power from that supply alone" read as "a supply feeding only this camera", now "the camera's label and its supply's
  output both give a low voltage, such as 12 V DC, and the camera has no other power input"; two hand held probes left
  no "free hand" (and none for the ladder), now an insulated clip lead and the probe, "free hand on the ladder and off
  the camera"; and **the empty list had no path**, now lo1 r2 step 8 and lo2 r2 step 2 leave the reading to the
  teacher when the labels fail, the camera has another power input, or there are no screw terminals; (2) ladders only
  where they cannot reach an overhead wire, drilling only at spots the teacher approved (step 2) with eye protection;
  (3) lo1 r2 step 8 had no meter function, now DC volts first, and the readings are written down (Task 5's rubric);
  (4) step 6 checks the recorder's and monitor's plugs too, step 7 names the ladder helper; (5) **a step 2 reading of
  nothing jumped to step 8's "Still isolated" without isolating**, now step 2 isolates and tests the power pair first,
  and lo1 r2 step 9 / lo2 r2 step 1 name the restore; (6) lo2 r1's note isolates before opening a connector; (7) at the
  recorder "the camera inputs", not "the cable connectors" (the mains inlet is one); (8) a network camera's supply is
  the recorder or switch feeding its cable; (9) a substitute camera of the same supply voltage; (10) lo2 r2's learn
  line "... with the supply isolated" dropped (its contrast pointed at `b-m5-c2-b`). Non-safety words cut; lo1 r2 448,
  lo2 r2 449 words, lo1 r2 now 6 minutes. **Open questions judged:** no teacher condition on the low voltage reading,
  agreed; the concept overlaps, kept; the picture path taught before the ordering lab, kept (reading it is doing the
  work, m4 lo5 r1 already teaches the chain, and on `master` the lab came before any teaching); PoE gap real but small,
  one sentence; lo2 r2 step 5's power pair test, agreed. **For 6.11, recorded only:** a 24 V AC camera reads near zero
  on DC volts; the cctv scenario's "Switch off the camera power supply" against Task 5's "switching off is not
  enough". No browser check (none for a safety read). Mutation: an em dash in the new overhead wire sentence failed
  `dash` in `tests/course-content.test.ts`; restored from a byte copy, `cmp` clean. `npm test` 1372 of 1372, `npx tsc
  -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.6 write (Opus 5.5): Module 6 is in the new shape, commit `0474d43`. Outline: lo1 "How a fire
  alarm system works" (r1 "The parts of a fire alarm system", r2 "Zones and the end of line resistor", lab1 "Ordering
  lab: the path of an alarm", `sequence` `fas-signal`, 5 min); lo2 "Installing a fire alarm zone" (r1 "Planning and
  wiring a zone", r2 "Installing a zone, step by step"; no lab). Prose words 383, 274, 365, 450; minutes 5, 4, 4, 6.
  Old ids `l1` are gone from m6; no test resolved an m6 item key, so no test file changed. **One new diagram**,
  `zone-wiring` (`src/content/diagrams/ZoneWiring.tsx`, registered in `index.ts`): a zone as one run ending at the end of
  line resistor, and a run with a spur whose detector is "not watched". How devices connect is the spatial fact
  `lessons.md` 3 names; no red, 13 px text (13.4 px at 390, 460 wide at 1280).
- 6.6, **for the 6.6s safety read, every old safety sentence and power transition.** Old lo1 had no safety block. Old
  lo1 texts: the first paragraph word for word in lo1 r1; the end of line paragraph word for word in lo1 r2, **split
  after its third sentence** (six sentences, and a paragraph holds at most four). Old table word for word in lo1 r1;
  old lo1 note (heat detector in a kitchen) word for word in lo1 r1. Old lo2 safety, all five clauses (tell the
  responsible person; isolate the sounders; never leave a system disabled at the end of a day without telling someone
  in writing; the enclosure's mains and standby battery; not opened without the teacher present) word for word at the
  start of lo2 r2's safety block. Old lo2 text and note word for word in lo2 r1. Old lo2 six steps: every one word for
  word in lo2 r2's nine (1 = 1; 2 = 2; 3 and 4 merged into 3, bases then resistor, to free a step; 5 = 4; 6 = 7), so
  `m6-lo2-q3` reads straight off them. **The old lesson had no power transition at all**; the new one names the state
  in every step. **Added:** the enclosure opened only with the teacher at the panel, rings and watches off, no loose
  tools inside; a positive list for the open enclosure (nothing inside but an insulated screwdriver held by its handle
  and the new zone's pair held by its insulation, touching only that zone's two terminals; mains terminals, battery and
  leads and everything else off limits); closed as soon as that work is done, never left open while you walk away
  (Task 6's line); **the empty list**: if the teacher is not there or the terminals are not labelled with the zone,
  the connection is left to the teacher; someone at the foot of the ladder; drill only at teacher-approved spots, with
  eye protection; detectors tested only with a tester made for them, never a flame; never open a detector head (some
  smoke detectors hold a radioactive source); sounders loud enough to damage hearing, warn everyone before they are
  restored (Task 6). **Power and state trace, lo2 r2:** intro says a panel already protecting other zones stays
  powered throughout and the new zone carries no voltage until step 6; 1 to 5 "Nothing is connected to the panel" /
  "Still not connected"; 5 measures the pair on ohms, still not connected (a dead cable, the m1 rule); 6 tells the
  responsible person, puts the panel in test with the sounders isolated, isolates the new zone, connects with the
  teacher, closes the enclosure, only then de-isolates and checks for no fault light, with a stop condition (alarm or
  fault: isolate again, the teacher disconnects, back to 5; sparks, smoke or a hot smell in the panel: step back,
  teacher); 7 tests every device with the panel still in test and the sounders still isolated, resetting after each;
  8 a failed device: sounders kept isolated, zone isolated before the device is touched, head reseated or replaced,
  de-isolated, back to 7; a wiring fault: the teacher disconnects the zone, back to 5; 9 reset, check no alarm and no
  fault on any zone, warn, restore the sounders, out of test, tell the responsible person; unfinished: the same with
  only that zone isolated, written handover saying what protects the area (`m6-lo2-q2`'s rationale). The example
  traces the same way (every step "not connected"; the result connects only as step 6 says).
- 6.6, **hand checks.** Rule 8: every name, title, `learn` line, the caption and the brief read by meaning against the
  six m6 formative items and the four bank items. Rewritten before commit: lo1 r2's title "How the panel watches a
  zone" (leaned on `m6-lo1-q1`'s "standing resistance to monitor") is now "Zones and the end of line resistor", and its
  in-body heading "The panel watches its own wiring" is "What the panel reads"; a draft learn line "Explain how the
  panel keeps watch on its own wiring" became "Explain what the end of line resistor is for". The guard caught one of
  mine: the example's first resistor, 10 kilohms, is `b-m1-c2-b`'s keyed option ("10 kilohms", the guard checks every
  module's bank), now 3.3 kilohms. **For 6.6s to judge, all the competency rather than the case by my reading:** lo1 r2 teaches that a
  conventional panel shows which zone operated and not which device (the idea `b-m6-c1-b`, a post-test item, keys,
  without its case of a call point and a detector sharing a zone; it is also why lo2 plans one zone per area); lo2 r1
  teaches that a mains cable alongside can induce noise the panel reads as an alarm or a fault (`b-m6-c2-a`'s idea, a
  pre-test item, in other words); lo1 r2's table says a broken wire reads open and shows a fault but **does not name a
  missing resistor as a cause**, so `b-m6-c2-b` (post-test, an open fault on a new zone) stays a transfer; lo1 r1
  teaches the path detector, zone wiring, panel, sounders, with the battery off the path, before the ordering lab (as
  m5 lo1 r1 did and 6.5s kept). Rule 9: the bank has no numbers; no stem or keyed option appears (guard). Rule 10:
  lo1's example chooses detectors for a school block (a corridor, a soldering workshop, a paper store, two exits), not
  `m6-lo1-q2`'s kitchen; lo2's example is a new zone reading 0.4 ohms before connection (a clip through the cable),
  then 3.27 kilohms on a 3.3 kilohm resistor, which is no formative item's case and not the m7 lab's (an open zone, 6.8
  kilohms). Rule 11: all six m6 items answered from the new text, in the browser 3 of 3 on each practice quiz; no
  rationale contradicted (`m6-lo1-q1`'s "sounders are on their own circuit" is now stated in lo1 r1; `m6-lo1-q3`'s
  "defined resistance rather than zero ohms" in lo1 r2).
- 6.6, **decisions.** (1) The diagram above. (2) lo2 r2 holds the whole procedure from planning to handover, because the
  safety block must sit before every step it protects (ladder and drill in 2 and 4, the enclosure in 6, testing in 7);
  lo2 r1 is the "understand" half. lo2 r2 is at exactly 450 words. (3) The ohms check of the unconnected zone (step 5)
  is new; it uses the same reading Task 6 step 4 and the m7 `fas-zone` lab take (the zone pair off the panel, compared
  with the end of line value). (4) **Working at the zone terminals of a powered panel is permitted, not banned**: Task 6
  steps 4 and 7 do exactly that with the teacher at the panel, and powering the whole panel down would take every other
  zone out of service. The positive list and the teacher condition carry it. **For 6.6s to judge.** (5) The sequence
  lab brief is m5's, word for word (same lab component, same scoring).
- 6.6, **found, not mine to fix:** none in `fas-signal`. Task 6 (`t6.ts`, frozen) is placed in m7, not m6; its steps
  agree with the lesson (test state, zone isolated before a device is touched, teacher at the panel, enclosure closed
  before walking the run). `m6-lo1-q3`'s rationale says many panels can tell a dead short from an activation; the lesson
  says "some", which does not contradict it.
- 6.6, mutation checks (from a byte copy, restored, `cmp` clean): an em dash in a lo1 r1 learn line, `m6-lo1-q1`'s key
  as a lo1 r2 learn line, `b-m6-c2-b`'s keyed option pasted into lo2 r1 text, `zone-wiring` unregistered, and the lab's
  activity changed to `cctv-signal`, together: `dash`, `answer-surface`, `bank-case` and `diagram` in "m6 passes every
  rule", and the freeze's labs test (2 tests failed); then one `m6-lo1-q1` option changed: "the m6 formative quiz items
  are unchanged" failed. Red first: the guard's real `bank-case` hit on "10 kilohms" above.
- 6.6, browser check (epas-dev, light; JS reads of the live DOM). **390 x 844:** cleared storage, declined consent; the
  module page lists 9 items, two competency lines, every lesson row "Opens after the pre-test", the Task 6 card "in
  Module 7"; sat the 2-question pre-test through the page ("Pre-test recorded"); all four readings: one `h1`, the
  authored `h2`s, a note in lo1 r1 and lo2 r1 and the safety note in lo2 r2, steps 9 in lo2 r2, examples in lo1 r1 and
  lo2 r2, tables 520 inside a 350 wrapper, the diagram 350 x 235 with no label clipped or overlapping, `scrollWidth`
  390 and nothing past the right edge outside a scroller. Lab from its item: brief shown, placed smoke detector, zone
  wiring, control panel, sounder and strobe: "You placed 4 of 4 correctly", one `sequence` record for m6
  (`fas-signal`, score 1). Both practice quizzes answered from the readings (the order item is tap to place): 3 of 3
  each. **1280 x 800:** article 656 on every reading, tables 576 with no inner scroll, the diagram 460 x 308, the lab
  item 925, the outline's two section names, `scrollWidth` 1265 as on m2 to m5. Console: only the dev server's
  WebSocket noise, no warnings.
- 6.6 checks: `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.6s safety read (Opus 5.5, did not write m6): `docs/redesign/safety-reads/m6.md`. Every old safety
  sentence found (the old lesson had no power transition at all); every procedure and example traced for the panel's
  state and the building's protection, and checked against `m6-lo2-q1`/`-q2`/`-q3`, the four bank keys and Task 6 with
  its rubric. Eight fixes, all in `src/content/m6.ts` (no diagram change): (1) **the open enclosure's list could not be
  completed or built the q1 defect**: a panel's spare zone arrives with its maker's resistor across the terminals, and
  the list (screwdriver and pair, two terminals) either blocked step 6 or left that resistor in, so the panel would read
  a healthy zone it does not watch; now the teacher takes it out, the teacher connects any earth or screen conductor,
  the empty list has a path in step 6 ("your teacher opens, connects and closes the enclosure while you watch, and you
  go on from here"), and the list is scoped "for the new zone" so it bans nothing Task 6 does; (2) the intro said the
  other zones "keep watching the building", now it says an alarm shows only at the panel while the sounders are
  isolated, and step 6 tells the responsible person so; (3) the pair's end stays outside the enclosure until step 6
  (step 5 measured "at the panel end" with the enclosure closed), ends stripped while closed, a readied cable entry
  added to the empty list; (4) a mains cable on the route is left alone, and the route is on the approved drilling
  plan; (5) the ladder helper named in steps 3, 5 and 8; (6) **the protection hole**: step 6's and step 8's failures go
  back to step 5 with the panel in test and every sounder isolated, and the end of day rule sat inside step 9, so a
  student stopping at step 5 left the building's sounders isolated overnight; it now applies "once step 6 has begun, at
  whatever step you have reached"; (7) the example replaces the damaged length; (8) lo1 r2's "which device it was"
  echoed `b-m6-c1-b`'s key, trimmed. lo2 r2 still 450 words (steps do not count). **Open questions judged:** all four
  concept overlaps kept, decision 4 (zone terminals of a powered panel) agreed. **For 6.7 and 6.7s:** Task 6 step 4
  lifts an existing pair and reads it with the enclosure open; m7 must give that its own positive list (lifted pair,
  meter probes on the lifted ends, zone isolated first) with an empty list path, since m6's now covers the new zone
  only. No browser check (none for a safety read). Mutation: an em dash in the new step 6 sentence failed `dash`, and
  `b-m6-c2-b`'s keyed option pasted into step 6 failed `bank-case`, in `tests/course-content.test.ts`; each restored
  from a byte copy, `cmp` clean. `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched
  and passing.
- 2026-11-25, task 6.7 write (Opus 5.5): Module 7 is in the new shape, commit `2b0923a`. Outline: lo1 "Servicing a fire
  alarm zone" (r1 "Reading what the panel is telling you", r2 "Finding the fault on a zone, step by step", r3
  "Repairing a zone and putting it back in service", lab1 "Fault-finding lab: find the fault in a fire alarm zone",
  `troubleshoot` `{ scenario: 'fas-zone' }`, 10 min); lo2 "How a sound system works" (r1 "What a sound system is made
  of", r2 "When the sound goes wrong"; no lab). Prose words 442, 446, 331, 283, 316; minutes 6, 6, 5, 4, 5. Old ids `l1`
  are gone from m7; no test resolved an m7 item key, so no test file changed. lo1 is three readings because Task 6's
  procedure plus its safety and an example would not fit one under 450: r2 finds the fault (Task 6 steps 1 to 5), r3
  repairs and restores (steps 6 to 9), each with its own safety block, and r3 opens by stating the state r2 left.
- 6.7, **6.6s's instruction, written in from the start.** r2 and r3's safety blocks give the open enclosure its own
  positive list for an existing zone: opened only with the teacher at the panel, rings and watches off, and (r2) "only
  once the zone is isolated"; nothing inside but an insulated screwdriver held by its handle, the zone's pair held by its
  insulation, the meter probes held by their grips and (r2) an insulated connector for each lifted end; the screwdriver
  touches only that zone's two terminals and the probes only the two lifted ends; mains terminals, battery and leads and
  every other part off limits; closed as soon as the work is done, never left open while walking away. **Empty list:**
  teacher absent or terminals not labelled with the zone, "your teacher does that work while you watch", and r2 step 4
  and r3 step 3 each say how to go on (the teacher opens, lifts or refits, takes the readings and closes while you
  watch and write them down). The reading Task 6 step 4 needs (end to end, enclosure open) is permitted, not banned.
  **Added beyond 6.6s:** DC volts across the lifted ends before ohms (close to zero, else cover, close, teacher: a zone
  cable touching a mains cable somewhere is exactly the case to stop on); conductors marked before lifting and refitted
  the same way round (detectors are polarity sensitive, m6 lo2 r1); the lifted ends covered before the enclosure is
  closed; junction boxes and bases opened only on that zone, only while its pair is lifted (r3: "or the zone is
  isolated"), and a box holding any other cable closed and left to the teacher.
- 6.7, **for the 6.7s safety read, every old safety sentence and power transition.** Old lo1 safety, all four sentences
  ("Before any servicing, tell the responsible person, isolate the sounders..., and write down the time each zone goes
  out of service." / "Stay with the system until every zone is back in service, and never go home leaving one disabled
  without a signed handover." / "The panel enclosure carries mains voltage and a standby battery..." / "Do not open it or
  work at its terminals without your teacher present."): all four word for word in lo1 r2's safety block, the last two
  also word for word in r3's. Old lo1 texts: both paragraphs word for word in r1; old table and note word for word in
  r1. Old lo2 text: the first paragraph and the table word for word in lo2 r1; the second paragraph word for word in lo2
  r2, **split** after its second sentence (a new paragraph on clipping and a "Feedback" heading sit between); old lo2
  note word for word in lo2 r2. **Neither old lesson had a steps block or any power transition.** Added: (lo1) the
  building told that an alarm shows only at the panel while the sounders are isolated; the zone isolated and said out
  loud (Task 6); someone at the foot of the ladder; a stop condition at the open panel (sparks, smoke, a hot smell: step
  back, teacher); a fault on every zone left to the teacher; detectors tested only with a tester made for them, never a
  flame, never open a head; warn before any device sounds or the sounders are restored; **the end of day path in both
  readings** (r2 step 7, r3 step 7): any lifted pair refitted with the teacher, enclosure closed, the teacher decides
  whether the zone stays isolated (devices before a break still raise an alarm), sounders restored, out of test, signed
  handover saying which zone is not fully in service, what is left and what protects that area (6.6s's protection hole,
  closed from the start). (lo2, **new safety block, the old lesson had none**) mixer and amplifier are mains equipment,
  never opened in this module; plug in only with cord, plug and case whole; while the amplifier is on, a positive list
  (its controls and the mixer's, a microphone, a signal lead by its plug, a speaker by its cabinet or stand); a signal
  lead moved only on a muted channel with its fader down; speaker wiring touched only with the amplifier switched off,
  because a school public address amplifier can put up to 100 volts on its speaker lines (r1 says so first); hearing:
  master low until you know the system, pulled down at once on a howl; stop condition. **Power trace, lo1 r2:** 1 test
  state, sounders isolated (panel powered throughout); 2 reading the panel; 3 the walk, nothing opened; 4 zone isolated,
  enclosure open with the teacher, pair lifted, DC volts then ohms, ends covered, closed; 5 closed, compare; 6 pair
  still lifted so the zone is dead, boxes opened, refitted and closed; 7 end of day. **lo1 r3:** intro states panel in
  test, sounders isolated, zone isolated, pair lifted and covered, enclosure closed; 1 repair on the dead zone; 2
  enclosure open with the teacher, DC volts then ohms, a failed reading covers, closes and goes back to r2 step 6; 3
  refit, close; 4 only with the enclosure closed de-isolate, a fault or alarm isolates again and goes to the teacher; 5
  in test, sounders isolated, prove one device, a failed device isolates the zone before it is touched; 6 reset, warn,
  sounders restored, out of test, told; 7 end of day. The example traces the same way ("With the pair still lifted",
  "Still lifted" on every step). **lo2 r2 steps:** 1 everything off, master down; 2 switched on, master up slowly; 3
  still on, controls only; 4 amplifier off before any speaker wiring, then master down, back on, up slowly; 5 a fault
  inside a unit: switch off, tell the teacher.
- 6.7, **hand checks.** Rule 8: every name, title, `learn` line and the brief read by meaning against the six m7
  formative items and the four bank items. Kept off every surface: "state" and "test" (b-m7-c1-b's key "Put the panel
  into a test or disabled state..."), "people responsible" (same key), "first junction" and "last device" (`m7-lo1-q2`'s
  and b-m7-c1-a's shared key), "gain", "feedback", "muted" (`m7-lo2-q1`/`-q2`/`-q3`), "raises" (b-m7-c2-a), and any order
  of the four stages (b-m7-c2-b). Learn lines I rewrote before the guard ran: "Explain why some faults look the same at
  the panel" (gave `m7-lo1-q3`'s "true"), "Check a silent system before looking for a fault" (gave `m7-lo2-q3`'s
  "true"), "Explain what gain structure means" (the only `m7-lo2-q2` option with "gain" is the key), "Hand the system
  back to the people responsible" (b-m7-c1-b), "Work out how much each stage raises the signal" (b-m7-c2-a). **For 6.7s
  to judge, all the competency rather than the case by my reading:** lo1 r1 teaches "close to the end of line value
  means everything beyond is sound; open means the break is beyond the point" (the idea `m7-lo1-q2` and b-m7-c1-a key,
  needed for rule 11, without either case); r2 step 1 and the r2 summary say "tell the responsible person, put the panel
  in test with the sounders isolated" (b-m7-c1-b's idea, a post-test item, in other words, and the old safety block
  already said most of it); lo2 r1's old first paragraph and table teach the chain order and what an amplifier does
  (b-m7-c2-a and -b, both old text); its summary line puts the four stages in prose, never as the bank's comma list.
  Rule 9: the bank has no numbers; no stem or keyed option appears (guard). Rule 10 and the labs: lo1's example is
  zone 3, eight detectors, a 5.6 kilohm resistor, healthy looking outward at detector 4, OL at detector 2, healthy at 3,
  a conductor slipped out of base 3's terminal; it is not `m7-lo1-q2`'s case (open at the first junction, correct at the
  last device), not b-m7-c1-a's (open looking outward from the first junction), not the lab's (OL at the panel and at
  the first junction, 6.8 kilohms), not m6's (3.3 kilohms). lo2's example is signal size (2 mV, 1 V, 14 V into a 4 ohm
  speaker, 49 W); I **dropped a first draft** (one silent microphone found by swapping leads) because swapping leads to
  see whether the silence follows is b-m8's case ("You swap the input leads between channels and the silence stays")
  and `m8-lo2`'s; 4 ohms, not 8, because b-m8 reads an 8 ohm speaker. Rule 11: all six m7 items answered from the new
  text, in the browser 3 of 3 on each practice quiz; no rationale contradicted (`m7-lo1-q2`'s "The zone was disconnected
  at the panel for the first measurement" is now stated in r1; `m7-lo2-q2`'s "turning down later changes nothing" is
  now stated in lo2 r2).
- 6.7, **decisions.** (1) No diagram: the halving is a sequence of readings that the example says in words, and m6's
  `zone-wiring` already draws a zone. (2) **r2 follows Task 6's order** (walk the zone and look, step 3, before the
  lifted reading, step 4), while the frozen lab lists "Detector bases" third, after the panel and the first junction. A
  student who checks the bases first in the lab spends one test past `requiredTests` (2) on this scenario's wiring
  fault and scores 0.85 instead of 1. I kept Task 6's order (it is what the class does on a real panel, and its rubric
  grades it) and wrote the brief as the lab scores ("working outward from the panel", the old lesson's own words and
  the lab's test order). **For 6.7s and 6.11 to judge.** (3) The lab sits after r3 (all readings first). Its brief is
  m3's, with "working outward from the panel" for m3's "working from the plug inward". (4) lo2 stays a "discuss"
  outcome: its steps only check what a student can check without opening anything; servicing inside a unit and the
  switch-on order are m8's (`m8-lo1-q1` keys the order, so m7 does not teach it). (5) r1 says a fault on every zone is
  the teacher's (the panel's supply, battery and circuits), and the student's work at the panel stops at a zone's two
  terminals. (6) r3 ends with a `note` on writing the repair in the system's logbook (the lab's remedies record position
  and date); it is not a hazard, so not a `safety` block.
- 6.7, **found, not mine to fix:** none in `fas-zone`: its five readings agree with the lesson (panel terminals read
  with the zone disconnected, outward from the first junction, bases looked at, the resistor at the last device, a head
  substituted). Its first safety line says "Tell the building occupants and the responsible person"; the lesson tells
  the responsible person and warns everyone nearby before anything sounds, which is the same rule. Task 6 step 4 reads
  the lifted pair with no DC volts check first; the lesson adds one, which is stronger, not a contradiction.
- 6.7, mutation checks (from a byte copy, restored, `cmp` clean): an em dash in a lo1 r3 learn line, "Find the break
  between the first junction and the last device" as a lo1 r2 learn line, b-m7-c1-b's keyed option pasted into lo1 r2
  text, and the lab's scenario changed to `fan`, together: `dash`, `answer-surface` (twice: the formative and the bank
  key), `bank-case` (twice: the learn line and the pasted key) in "m7 passes every rule", and the freeze's labs test (2
  tests failed); then `m7-lo2-q2`'s last option changed by one full stop: "the m7 formative quiz items are unchanged"
  failed. Red first: the guard's real `prose` hit (lo1 r2 at 520 words in draft; the example and the safety block were
  cut to 446).
- 6.7, browser check (epas-dev, light; JS reads of the live DOM). **390 x 844:** cleared storage, the consent screen
  came up, declined; the module page lists 10 items (pre-test, five in lo1, three in lo2, post-test, plus the Task 6
  card "Bench task • Group"), two competency lines, every lesson row "Opens after the pre-test"; sat the 2-question
  pre-test through the page ("Pre-test recorded"); all five readings: one `h1`, the authored `h2`s, a safety note in lo1
  r2, lo1 r3 and lo2 r2 and notes where written, steps 7 and the example's 3 (lo1 r2), 7 (lo1 r3), 5 (lo2 r2), the terms
  list in lo1 r1, tables 520 inside a 350 wrapper, no em or en dash in the rendered text, `scrollWidth` 390 and nothing
  past the right edge outside a scroller. Lab from its item: brief shown, troubleshooter mounted; ticked the three
  safety lines, ran panel terminals (OL) and first junction (OL), named the break in the zone wiring: "Correct, after 2
  tests", one `troubleshoot` record for m7, score 1, evidence `scenario: 'fas-zone'`, tests `tp-panel`, `tp-first`.
  Both practice quizzes answered from the readings: 3 of 3 each. **1280 x 800:** article 656 on every reading, tables
  576 with no inner scroll, the lab item 925, the outline's section names ("Servicing a fire alarm zone", "How a sound
  system works"), `scrollWidth` 1265 as on m2 to m6. Console: only the dev server's WebSocket noise, no warnings.
- 6.7 checks: `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.7s safety read (Opus 5.5, did not write m7): `docs/redesign/safety-reads/m7.md`. Every old safety
  sentence and text found (all 24 sentences by string search; neither old lesson had a power transition); every
  procedure and example traced for the panel's state, the building's protection and the amplifier's state, and checked
  against the six m7 formative keys, the four bank keys and Task 6 with its rubric (nothing banned). Eight fixes, all in
  `src/content/m7.ts`: (1) **the protection hole**: from step 1 until the sounders are restored an alarm shows only at
  the panel, and the procedure takes student and teacher out along the zone with nobody at it; r2 step 1 now has
  "someone your teacher names" stay at the panel and treat an alarm nobody made on purpose as a real fire, and r3's
  intro carries it; (2) an alarm already showing at r2 step 2 is checked for fire by the teacher first; (3) **the volts
  check read DC only**, which shows mains (AC) as about zero, exactly the case the writer added it for; r2 step 4 and
  r3 step 2 now read AC volts on the highest range, then DC, and r3 step 2 got the stop path r2 had; (4) the open
  enclosure's lists made completable: "Mark which conductor" needed a marker inside a live enclosure, now written down
  outside (refits "as you wrote it down"); r3's list gained the insulated connectors its step 2 handles and "only while
  the zone is isolated"; (5) a replaced length is cable of the same type (fire resisting); (6) r3 steps 5 and 6 given
  exits (a head that fails twice, a panel showing an alarm or fault after reset no longer restores the sounders); (7)
  lo2's list: a player's controls, the mixer to amplifier lead only with the amplifier off, the stop rule switches the
  amplifier off before a plug is pulled; (8) a ladder helper for ceiling speakers. Words: lo1 r3 362, lo2 r2 336, the
  rest unchanged; minutes unchanged. **Open questions judged:** the three bank overlaps kept as the competency; the
  lab's order (decision 2): **r2 kept in Task 6's order**, confirmed 0.85 for bases, panel, first junction against
  `requiredTests` 2; a deflation, not an exploit; recorded for the teacher. **For 6.11 and the teacher, not mine to
  fix:** `fas-zone`'s unshown `endline` reading at `tp-first` is "6.8 kilohm", physically wrong (no resistor reads open
  everywhere), so the lab rewards naming the wiring after two OL readings, which by the lesson's own note and
  `m7-lo1-q3` leaves wiring or a missing resistor, and costs 0.15 for the confirming end of line reading; fixing it
  rescores the scenario. Also for 6.11: m6 lo2 r2 steps 7 and 8 have the same panel watch gap (outside this task's
  file). No browser check (none for a safety read). Mutation: an em dash in the new r2 step 1 sentence failed `dash`,
  and `b-m7-c1-b`'s keyed option pasted into r3's new intro sentence failed `bank-case`, in
  `tests/course-content.test.ts`; restored from a byte copy, `cmp` clean. `npm test` 1372 of 1372, `npx tsc -b` clean,
  `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, coordinator (Opus 5.5), after 6.7s: re-ran `npm test` (1372) and `npx tsc -b` (clean) on
  `392cbcd`. **Decision:** 6.11 now owns carrying m7's panel-watch rule back into m6 lo2 r2. The
  `fas-zone` scoring question (an OL reading at the first junction scored as proof of a wiring break) and
  the lab-order 0.85 are the teacher's call and are in the coordinator's report, not fixed.
- 2026-11-25, task 6.8 write (Opus 5.5): Module 8 is in the new shape, commit `1030f92`. Outline: lo1 "Setting up a
  sound system" (r1 "Where the speakers and microphones go", r2 "Connecting and switching on a system", lab1 "Ordering
  lab: the path of the sound", `sequence` `audio-signal`, 5 min); lo2 "Servicing an audio amplifier" (r1 "Finding which
  part has gone silent", r2 "Testing inside an amplifier, step by step", lab1 "Fault-finding lab: find the fault in an
  amplifier", `troubleshoot` `amp`, 10 min). Prose words 319, 450, 450, 408; minutes 4, 6, 5, 7. Old ids `l1` are gone
  from m8; no test resolved an m8 item key, so no test file changed. Each lab sits at the end of its own outcome.
- 6.8, **the powered comparisons (the row's "watch for").** `m8-lo2-q3` keys "Restore the supply and compare the rails
  feeding each output stage" and "Compare the output at each pair of speaker terminals", and Task 7 steps 5 and 6 need
  them, so lo2 r2 teaches and permits them; nothing says "switch off before you move the probes". Its second safety block
  is Task 7's boundary as a positive list: the teacher goes over the board and marks the points that may be probed while
  it runs and the one point for the black lead; every unmarked point is mains (inlet, fuse, power switch, transformer,
  anything unsure); the black lead is clipped on with the plug pulled; while it runs only that clip and the red probe tip
  touch the inside, the probe held by its insulated grip, free hand off the chassis; **the red probe may be moved from
  one marked point to another while it runs** (Task 7's own permission); keep the tip still (rails 80 V or more apart).
  **Empty list:** no marked point means no powered comparisons: leave out steps 5 and 6, say so in your notes, work
  from the unpowered tests (step 4 sends the student straight to step 7, and step 7 says "pull the plug, if it is in").
- 6.8, **for the 6.8s safety read, every old safety sentence and power transition.** Old lo2 safety (two sentences, "The
  filter capacitors in an amplifier supply hold their charge long after the mains is removed..." / "Unplug it, discharge
  them through a bleeder resistor, and confirm with a meter before you touch the board."): word for word at the start of
  lo2 r2's first safety block. Old lo2 note ("Set the volume low before every test..."), word for word, **promoted to a
  `safety` block** (hearing injury; 6.2's precedent) at the start of lo2 r1's. Old lo2 texts (working channel as
  reference; swapping) word for word in lo2 r1. Old lo1 texts word for word in lo1 r1; old lo1 note (amplifier on last,
  off first) word for word in lo1 r2; old lo1 six steps word for word as lo1 r2 steps 1 to 6 (so `m8-lo1-q3` reads off
  them), with additions inside them and a new step 7. Old lo1 had no safety block; old lo2 had no steps block, so its
  only power statements were the safety sentences. **Added, lo1 r2 safety:** mixer, amplifier and player are mains
  equipment, never opened in this outcome; plug in only with cord, plug and case whole; every speaker connection with the
  amplifier off (tens of volts on its terminals, a public address amplifier up to 100 V, m7's figure); while on, a
  positive list (the controls, a microphone, a signal lead by its plug, a speaker by its cabinet or stand), a signal lead
  plugged in only on a channel turned fully down; hearing (master up slowly, down at once on a howl); stands spread and
  locked, two people to lift, cables out of walkways or taped; a ladder only where it cannot reach an overhead wire, with
  someone at its foot (m5s); stop condition. **lo2 r1 safety** (beside the old note): cord, plug and case whole; while
  on, touch only controls, a signal lead by its plug, a speaker by its cabinet; volume fully down before an input lead
  moves; a speaker lead moved only with the amplifier off; stop condition. **lo2 r2 safety:** a bleeder of about 2.2
  kilohms 5 W, never a screwdriver; until each capacitor reads close to zero only the insulated probes and bleeder
  clips touch the board (m1's list); workshop with the teacher (A3); plug kept in sight while open (Task 7); the
  powered-comparison block above; volume fully down before every switch on (Task 7); output devices and heatsinks hot
  enough to burn, let them cool (Task 7 step 7). ESD (board by its edges) is a `note`, since it damages parts, not people.
  "Capacitors" stays plural throughout (a split supply has at least two; "measure across each filter capacitor").
- 6.8, **power trace.** lo1 r2: 1 nothing plugged in; 2 connected with the amplifier off, master down; 3 switched on in
  order, stop condition; 4 to 6 on (a howl pulls the master down at once); 7 master down, amplifier off first before any
  speaker connection, on again only with every connection made, master down. lo2 r1's example: every lead move with the
  volume down; the old lead tested unplugged at both ends. **lo2 r2:** 1 closed, plugged in only if whole, volume down
  for the swap, stop condition; 2 switch off, pull the plug (in sight), open, highest DC volts across each filter
  capacitor, bleed, measure again until close to zero; 3 and 4 "Still unplugged" (inspect by the edges, fuses, the teacher
  marks points, black clip on); 5 volume down, switch off, plug in, then switch on, DC volts on the rails one channel
  against the other, stop condition including a fuse that blows; 6 "Still powered and still only at the marked points",
  test tone at one quarter (the lab's figure), AC volts at each channel's speaker terminals, volume down; 7 switch off,
  pull the plug, discharge and re-measure, only then the clip comes off; speaker lead (each conductor, flexed, both ends
  off) and speaker on ohms, unplugged; 8 "Still unplugged", cool, same rating; 9 close, insulation check (switch on,
  each of the two supply pins to the chassis and every connector's metal OL on the highest resistance range, an earth
  pin under an ohm to the chassis), only then volume down, switch off, plug in, switch on, both channels by ear at low
  volume; failing or a stop condition, switch off, pull the plug, back to step 2. `m8-lo2-q3`'s six are steps 1, 2, 5,
  6, 7 and 8 to 9 in order, and the lab's test point order (lead, rails, output, speaker lead, driver) is the same.
- 6.8, **for 6.8s to judge.** (1) There is **no insulation check before step 5's plug-in with the case open**: the
  amplifier has only been inspected since it came in plugged in at step 1, and the check is at step 9 before the closed
  unit goes back in. (2) Step 6's speaker terminals: I wrote "only at the marked points" and the safety block's black lead
  is the one marked earth point; on a bridged amplifier neither speaker terminal is at earth, and the teacher's marking
  carries that. (3) No series lamp or variac is taught (not in Task 7 or the lab). (4) Concept overlaps, all the
  competency rather than the case by my reading: lo1 r1 teaches feedback as a loop and speakers ahead of the microphones
  (the ideas of `b-m8-c1-a` and `b-m8-c1-b`, both old text in substance; m7 lo2 r2 teaches the same); lo2 r1 teaches
  that a silence which stays after a swap puts the fault further along (`m8-lo2-q1` and `b-m8-c2-a`'s idea, needed for
  rule 11, without their case: my example's silence **follows** the lead); lo2 r1 teaches that a speaker reads below its
  marking on ohms (`b-m8-c2-b`'s idea, a post-test item) with a 4 ohm speaker at 3.3 ohms, never 8 and 6.4; I added it
  because the frozen amp lab shows "6.4 ohm against a marked 8 ohm" as its healthy driver reading, which an untaught
  student would read as a fault. (5) lo2 r2's table says a rails match clears the supply and an output difference puts
  the fault inside the silent channel; that is how the comparison is read, and the lab still needs its three tests run.
- 6.8, **hand checks.** Rule 8: every name, title, `learn` line and both briefs read against `m8-lo1-q1` (thump),
  `-q2` (microphone hears the speaker), `m8-lo2-q1` (after the input), `-q2` (true: reference) and the four bank keys.
  Kept off every surface: "thump", "feedback", "howl", "hear", "pick up", "reference", "compare" in a learn line,
  "impedance", "coil", "after the input". The lab title names the subject ("the path of the sound") and its brief is
  m6's word for word, so no surface lists the chain (the CLAUDE.md gallery-blurb defect); the chain is taught in lo1 r1's
  body before the lab, as m5 and m6 did. Rule 9: the bank's numbers are 8 ohms and 6.4 ohms; neither appears (4 ohms,
  3.3 ohms, 0.3 ohm, minus 30 to plus 10 on a meter). Rule 10: lo1's example is gain setting (a lectern microphone at
  minus 20, music lighting the peak light, both brought to about 0), no item's case; lo2's is a left channel whose
  silence follows a swapped input lead to a broken centre conductor at the plug: not `m8-lo2-q1` or `b-m8-c2-a` (silence
  stays), not the lab's actual fault (the output stage). Rule 11: all six m8 items answered from the new text, in the
  browser 3 of 3 on each practice quiz; no rationale contradicted.
- 6.8, **decisions.** (1) No diagram: placement is said in words and the procedure and table carry the rest. (2) lo1 r1
  has no safety block (planning only) and no example; the outcome's example is in r2. (3) lo2 r1 and lo1 r2 were trimmed
  to exactly 450 words (r1 drafted at 599: the speaker-on-the-meter paragraph and the example were tightened rather than
  split into a third reading). (4) The fault-finding brief says the lab scores by "the order this outcome teaches", which
  is the scenario's test point order. (5) Task 7 lives in m9 (its home is the last of its modules), so m8's page shows
  its card "in Module 9"; the lesson agrees with its steps and safety lines.
- 6.8, **found, not mine to fix:** none in `amp` or `audio-signal`. The scenario's healthy driver reading is
  `b-m8-c2-b`'s exact case (8 ohms marked, 6.4 read), on `master` too: a student who runs the driver test in the lab
  sees the post-test item's numbers with "this is healthy" implied by a correct diagnosis. Weak (the lab never says it
  is healthy, and the test is past `requiredTests`), but **6.11 or 7.3** should know.
- 6.8, mutation checks (from a byte copy, restored, `cmp` clean): an em dash in a lo2 r1 learn line, `b-m8-c2-a`'s
  keyed option as a lo1 r1 learn line, `b-m8-c1-b`'s keyed option pasted into lo1 r1 text, and the amp lab's scenario
  changed to `fan`, together: `dash`, `answer-surface`, `bank-case` (twice) in "m8 passes every rule", and the freeze's
  labs test (2 tests failed); then one `m8-lo1-q1` option given a full stop: "the m8 formative quiz items are unchanged"
  failed. Red first: the guard's real `prose` hit (lo2 r1 at 599 words in draft).
- 6.8, browser check (epas-dev, light; JS reads of the live DOM). **390 x 844:** cleared storage, the consent screen came
  up, declined; the module page lists 10 items (pre-test, four in each outcome, post-test), two competency lines, every
  lesson row "Opens after the pre-test", the Task 7 card "Bench task • Individual • in Module 9"; sat the 2-question
  pre-test through the page ("Pre-test recorded"); all four readings: one `h1`, the authored `h2`s, safety notes (0, 1,
  1, 3), steps 7 (lo1 r2) and 9 (lo2 r2), examples in lo1 r2 and lo2 r1, lo2 r2's table 520 inside a 350 wrapper, no em
  or en dash in the rendered text, `scrollWidth` 390 and nothing past the right edge outside a scroller. Labs from their
  items: the ordering lab, placed in the taught order: "You placed 4 of 4 correctly", one `sequence` record for m8
  (`audio-signal`, score 1); the troubleshooter, three safety lines ticked, input lead, rails, output, named the failed
  output stage: "Correct, after 3 tests", one `troubleshoot` record (`amp`, score 1). Both practice quizzes answered from
  the readings (the order items are tap to place): 3 of 3 each. **1280 x 800:** article 656 on every reading, the table
  576 with no inner scroll, the lab items 925 with frames 845, the outline's section names, `scrollWidth` 1265 as on m2
  to m7. Console: only Vite's connect lines and the React DevTools notice, no warnings or errors.
- 6.8 checks: `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.8s safety read (Opus 5.5, did not write m8): `docs/redesign/safety-reads/m8.md`. Every old safety
  sentence and step found by string search; every procedure and example traced, and checked against `m8-lo2-q3`, the
  amp lab, and Task 7 with its rubric. **The CLAUDE.md m8 defect is not present:** the powered comparisons are permitted
  as a positive list, the red probe may move between marked points while it runs, and nothing says switch off before a
  probe moves. Nine fixes, all in `src/content/m8.ts`: (1) lo1 r2's running list did not cover the mixer to amplifier
  lead, now a signal lead goes in only "with the channel or amplifier it feeds turned fully down" (agrees with lo2 r1's
  swap at a running amplifier); (2) lo2 r2 step 1 turned the volume down after plugging in and never said switch on,
  now volume down, plug in, switch on; (3) the first safety block names a switching supply's mains side capacitor
  (about 310 V, measured and discharged the same way); (4) readings written down with the meter setting from step 2
  (Task 7's measurement criterion); (5) **the writer's open question 1, agreed: an insulation check before the
  amplifier is powered open** (step 3, the same check as step 9, switch on, plug pulled, a failure stops the job and
  goes to the teacher), with Task 7 step 4's continuity across the supply pins to the transformer primary beside it,
  and the fifth r2 summary line saying both; (6) step 5's stop path discharges before anything touches the board; (7)
  step 6 names each channel's red speaker terminal against the black lead (on the black terminal both channels read
  zero and "match"); (8) an adjustment made running, such as an output stage's bias (the lab's own remedy), is the
  teacher's; (9) **a partial marked list had no path** (rails marked, speaker terminals not), now "A comparison whose
  points are not marked is left out, and your notes say so". Non-safety words cut; lo1 r2 450, lo2 r2 450 (was 408),
  minutes unchanged. **Open questions judged:** bridged amplifiers carry no new hazard (the comparison holds at half
  output; fix 7 is clarity); no series lamp or variac, agreed; all concept overlaps kept as the competency; the table
  agreed. **For the teacher, not changed:** lo2 r2 tests the speaker side after the powered comparisons, as `m8-lo2-q3`
  and the frozen lab do, so a broken speaker lead still gets an open powered amplifier (inside the list, not a hazard);
  a student who also swaps the speaker leads in step 1 is doing lo2 r1's work. No browser check (none for a safety
  read). Mutation: an em dash in the new 310 volt sentence failed `dash`, and `b-m8-c2-b`'s keyed option pasted into
  the new step 3 failed `bank-case`, in `tests/course-content.test.ts`; each restored from a byte copy, `cmp` clean.
  `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.9 part 1 write (Opus 5.5), **6.9 part 1** (session 1 of 2; 6.9 and 6.9s are **not ticked**):
  lo1 to lo3 of `src/content/m9.ts` are in the new shape, commit `f8e6716`; **lo4, lo5 and lo6 are untouched in the
  legacy `lessons` shape** (diffed byte for byte against the pre-edit file). Outline: lo1 "How a flat screen television
  works" (r1 "What is behind the screen", r2 "What a symptom tells you", lab1 "Labelling lab: find the parts of a
  television", `hotspot` `tv-boards`, 5 min); lo2 "Finding the fault in a television" (r1 "Looking at a black screen
  with a torch", r2 "Testing inside a television, step by step", lab1 "Fault-finding lab: find the fault in a
  television", `troubleshoot` `tv`, 10 min); lo3 "Control boards and motor controllers" (r1 "The parts of a control
  board", r2 "How a motor controller sets direction and speed", lab1 "Matching lab: the parts of a control board",
  `match` `control-board`, 5 min). Prose words 338, 321, 450, 450, 328, 308; minutes 5, 4, 6, 6, 5, 3. Old ids `l1`
  gone from lo1 to lo3; no test resolved an m9 item key, so no test file changed. No diagram.
- 6.9 part 1, **lo3's title (3.5's question): renamed.** "How a board keeps the mains away from the logic" names the
  opto isolator's job (`m9-lo3-q1`'s key is the only option about keeping the two sides apart) and, worse, tells the
  student the logic is kept safe from the mains, which is the misconception `m9-lo3-q3` (false) tests and the safety
  block forbids. The section is "Control boards and motor controllers"; no lo3 surface says "half", "side", "light",
  "gap" or "touch" (q1's key words), "failed" or "smooths" (q2's), "switch a load" or "carry" (b-m9-c3-a's).
- 6.9 part 1, **for 6.9s, every old safety sentence and power transition in lo1 to lo3.** Old lo1 safety (panel glass,
  five sentences, ending "Discharge it through a bleeder resistor and confirm with a meter before you touch the board."):
  word for word at the start of lo1 r1's first safety block. Old lo1 texts word for word (the five sentence "four
  blocks" paragraph split after its first sentence with one new sentence; the symptom paragraph opens lo1 r2). Old lo1
  note (CRT, tens of kilovolts): word for word, **promoted to a `safety` block** (6.2 precedent) in lo1 r1. Old lo2
  safety: sentence 1 ("Unplug the set, discharge ... before touching the board.") and sentence 3 ("Lay the set face down
  ... get help to turn it.") word for word in lo2 r2's first safety block; sentence 2 **made exact on purpose**: it said
  "The torch test and two of the measurements below need the set switched on with the back off", but the old note
  (kept) and `m9-lo2-q2`/`-q3` put the torch test before the set is opened, and lo2 takes only one powered open
  reading, so it now reads "Step 5 is the one reading taken with the set switched on and its back off, and it is taken
  only this way", followed by the old clause word for word ("Clip the probes on before you switch on, keep one hand away
  from the chassis, and switch off again before you move them."). Old lo2 text, table and note word for word in lo2 r1.
  Old lo3 safety (two sentences) word for word in lo3 r1; old lo3 texts and table word for word (the motor controller
  paragraph opens lo3 r2). **None of the old lo1, lo2 or lo3 lessons had a steps block.**
- 6.9 part 1, **added (house patterns).** lo1 r1: the largest supply capacitor about 310 V from 220 V, nearly 400 V in
  some larger sets (power factor correction); open only with the plug pulled, workshop, teacher (A3); positive list
  (only insulated probes and bleeder clips until each capacitor reads close to zero on the highest DC volts range); a
  tube set (deep case) is not opened but shown to the teacher. lo2 r1 safety: torch test with the set closed on its
  stand, plugged in only if cord, plug and case are whole, nothing pressed against the panel, stop condition. lo2 r2
  first block: 2.2 kilohm 5 W bleeder, never a screwdriver, 310/400 V, highest DC volts range, the positive list, plug
  kept in sight while the back is off. lo2 r2 second block, **m9's own exception to m1's "Never open a mains-powered
  appliance while it is plugged in"** (6.1s asked for it): the back comes off unplugged; the set is powered open only for
  step 5, only at the two points the teacher marks on the backlight driver output; every unmarked point is mains (inlet,
  fuse, the large capacitors); both leads clipped on unplugged with the capacitors proven empty; while it runs nothing
  inside but the two clips, hands only on the meter, the plug and the set's switch or remote; **only on a set lit by LED
  strips** (a fluorescent tube backlight driver puts out about a thousand volts AC, beyond the DT-9205A's 750 V AC
  rating); **empty list**: no marked points means no powered reading, steps 5 and 6 left out and said so in the notes,
  and step 7 has the teacher take the reading while the student watches and writes it down, or the set is referred on.
  lo2 r2 note: boards by their edges (ESD). lo3 r1: some boards have no isolated half; isolating means the plug pulled
  and in sight, or for a wired-in machine its isolator switched off and locked off with the teacher present; open only
  isolated, workshop, teacher; the supply capacitors hold rectified mains, about 310 V, positive list until close to
  zero. lo3 r2: a controller can start its motor the moment a signal changes; hands, hair, sleeves and tools clear of
  what it drives whenever it has power.
- 6.9 part 1, **power trace, lo2 r2 steps** (`m9-lo2-q3`'s six are steps 1, 2, 3, 5, 6 and 8 to 9, in order): 1 closed,
  on its stand, plugged in only if whole, stop condition; 2 still closed and on, torch test, a crack switches off, pulls
  the plug and ends the job; 3 switch off, plug pulled and in sight, stand off with help, face down, back off, each large
  capacitor measured, bled, measured to close to zero, readings written down with the meter setting; 4 still unplugged,
  inspect, **insulation check before the set is powered open** (power switch on if any, each supply pin to the metal
  frame and every input socket's metal OL on the highest resistance range, an earth pin under an ohm; a fail stops and
  goes to the teacher), teacher marks points, none marked goes to step 7, else clip on; 5 restore (plug in, switch on,
  hands off), read from the first moment, switch off and pull the plug before a lead moves, stop condition; 6 unplugged
  again, discharge and re-measure, only then clips off; 7 still unplugged, decide (or the teacher's reading, or referred
  on); 8 still unplugged, heatsinks cool, exact part, ribbon latch lifted, strips by lifting the panel out with two
  people and the teacher, whole set of strips; 9 back refitted, insulation check again, only then stand refitted and set
  stood up with help, restore, an even picture; a fail or stop condition goes back to step 3 (a run recharges the
  capacitors). Example ("A set that is completely dead": 43 inch, no standby, 0.6 V on the largest capacitor, the mains
  fuse OL, a shorted switching transistor at 0.00 both ways on diode test): plug pulled throughout, the result finishes
  as step 9 says.
- 6.9 part 1, **hand checks.** Rule 8: every name, title, `learn` line and brief read by meaning against the nine lo1 to
  lo3 items and all 12 m9 bank items. Rewritten before commit: lo1 r2's draft "Work out which blocks a symptom proves
  are working" (primed `m9-lo1-q1`'s reasoning key); lo2 r2's "Make a television safe before anything touches its
  boards" (paraphrased `b-m9-c2-b`'s stem), now "Open a television without damaging its panel"; every lo3 line with
  "half" or "side" (q1's key is the only option saying "two sides"), and "Make a control board safe..." (implied
  `m9-lo3-q3`'s false). **For 6.9s to judge, all the competency rather than the case by my reading:** lo1 r1's table
  says the aerial and every input land on the main board (`b-m9-c1-a`, a pre-test item, and `m9-lo1-q2`; "the main
  board" is a `BANK_TERM_KEYS` entry, and rule 11 needs it); lo1 r2 keeps the old "Sound but no picture usually means the
  signal path is working and the light is not" (`b-m9-c1-b`'s idea; I wrote no sentence with its case of sound plus
  remote plus a black screen); lo2 r1 keeps the old faint picture text (`b-m9-c2-a`); lo2 r2's first safety sentence is
  old text and `b-m9-c2-b`'s key in other words (rule 5 forbids dropping it; m4 lo3 r2's precedent); lo3 r1 teaches a
  relay's coil taking a small current and its contacts carrying the load's (`b-m9-c3-a`, without its words) and a
  failed capacitor that can no longer smooth its supply upsetting the logic (`b-m9-c3-b` and `m9-lo3-q2`, without
  "ripple" or "unpredictably"). lo2 r2's example says a new fuse alone would blow again, a cause-before-part idea that
  `b-m9-c4-b` and `m9-lo4-q2` test on a relay. Rule 9: the bank has no numbers; guard clean. Rule 10: examples are a 40
  inch set with a picture and no sound (volume bar 0 to 30), the dead 43 inch set, and a 24 V motor at 75 and 50
  percent duty (18 V, 12 V); none is a formative case, and lo2's is not the lab's fault (backlight). Rule 11: all nine
  lo1 to lo3 items answered from the new text, 3 of 3 on each practice quiz in the browser; lo3 r1 now states "A flat
  top is normal" and that some boards have no isolated half, so q2's and q3's rationales are stated, not inferred. No
  rationale contradicted.
- 6.9 part 1, **decisions.** (1) No diagram. (2) lo2 r1 teaches what follows the torch: a faint picture sends you to
  the backlight driver output (usually on the supply board, often over 100 V DC; a reading missing or dropping away
  points at the driver or a strip it shut down for, a steady one with dark strips at the strips and connectors);
  nothing under the torch tests the timing board (substituted, back refitted before power) and then the main board
  (oscilloscope, else referred on). That is the lab's test point order (standby, torch, driver, timing, main), so the
  brief is m8's ("testing in the order this outcome teaches"). (3) lo2 r2 holds both safety blocks and the procedure,
  because every safety block must sit before the steps it protects; trimmed to exactly 450. (4) lo3 is two readings
  (the board; the motor controller with a worked example) because the old lo3 had no example to carry.
- 6.9 part 1, **found, not mine to fix:** the frozen `tv` scenario's first safety line still says "Three of the
  measurements below need the set switched on with the back off" and "switch off again before you move them"; its
  `tp-standby` (DC volts on the standby rail, set on) is a live reading the lesson does not take, since lo2 step 1
  proves the same supply by sound and remote response with the set closed. Not unsafe in the lab (nothing is touched),
  but **6.11 or 7.3** may want the scenario's safety line to name the teacher-marked points.
- 6.9 part 1, **for session 2 (lo4 to lo6), keep consistent:** isolating a wired-in machine is "switching off its
  isolator and locking it off with your teacher present" (lo3 r1), so lo4/lo6 and Task 8's student lock-off agree; lo3
  r2 already says a controller starts its motor the moment a signal changes and to keep clear of what it drives whenever
  it has power (old lo4 safety, word for word, must still land in lo4); the control board's supply capacitors hold
  rectified mains, about 310 V (lo3 r1 and Task 7's first safety line); Task 7's powered checks on a control board need
  m8's teacher-marked positive list with an empty list path; `m9-lo4-q3` and `m9-lo6-q3` carry "Restore the control
  supply only" and "Isolate again" transitions that must sit in the steps in order, with Task 8's steps 4 and 9 (control
  supply only, motor branch isolated and locked off, enclosure closed) as the pattern; lo6's "Testing by changing what
  it senses" must be renamed (gives away `b-m9-c5-b`); every lo4 to lo6 surface must avoid "a solenoid" and "a
  thermistor" (formative and bank keys, matched as whole words). Section names already in use: "How a flat screen
  television works", "Finding the fault in a television", "Control boards and motor controllers".
- 6.9 part 1, mutation checks (from a byte copy, restored, `cmp` clean): an em dash in a lo1 r1 learn line, "Explain
  why the aerial lands on the main board" as a lo1 r2 learn line, `b-m9-c3-a`'s keyed option pasted into lo3 r1 text,
  and the lo3 lab's activity changed to `tv-boards`, together: "m9 passes every rule" (4 violations: `dash`,
  `answer-surface` twice for the formative and the bank key, `bank-case`) and the freeze's labs test (2 tests failed);
  the learn line alone reported its 2 `answer-surface` hits; one `m9-lo1-q1` option given a full stop failed "the m9
  formative quiz items are unchanged". Red first: the guard's real `prose` hit (lo2 r2 at 512 words in draft, cut to
  450).
- 6.9 part 1, browser check (epas-dev, light; JS reads of the live DOM). **390 x 844:** cleared storage, the consent
  screen came up, declined; the module page lists 21 items, six competency lines, lo1 to lo3 under their new names,
  lo4 to lo6 still legacy, every lesson row "Opens after the pre-test"; sat the 6-question pre-test through the page
  ("Pre-test recorded"); all six readings: one `h1`, the authored `h2`s, safety and note blocks (2, 0, 2, 3, 1, 1),
  steps 9 and the example's 4 in lo2 r2, examples in lo1 r2 and lo3 r2, tables 520 inside a 350 wrapper, no em or en
  dash in the rendered text, `scrollWidth` 390 and nothing past the right edge outside a scroller (a screenshot at the
  emulated width came back cropped, so widths are JS measurements). Labs from their items: labelling lab 4 of 4, one
  `hotspot` record (`tv-boards`, score 1); the troubleshooter, three safety lines ticked, standby rail, torch, backlight
  driver, named the failed backlight: "Correct, after 3 tests", one `troubleshoot` record (`tv`, score 1); matching lab
  "You matched 5 of 5 correctly", one `match` record (`control-board`, score 1). All three practice quizzes answered
  from the readings (lo2's order item tap to place): 3 of 3 each. **1280 x 800:** article 656 on every reading, tables
  576 with no inner scroll, the lab items 925, `scrollWidth` 1265 as on m2 to m8. Console: only the dev server's
  WebSocket noise, no warnings. Word counts were taken with `npx tsx` (fetched into the npx cache; nothing added to
  the project).
- 6.9 part 1 checks: `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.9 part 2 write (Opus 5.5), **6.9 part 2** (session 2 of 2): lo4 to lo6 of `src/content/m9.ts` are in
  the new shape, commit `4f10946`; **Module 9 is now fully in items** and 6.9 is ticked (6.9s is not). lo1 to lo3 are
  byte for byte as part 1 left them (`cmp` of the first 379 lines against `HEAD` before the edit). Outline: lo4
  "Finding the fault in a motor controller" (r1 "How a decision travels through a control system", r2 "Testing a motor
  control system, step by step", lab1 "Fault-finding lab: find the fault in a motor control board", `troubleshoot`
  `motor-control`, 10 min); lo5 "Sensors and actuators" (r1 "The two ends of every control system", the old lesson
  title kept as the reading title); lo6 "Servicing sensors and actuators" (r1 "How sensors and actuators are tested",
  r2 "Working on a machine's sensors and actuators, step by step"). Prose words 402, 390, 428, 430, 334; minutes 5, 5,
  7 (two tables), 5, 5. lo5 and lo6 carry no lab (they had none). Old ids `l1` are gone from m9; no test resolved an
  m9 item key, so no test file changed. No diagram. **The row's rename is done:** "Testing by changing what it
  senses" is on no surface (the phrase survives only as body teaching, as m2's did).
- 6.9 part 2, **for 6.9s, every old safety sentence and power transition in lo4 to lo6.** Old lo4 safety (four
  clauses, "Isolate the supply and lock it off ... rather than leaving a note."): word for word at the start of lo4
  r2's first safety block. Old lo4 texts (the decision chain; the relay's two failures) and old note (welded contacts
  are a symptom) word for word in lo4 r1. Old lo5 text, both tables, the "important habit" text and the note word for
  word in lo5 r1 (old lo5 had no safety block). Old lo6 safety (two sentences, "Isolate and lock off before working on
  any actuator ... about to operate.") word for word at the start of lo6 r2's first safety block. Old lo6 text 1 is in
  lo6 r1 split into three paragraphs (it had eight sentences), every sentence kept, with two exact changes: "A
  thermistor is warmed **between your fingers** while you watch resistance", and the proximity sentence keeps its old
  words and adds "the control supply restored, the motor branch isolated and locked off, as the next reading
  describes". Old lo6 text 2: "from a bench supply" added to the relay sentence, and "**feel** the plunger pull" is now
  "**watch** the plunger pull in" (hands off a moving plunger). Old lo6 note word for word. Old lo6 six steps: each is
  in the new nine in order (1 isolate; 2 decide; 3 and 4 the sensor; 5 the wiring; 6 the actuator off the machine; 7 to
  9 refit, restore, confirm every position), reworded to Task 8's steps 2 to 10 with their power transitions. Old lo4
  had no steps block.
- 6.9 part 2, **added (house patterns).** lo4 r2 first block, after the old sentences: isolating defined as in lo3 r1
  (isolator locked off with the teacher present, or the plug pulled and kept in sight); the enclosure opened only in
  the workshop with the teacher (A3); "Even isolated, a raised part can fall and a spring can let go"; **the old "keep
  clear of the driven mechanism even with the supply removed" made exact, not dropped:** out at the mechanism the one
  part a step asks you to touch is the switch under test, by its lever or button with its cover on, the mechanism at
  rest and the motor branch locked off (the frozen lab's own `tp-switch` has "an assistant operates it by hand");
  rectified mains about 310 V on the supply capacitors and the positive list (probes and bleeder clips only until
  each reads close to zero on the highest DC volts range). lo4 r2 second block, **Task 7's teacher-marked positive list
  with an empty-list path, m8's and m9 lo2's pattern:** steps 6 and 7 are the only powered ones and only the control
  supply, the motor branch isolated and locked off "so the motor cannot run whatever the relay does"; the teacher marks
  the two points across the relay coil; every unmarked point is mains (supply terminals, fuse, large capacitors); leads
  clipped on isolated and isolated again before either moves; while on, nothing inside but the clips, hands only on the
  meter, the control supply isolator, the machine's start and stop controls and the switch under test; **no marked
  points, or no isolator of the motor branch's own, means no powered checks** (steps 6 and 7 left out, said in the
  notes; step 5 sends the student to step 8; step 8 has the teacher take them while the student watches, or the board
  is referred on). ESD as a `note`. lo5 r1 safety (new): every sensor test in the table is made isolated and locked off
  except the proximity sensor's, taken only as lo6 teaches, plus the isolation definition. lo6 r2 first block: the
  isolation definition, tell the operator (Task 8's words), prove the load side dead at the point you touch (Task 8
  step 2), A3, the capacitor positive list. lo6 r2 second block: **Task 8's safety line 2, made exact** ("Where a step
  asks you to move it by hand, **or to present a target to a sensor beside it**, the motor branch is isolated and
  locked off first"), because step 4's target is presented by hand near the mechanism with the control supply on;
  steps 4 and 8 restore the control supply only, enclosure closed, motor branch locked off; **no isolator of the motor
  branch's own means step 4 and step 8's input check are left out** (the teacher decides the proximity test; step 9's
  run checks the rest); **bench powering only for a low voltage actuator** (12 or 24 V DC), connected with the bench
  supply off, held by its body; a mains rated coil is measured on ohms and the teacher takes its powered test (old lo6
  said "apply the rated coil voltage" with no limit, which on a mains coil is mains on the bench). Step 6: a valve
  comes off only once the teacher has shut off what flows through it and released its pressure.
- 6.9 part 2, **power trace.** lo4 r2 (`m9-lo4-q3`'s six are steps 2, 3, 4, 6, 7 and 8, in order, and the lab's test
  point order, switch, wiring, input, coil, contacts, is the same): 1 before anything is isolated, ask and read the
  wiring diagram, do not run it to the fault; 2 isolate and lock off, the motor branch's own isolator too if it has
  one, tell the operator, prove the load side dead (AC volts highest range, then DC volts, each pair of motor terminals
  and each to earth), open, measure, bleed, re-measure each capacitor, readings written with the meter setting; 3
  "Still isolated and locked off", the switch on continuity worked by its lever; 4 "Still isolated", the wiring, then
  inspect by the edges; 5 "Still isolated", **insulation check before the board is powered open** (each incoming
  supply terminal OL to the enclosure; a fail is shown to the teacher), the teacher marks, none or no separate motor
  isolator goes to step 8, else meter on highest DC volts and clip on; 6 "With the motor branch still isolated and
  locked off, restore the control supply only", hands off the board, watch the input indicator as the switch is
  worked; 7 "Still on the control supply only", press start, work the switch, DC volts across the coil (rated voltage
  while called for, close to zero when told to stop), stop condition isolates at once; 8 "Isolate again and lock it
  off, if the control supply is on", discharge and re-measure, only then leads off, relay out, contacts on continuity
  and coil on ohms; 9 "Still isolated", fit what was condemned at the same rating, find a weld's cause first, close the
  enclosure, guard in place, everyone clear, only then the full supply, every position; a fail isolates and locks off
  and goes back to step 2. lo6 r2 (`m9-lo6-q3`'s six are steps 1, 2, 3, 5, 6 and 7 to 9): 1 isolate, lock off (motor
  branch too), tell, prove dead at the point you touch, open, capacitors; 2 "Still isolated", decide from the symptom,
  the diagram and what the indicators showed; 3 "Still isolated and open", passive sensors; 4 proximity: if the motor
  branch has its own isolator, close the enclosure, control supply only, present the target, watch the sensor body's
  indicator, isolate and lock off again and open before touching inside; 5 "Still isolated and open", wiring; 6
  actuators off the machine, the machine isolated throughout, the bench actuator the only thing energised; 7 "Still
  isolated and locked off", fit only what was condemned, refit each actuator to its own place, secure; 8 "Still
  isolated and locked off, close the enclosure", then (if the motor branch has its own isolator) control supply only,
  watch the inputs from outside as the mechanism is moved by hand; 9 full supply, guard, everyone clear, every
  position; a fail isolates, locks off and goes back to step 2. **Examples:** lo4 r1 "A gate that will not start"
  (isolated throughout: start button OL released, 0.2 ohm pressed; one core 0.3 ohm, the other OL where it enters the
  button's box; "No powered check is needed"; repaired isolated, supply restored only with the enclosure closed, guard
  in place, everyone clear). lo5 r1 "A light that stays off after dark" (the front panel indicator still shows
  daylight, so the controller is misinformed; next morning isolated, one wire off, 1.8 kilohms in daylight and still
  1.8 covered; replaced isolated, supply restored once every cover is on). lo6 r1 "A valve that never opens" (24 V DC
  valve, machine isolated, water shut off and pressure released by the teacher, bench supply off to connect, on at 24
  V: nothing; off, disconnected, OL even on the highest ohms range; fitted, supply restored with the enclosure closed,
  guard in place, everyone clear).
- 6.9 part 2, **hand checks.** Rule 8: every name, title, `learn` line and the lab brief read by meaning against the
  nine lo4 to lo6 items and all 12 m9 bank items. Kept off every surface: "relay", "weld", "stuck", "will not stop",
  "find the cause", "a solenoid", "a thermistor", "warm", "responds", "plausible", "change", "off the machine",
  "jam", "proven", "from outside". The lab brief is m8's and lo2's word for word. Rule 9: the m9 bank has no numbers;
  no stem or keyed option appears (guard); "12 or 24 volts DC" in lo6 r2 is a bench supply rule, not `b-m2-*`'s 12 V
  regulator case. Rule 10: the examples are a gate that will not start (a wiring break), a light sensor, and a 24 V
  valve with an open coil; none is a formative case. Rule 11: all nine lo4 to lo6 items answered from the new text,
  3 of 3 on each practice quiz in the browser; `m9-lo5-q3`'s rationale ("checking whether the controller received the
  right information") was not stated in the old lo5, so lo5 r1 now says it, and `m9-lo6-q1`'s key (good on the bench,
  so the signal or the mechanism) is now stated in lo6 r1 rather than inferred. No rationale contradicted. **For 6.9s
  to judge, all the competency rather than the case by my reading:** lo5's light sensor example teaches `m9-lo5-q1`
  and `b-m9-c5-b`'s idea (a sensible static value proves nothing) on a different sensor and numbers; lo6's valve
  example shares `m9-lo6-q1`'s opening symptom (an actuator that does not act when called for) with the opposite
  result (an open coil, found off the machine, which is `b-m9-c6-a`'s idea); lo4 r1's table lists the links in the
  order `m9-lo4-q3` and the lab score (body, needed for rule 11 and for the brief's "order this outcome teaches"), and
  its summary states the relay's two failures (the old text's own idea, which `m9-lo4-q1` and `b-m9-c4-a` key).
- 6.9 part 2, **decisions.** (1) lo4's example sits in r1 and is unpowered (the taught order finds the break at the
  wiring, so the powered checks are never reached), which kept r2 under 450 with both safety blocks; lo6's example
  sits in r1 for the same reason. (2) lo4 r2 step 1 confirms the fault before isolating (Task 7 step 1) but forbids
  running the machine to the fault. (3) **lo4 powers the board open (Task 7's pattern) while lo6 closes the enclosure
  before every control supply step (Task 8's pattern)**: lo4's coil reading needs probes inside, lo6's checks are read
  from the sensor body and from outside. (4) The coil reading is DC volts, as the lab's `tp-coil` has it, for a
  transistor-driven board relay (lo3 r1); an AC contactor coil is not taught. (5) lo5 stays one reading (428 words,
  7 minutes with two tables); two would split the two tables from the habit they support.
- 6.9 part 2, **for 6.9s to judge, open questions.** (a) lo4 step 5's insulation check reads each incoming supply
  terminal to the enclosure; on a wired-in machine behind a single pole isolator the neutral may read low to earth
  through the supply's own bond, a false fail that errs safe (the student shows the teacher). (b) lo4's student works
  the switch while the control supply is on (step 6 and 7); if the limit switch sits in a mains control circuit, "by
  its lever with its cover on" is the only guard. (c) lo6 step 8 moves the mechanism by hand with the control supply
  on, as Task 8 step 9 does; Task 8's rubric marks exactly this. (d) The frozen `motor-control` scenario's second safety
  line ("Keep hands ... clear of the driven mechanism at all times, even with the supply removed") sits beside its own
  `tp-switch` "while an assistant operates it by hand"; the lesson's exact form resolves it, the lab cannot be edited.
- 6.9 part 2, mutation checks (from a byte copy, restored, `cmp` clean): an em dash in a lo5 learn line, "Explain why
  the relay contacts have welded closed" as a lo4 r1 learn line, `b-m9-c6-a`'s keyed option pasted into lo6 r1 text,
  and the lo4 lab's scenario changed to `tv`, together: "m9 passes every rule" (5 violations: `dash`, `answer-surface`
  twice for the formative and the bank key, `bank-case` on the learn line and on the pasted text) and the freeze's labs
  test (2 tests failed); then one `m9-lo4-q1` option given a full stop failed "the m9 formative quiz items are
  unchanged". Red first: none possible (no new test; the guard passed on the legacy lo4 to lo6).
- 6.9 part 2, browser check (epas-dev, light; JS reads of the live DOM). **390 x 844:** cleared storage, the consent
  screen came up, declined; the module page lists 23 items, six competency lines, every outcome under its new name;
  sat the 6-question pre-test through the page ("Pre-test recorded"); all five new readings: one `h1`, the authored
  `h2`s, safety and note blocks (1, 3, 2, 1, 2), steps 9 in lo4 r2 and lo6 r2, examples of 3 steps in lo4 r1, lo5 r1
  and lo6 r1, tables 520 inside a 350 wrapper, no em or en dash in the rendered text, `scrollWidth` 390 and nothing
  past the right edge outside a scroller (a screenshot at the emulated width came back cropped, so widths are JS
  measurements). Lab from its item: three safety lines ticked, switch, wiring, input, coil, contacts, named the welded
  contacts: "Correct, after 5 tests", one `troubleshoot` record (`motor-control`, score 1). All three practice quizzes
  answered from the readings (both order items tap to place): 3 of 3 each. **1280 x 800:** article 656 on every
  reading, tables 576 with no inner scroll, the lab item 925, `scrollWidth` 1265 as on m2 to m8. Console: only the
  dev server's WebSocket noise and the React DevTools notice, no warnings. Server stopped.
- 6.9 part 2 checks: `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, task 6.9s safety read (Opus 5.5, did not write m9): `docs/redesign/safety-reads/m9.md`. All six outcomes
  read in one session. Every old safety sentence and step found by a sentence-split script search (the misses are the
  writers' recorded exact changes); every procedure and example traced, and checked against the 18 formative keys, the
  12 bank keys, `m9-lo2-q3`/`-lo4-q3`/`-lo6-q3` (all still read straight off the steps), and Tasks 7 and 8 with their
  rubrics (nothing banned; no step removed). Fourteen fixes, all in `src/content/m9.ts`: lo2 r2 (1) step 1's not-whole
  path; (2) a set with nothing under the torch no longer gets an open powered driver reading its diagnosis does not
  use; (3) the meter set to DC volts before the clips go on (it came out of the insulation check on ohms); (4) **the
  backlight driver's output capacitor**, at the clipped points, read and bled before the clips come off (an LED string
  stops conducting below its forward voltage, so it can hold 100 V plus); (5) **after the teacher's powered reading
  (lo2 step 7) or checks (lo4 step 8) the next step said "Still unplugged/isolated" with every capacitor recharged**, now
  re-isolated, proven and discharged; (6) the dead set example's "0.6 volts" on the 1000 V range (it counts in whole
  volts), now 1 volt; lo4 and lo6 (7) **the board's incoming supply terminals were never proven dead**, only the motor's
  (a single pole isolator on a two live conductor supply leaves one live), now proven once open and again after the
  control supply; lo6 (8) step 4's control supply recharged the capacitors before step 5's hands went in, step 8 had no
  exit, and **step 9's loop went to step 2, past lo6's isolation step 1**; (9) lo6 r1 bench powering limited to a low
  voltage coil (agrees with lo6 r2); (10) the teacher, not the student, judges LED against tube backlight; (11) lo4's
  coil points only on a coil fed from the board's low voltage DC (the reading is DC volts); (12) the switch's cover
  "on and whole"; (13) **"the motor branch is locked off" stopped the motor and nothing else**: a solenoid or valve run
  from the control supply could fire beside a hand in lo4 steps 6 and 7 and lo6 steps 4 and 8, now the teacher
  disconnects it before those steps and reconnects it isolated; (14) **raised parts and springs** were named in lo4 with
  no action and absent from lo6 (whose step 6 takes actuators off), now lowered, blocked or released by the teacher, who
  removes the blocks before the mechanism moves or the full supply returns, with a summary line in lo4 r2 and lo6 r2.
  Words: lo2 r2 450, lo4 r2 442 (6 minutes, was 5), lo6 r1 450, lo6 r2 401. **Open questions judged:** all the
  competency-or-case questions from both writers kept; (a) the insulation false fail errs safe, kept; (b) the limit
  switch worked live by its own lever with its cover on is in-service use, kept and made exact; (c) lo6 step 8's hand
  moved mechanism kept for Task 8, with changes 13 and 14 and an exit; (d) and the `tv` scenario lines are 6.11's or
  7.3's. **For 6.11, 7.3 and the teacher, not mine to fix:** Task 8's steps 4 and 9 have the control supply actuator
  gap (change 13) and its step 6 has no bench voltage limit (change 9); no module teaches proving the meter on a known
  live source before a prove dead test (not added: it would add student live work). No browser check (none for a
  safety read). Mutation: an em dash in the new "your teacher disconnects it first" failed `dash`, and `b-m9-c6-a`'s
  keyed option pasted into lo6 step 8's new exit failed `bank-case`, in `tests/course-content.test.ts`; each restored
  from a byte copy, `cmp` clean. `npm test` 1372 of 1372, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched
  and passing.
- 2026-11-25, task 6.10 (Opus 5.5): the legacy path is gone, commit `04985e3`. **Deleted:** `Lesson`,
  `LearningOutcome.lessons`, the `interactive` block kind (`src/lib/types.ts`; `items` is now required),
  `course.ts`'s derivation and `LEGACY_LABS` minutes, and `BlockRenderer`'s `interactive` case with its
  `getSim` import, the muted "not available" style and the `moduleId` and `onSimEvent` props, which nothing
  else read. `grep` of `src/` for `lessons`, `'interactive'` and `Lesson` finds only `LabBody`'s comment, now
  worded as history. The session was cut off once by a usage limit and resumed; the tree was checked first.
- 6.10, **decisions.** (1) **`outcomeItems` is kept** as `return o.items`, so `Player.tsx`, `labsGallery.ts`
  and four test files did not change for it; 7.1 may inline it. (2) The title table survives as `LAB_NAMES`
  behind `labName` (the frame head), own key only. (3) **Files beyond the plan's list**, each forced by
  deleting the props or the kind: `src/ui/player/ReadingBody.tsx` (drops `moduleId`; comment no longer
  mentions legacy lessons), `src/routes/Player.tsx` (one line), `src/ui/player/LabBody.tsx` (comment),
  `tests/blocks.test.tsx` and `tests/reading-body.test.tsx` (`moduleId="m1"` removed from every call; the
  "legacy lesson" empty-lists test kept and renamed, since an empty list still draws no box) and
  `tests/registry.test.tsx` (its two block-renderer tests now render a lab item through `LabBody`, which
  says "This activity is not available yet." for an unregistered sim, as the block did).
  `tests/player.test.tsx`'s `pinnedLabs` still reads both shapes as untyped data, like the freeze test; left.
- 6.10, **the guard, tightened** (`tests/course-content.test.ts`): `shape` now fires when an outcome's
  `items` is missing or not an array, or when it carries a `lessons` key, read as data; a module that fails
  `shape` reports nothing else (the outline and every rule read `items`). The new-shape rules run on every
  outcome. `no-interactive` stays as a run-time check, reading `kind` as a string, because the type no longer
  names it and only a cast could put one back. The header no longer says "transition mode".
  `tests/fixtures/course/bad.ts`: `legacyLo1` deleted; added "an outcome in the legacy lessons shape only",
  "an outcome whose items is not a list" and "an interactive block in a reading of another outcome" (lo1),
  kept "both" and "neither" through a cast, converted the two legacy-lesson fixtures (diagram, en dash) to
  lo1's reading, and **deleted the edge fixture "a legacy outcome with a name"** (nothing left to test).
  `tests/activities.test.ts`: walks `lab` items only, **pins 18 labs** (was "more than 0"), and checks the
  `simId` as an own key of `SIMS` (`getSim('constructor')` is defined, so the old check passed it).
  `tests/course.test.ts`: the legacy fixture is now `multi`, a new-shape module with the same item ids the
  derivation gave, so every key-based test keeps its meaning; the derivation block became `outcomeItems`
  (3 tests) and `labName` (2, including prototype names). 1372 tests before, 1370 after.
- 6.10, red first: the three new bad fixtures against `HEAD`'s guard: "legacy lessons shape only" and "items
  not a list" failed (2 failed); the type deletion was red in `npx tsc -b` (only `moduleId` call sites left
  once the content compiled, all fixed). Mutation checks, each from a byte copy and `cmp` clean: lessons-key
  check off (1 failed), items-list check off (2), `no-interactive` off (3), no early return after `shape`
  (3), new-shape rules on lo3 only (1), an m1 lab's `simId` set to `constructor` (activities: 1; **control:
  the old truthiness check passed it, 14 of 14**), collector skipping lo4 (1, the count), `labName` without
  the own-key check (1), `outcomeItems` dropping labs (the file fails to load), registry test pointed at an
  unregistered sim (1).
- 6.10, browser check (epas-dev, light; JS reads of the live DOM). Cleared storage, declined consent, sat the
  m1, m4 and m9 pre-tests through the page. **390 x 844:** a reading, a lab, the practice quiz, a bench task
  (m4 t3, m9 t8; m1 has none) and the post-test page in each: one `h1`, the reading's `h2`s and safety notes,
  every lab framed with its simulation mounted and no "not available" text, the quizzes' radios and "Check
  answers" / "Skip for now", "Mark lab as done" on labs, `scrollWidth` 390 everywhere. **1280 x 800:** articles
  656, lab items 925 with an 845 frame headed "Multimeter lab", "Activity", "Fault finding lab"; the outline
  beside every item; post-test pages 1280 wide. Console: only the dev server's WebSocket noise. **Found, not
  mine (frozen `src/interactives/`, unchanged by this task):** on m4 lo1 lab1 (the flat iron hotspot) at 390
  px the hotspot diagram is a fixed 400 px SVG and the lab frame's `overflow: hidden` clips its right 38 px;
  7.3 or the teacher should check no hotspot region sits in that strip.
- 6.10 checks: `npm test` 1370 of 1370, `npx tsc -b` clean, `tests/content-freeze.test.ts` untouched and passing.
- 2026-11-25, coordinator (Opus 5.5), after 6.10: re-ran `npm test` (1370) and `npx tsc -b` (clean) on
  `753ec2a`. Checked 6.10's flat-iron hotspot clip at 390 px against `flat-iron-parts.ts`: the regions sit
  at 13 to 63 percent of a 400 wide box (furthest x 252) and the drawing ends at x 350, so the clipped
  strip (about x 362 to 400) holds no region and no part; scoring is unaffected. Cosmetic only.
- 2026-11-25, task 6.11 (Opus 5.5), the Phase 6 review. Did not write any of Phase 6. **Safety reads:** all nine
  files exist (`docs/redesign/safety-reads/m1.md` to `m9.md`) and each names its checks: old safety sentences and
  power transitions found, power traced, no ban on a required measurement, positive lists, every quiz item answered
  from the new text, surfaces, bank cases, and the writer's open questions (m8 and m9 add a checks section).
- 6.11, **exploit-family hunt, by hand.** Dumped every section name (28), reading and lab title, `learn` line, lab
  brief, in-body heading, steps title, example title and diagram caption beside each module's mcq, true/false and
  order keys (all 84) and its bank stems and keys (all 56), and read them by meaning. **Three headings carried an
  answer, all renamed** (headings are surfaces, CLAUDE.md): m4 lo3 r2 "Is the cell worn?" (holds `m4-lo3-q1`'s key
  "The cell" and its idea) is now "Measuring a cell"; m7 lo1 r1 "Two faults that look the same" (states
  `m7-lo1-q3`, true, as a heading) is now "An open zone at the panel"; m9 lo3 r1 "A part that shows its failure"
  (points at `m9-lo3-q2`'s only "failed" option) is now "Looking at the capacitors". **Judged and kept:** m2's "Where
  the surplus goes" and "Ripple and headroom" (6.2s's question: concept words defined in the very next sentence);
  m7 lo2 r2 "Before you look for a fault" (names when, not what; `m7-lo2-q3` is a true/false); m4 lo2 r2's example
  "An iron that stays cold" (a symptom; it echoes `b-m4-c1-a`'s key tail, but that is a form A item sat before any
  lesson opens, and a pre-test retaken after reading can only lower a gain); m4 lo1's "Tell a thermostat fault from a
  thermal fuse fault" and "Two parts that are often confused", and every learn line naming a part a key also names
  (cell, capacitor, end of line resistor): subjects, not answers. Every title, learn line and brief otherwise names
  its subject only. Lists: every outline follows the procedure it teaches, which is teaching, and no list on these
  surfaces follows an answer order.
- 6.11, **by guard:** the `answer-surface` rule in `tests/course-content.test.ts` now also reads in-body headings,
  steps titles and example titles (it caught "Is the cell worn?" on its first run), with three new bad fixtures in
  `tests/fixtures/course/bad.ts` (a heading, a steps title and an example title holding a key). Mutation: the three
  new surface lines removed, the three fixtures failed (3 of 124); restored, `cmp` clean.
- 6.11, **the Free look part** (`src/interactives/meter/MeterLab.tsx`, `FREE_SAMPLE` and its comment only): 4.7
  kilohms is now **8.2 kilohms (grey red red gold)**, an E12 value no quiz item, bank item, reading, scenario, task or
  meter copy uses (grepped). A new test in `tests/course-content.test.ts` ("the Free look part") reads the nominal from
  the source and fails if any quiz item, bank item or reading holds its value or its first three bands; red first
  against 4700 (six hits in `m1-lo2-q1` and `m1-lo3-q1`). Browser: the meter read 8.25 kilohms on 20k, and the
  simple view drew grey, red, red, gold. **Not changed, for 7.3 or the teacher:** `FIRST_SPEC` (practice mode's
  first part) and the practice picker's resistor default (line 75) are still 4.7 kilohms; practice mode is reachable
  from the Labs gallery's multimeter, not from the m1 lo2 lab (frozen `identify` preset).
- 6.11, **the cord test points.** `src/content/scenarios/fan.ts` `tp-plug` and `src/content/scenarios/flat-iron.ts`
  `tp-cord`: only `action` (now "Continuity on each cord conductor, from its plug pin to its terminal inside, while
  you flex the cord.") and the `'*'` reading (0.3 and 0.4 ohm "on each conductor, meter beeps steadily while flexed",
  the figures the m3 and m4 examples use) changed; `id`, position, `implicates` and the `cord` reading are as they
  were. **Proof:** new `tests/scenario-scores.test.ts` pins, as literals taken before the change (and equal to
  `master`, whose scenarios this branch had not touched), every scenario's `actualFault`, fault ids, test point ids in
  order, `implicates`, every fault reading and `requiredTests`, plus a SHA-256 over `scoreDiagnosis` for all 8
  scenarios x every ordered sequence of distinct test points (empty included) x every named fault (11670 rows); it
  also fails on any action reading "across the plug pins" (red first on fan and flat-iron, 2 of 18). Mutations, each
  restored and `cmp` clean: fan `tp-fuse` implicates moved (pin and digest failed), fan `actualFault` changed (both),
  fan `cord` reading changed (pin), `PENALTY` 0.15 to 0.1 in the frozen `diagnose.ts` (digest); fan `tp-plug`
  implicates moved to `switch` failed the pin only, correctly, since it moves no score (`requiredTests` stays 3). The
  existing scenario suites (`diagnose`, `activities`, `service`, `registry`, `labs-gallery`) pass. Browser: both labs
  show the new action and reading; the fan lab run plug inward (cord, switch, fuse, then "Open thermal fuse") said
  "Correct, after 3 tests".
- 6.11, **every other scenario's readings, read the same way.** No other test point teaches a physically wrong or
  unsafe reading that a student would carry to the bench, so no other scenario changed. Recorded: fan `tp-cap` does not
  say to lift a lead (6.3s: accuracy, not a hazard); `amp` `tp-driver`'s healthy "6.4 ohm against a marked 8 ohm" is
  `b-m8-c2-b`'s case (6.8; text only, so changing it would move no score, but it is a post-test case, left for the
  teacher); `cctv`'s "Switch off the camera power supply" against Task 5's "switching off is not enough"; `tv`'s first
  safety line ("Three of the measurements below need the set switched on with the back off ... switch off again before
  you move them") and its live `tp-standby`, which the lesson does not take; `fas-zone`'s unshown `tp-first` reading for
  a missing resistor (below). `lamp` and `motor-control` agree with their lessons.
- 6.11, **m6's panel watch** (6.7s): lo2 r2 step 6 now carries m7 r2 step 1's rule word for word (someone the teacher
  names stays at the panel until the sounders are restored and treats an alarm nobody made on purpose as a real
  fire); steps 7 and 8 name that person, and the first summary line says it. Traced and recorded as an addendum in
  `docs/redesign/safety-reads/m6.md`. Prose unchanged (steps and summary are not prose).
- 6.11, **the outline "0 of 4" (6.9 part 1's note, checked): not a defect.** In m3 lo2 I ran the fan lab to a correct
  diagnosis and checked the practice quiz: the section stayed "0 of 4" because, by 4.3 and 4.4's design, a lab counts
  only after "Mark lab as done" and a quiz only after "Go to next item" following "Check answers" (a quiz checked and
  then left, or reloaded, is not complete). Pressing "Mark lab as done" moved it to "1 of 4" at once, and "Go to next
  item" after the quiz to "2 of 4" on the next screen, both without a reload. Whether a checked quiz should count by
  itself is a design question for 7.3, not a refresh bug.
- 6.11, browser check (epas-dev, light; JS reads of the live DOM, clicks real except the setup pre-tests of m4, m6,
  m7 and m9, which a script answered through the page's own radios and Submit). **390 x 844:** cleared storage; the
  deep link `#/m/m3/lo/lo2/lab1` went to consent, declined; the lab was locked ("This opens after the pre-test") until
  the m3 pre-test was sat; fan and flat-iron labs as above; Free look as above; m6 lo2 r2 (twelve list items, steps 6
  to 8 carrying the watch), m7 lo1 r1, m9 lo3 r1 and m4 lo3 r2 each render one `h1` and the renamed `h2`, a safety
  note, `scrollWidth` 390. **1280 x 800:** the same four readings at article 656 with the outline beside them, the fan
  lab item 925 with an 845 frame, `scrollWidth` 1265 (the scrollbar) everywhere. Console: only the dev server's
  WebSocket noise. Design checklist (section 14): Phase 6 changed content, not a screen; nothing in this task touched
  layout, so it was not rerun.
- 6.11 checks: `npm test` 1393 of 1393 (1370 plus 18 scenario, 2 Free look and 3 fixtures), `npx tsc -b` clean,
  `tests/content-freeze.test.ts` untouched and passing.
- **For the teacher** (collected from the Phase 6 safety reads and this review; none of these was changed, because
  each is a scoring decision, a frozen task sheet, or a choice about what students do live):
  1. **`fas-zone` scoring (m7 lab, 6.7s).** The scenario scores naming "wiring" after two OL readings as correct, but by
     the lesson's own note and `m7-lo1-q3` an OL zone is either a broken wire or a missing end of line resistor until
     the last device is measured; its unshown `tp-first` reading for a missing resistor ("6.8 kilohm") is physically
     wrong. Fixing it rescores the scenario.
  2. **The 0.85 on the zone lab (6.7s).** A student who works in Task 6's order (bases, panel, first junction) scores
     0.85 against `requiredTests` 2: one test beyond the outward sweep. A deflation, not an exploit.
  3. **Task 4 step 5** says "The unit is open for this one reading and for nothing else", while the lesson,
     `m4-lo4-q1`/`-q3` and the lamp lab need a second live reading at the jack (6.4s).
  4. **Task 5** says "Treat the supply as mains until you have proved otherwise", a conditional m5's lesson dropped
     (6.4s, 6.5s); and the `cctv` scenario's "Switch off the camera power supply" against Task 5's "switching off is
     not enough" (6.5s).
  5. **Task 8** steps 4 and 9 have the control supply actuator gap m9 lo4 and lo6 now close, and its step 6 has no
     bench voltage limit (6.9s).
  6. **A missing fuse in the m2 build** (6.2s, `docs/redesign/safety-reads/m2.md` section 9): the lo4 r2 assembly
     steps never fit a mains fuse, though its safety block names "the fuse" as off limits. Which parts the kit has is
     the teacher's to decide; a mains build should be fused.
  7. **Proving the meter on a known live source** before and after a prove dead test is taught by no module (6.9s);
     adding it would add student live work, so it is the teacher's call.
  8. **The lamp lab** can be passed at full marks after one test by a student who reads lo3 r1's "runs briefly has a
     storage problem" (6.4s; frozen scoring, as on `master`).
  9. **`amp`'s healthy driver reading** is `b-m8-c2-b`'s exact case (8 ohms marked, 6.4 read), shown to any student
     who runs the driver test (6.8).
  10. **The `tv` scenario's safety line** permits three live measurements with the back off and says "switch off again
     before you move them", where the lesson takes one, at teacher-marked points (6.9).
  11. **`m2-lo4-q2` and `b-m2-c3-b` are near duplicates** in frozen items: the formative rationale shows the post-test
     key's idea (6.2s).
  12. **A 24 V AC camera** reads near zero on DC volts; m5, its bank and its lab are all 12 V DC (6.5s).
  13. **The Free look part's practice twin:** `FIRST_SPEC` in `MeterLab.tsx` is still 4.7 kilohms (this review).
- 2026-11-25, task 7.1 (Sonnet 5.5): **deleted** `src/ui/board/Tape.tsx` (nothing imported it), `LegacyPage` from `Shell.tsx`, `outcomeItems` from `course.ts` (inlined to `o.items` in `course.ts`, `labsGallery.ts`, `Player.tsx` and the tests that called it; its describe in `tests/course.test.ts` went, and its two outcome-outline tests were kept under `moduleOutline: outcome items`), the `@fontsource/barlow-condensed` package (`npm uninstall`), and from `src/index.css` the `.tape`/`.tape-heading*`, `.rack`/`.rack--labs`, `.lesson-layout`/`.lesson-main`/`.lesson-rail`, `.nav-link` and `.wrap` rules. `.board`, `.lamp` and the board keyframes were already gone (3.5). **Kept:** `.slot` (`Quiz.tsx`'s order item uses `li.slot` and `.order .chosen li.slot`), and the tokens `--tape`, `--tape-ink`, `--lamp`, which `tests/tokens.test.ts` pins as legacy aliases. New guard in `tests/tokens.test.ts`: the CSS carries none of the deleted class names (mutation-checked by appending `.rack`; red, then removed; the regex uses `String.raw` because a plain template literal ate the backslashes). `npm test` 1392 of 1392, `npx tsc -b` clean, `verify:offline` passed (22 files, 9 fonts). Browser (epas-dev, 390 and 1280 px): all 19 lab routes under `#/labs/` (multimeter, psu, workbench, pcb, the 8 fault labs, the 7 parts/signal/board activities) rendered their h1 and content with no horizontal overflow and no page errors; the emulated 390 px screenshot comes back cropped, so overflow was measured by JS. No test other than the above changed.
- 2026-11-25, task 7.2 (Sonnet 5.5): documents only, no code. **`docs/DESIGN.md` is replaced** by `docs/redesign/design-system.md` (sections 1 to 12 and 14 as they are, with a new header saying it supersedes the Shadow Board record; `design-system.md` stays beside the plan and mockups as the design record, and the mockup paths in DESIGN.md now say `docs/redesign/mockups/`). **Section 13 is rewritten as the three labs, carried over from the old sections 10 to 12** with the edits the old section 13 listed (ordinary app surface for "ordinary Shadow Board", the dark copper dropped, the `.pcb` table, "plate yellow" kept) and three more that 4.3 and 1.2 made true: the Workbench scene reads its colours from the canvas's parent and its ground is `--surface-2`, so nothing is "re-read on a scheme change", and `.wb-chip` shares `.chip`'s values. The "Not canonized" note is carried over unchanged. **`PRODUCT.md`:** the safety constraint now says every rewritten procedure had a recorded safety read and the app declares no review status; the WebGL exception names both 3D labs. **`RESEARCH-CONTEXT.md`** (kept ASCII, as it was): item 7 rewritten (banner and flag gone, the nine safety reads, the teacher's own reading of the frozen task sheets still named, a fill-in for its date); a new version-history row for the redesign that says what changed and what the freeze holds; the lesson, outcome and quiz wording, the `lessons_completed` note, the test count (1,393 across 68 files), the accessibility and visual design bullets. **`STATUS.md`** and **`CARRY-FORWARD.md`**: STATUS says the work is on `redesign/coursera`, unmerged and unpushed, and strikes the two `teacherReviewed` items; CARRY-FORWARD marks its three `teacherReviewed` and banner entries resolved (not deleted) and gains a "From the course redesign" section holding the thirteen questions the safety reads and the Phase 6 review left to the teacher, the open design points (translucent bars on a phone, the lab frame's "saved on this device" line, a checked quiz not counting by itself, 200 percent text at 320 px, the flat iron hotspot strip) and the known edges. **`CLAUDE.md`**: the engine table gains `course.ts`, `chrome.ts`, `progress.ts`, `teacher.ts` and `labsGallery.ts`, loses `board.ts`, and the `store.ts` and `export.ts` rows mention `itemsDone`; the content-model paragraph describes `items` (readings, labs) and the diagrams registry and drops lessons and the `interactive` block; the styling paragraph describes Warm Paper, `src/ui/kit/` and `tests/tokens.test.ts`; "The UI is deliberately not unit-tested" now says screens are mostly not and that rules in the wiring are tested through the real route table; persistence says non-JSON data is salvaged and names the storage guard; routing names the course routes and the player's keying and lock; the assessment layer gains the test's three states and the pre-test lock; the authoring rules gain `lessons.md` rules 8 to 11 and the safety read; the consent paragraph names the engines that now hold the screens' glue; the guard list drops "Twenty-three" and adds the content freeze, the course guard, scenario scores, the store guards, the shell gate and the route-table suites; the reference list points at the Warm Paper `DESIGN.md` and `docs/redesign/`. No rule was removed or weakened.
- 7.2, **decisions.** (1) `lessons.md` rules 5, 6 and 3 to 4 were already in CLAUDE.md in other words, so only rules 8 to 11 and the safety read were added, as the task said. (2) The old `docs/DESIGN.md` is not kept anywhere but git history. (3) I did not put the teacher's questions into PRODUCT.md or STATUS.md beyond a pointer; CARRY-FORWARD is where they live. (4) CLAUDE.md says the content freeze's history must be the commit that wrote it; that is what 7.3 checks. (5) I could not tell whether `design-system.md` section 6's "five bars" text still matches the shipped bars (3.1 and 4.1 built four chrome bars and the update bar); it is carried over unchanged for 7.3's design read. No em or en dash was written into any document touched.
- 7.2 checks: `npm test` 1393 of 1393 (68 files), `npx tsc -b` clean (no code changed). No browser check (the task has none).
- 2026-11-25, task 7.3 (Opus 5.5), the final review. Wrote none of the redesign. **Read:** the whole `master...redesign/coursera`
  diff by area (80 commits, 185 files: 73 under `src/`, the rest tests and documents), with the research layer read line by
  line: `Assessment.tsx`'s submit (one `newRunId`, the `written` ref, `recordAttempt` per bank item in bank order, `gradeForm`,
  `competencyGains` for the post-test only), `Quiz.tsx` (the key reaches a class only after submit: `optionClass` returns
  `option` for every row before it), `store.ts` (the `itemsDone` readers are own-key and all or nothing; `salvage` now covers a
  payload that is not JSON), `export.ts` (the one approved `dropCheckMarks`), the consent gate in `Shell.tsx` (before any
  route renders; `OPEN` is exact paths), the player's lock in `Player.tsx` (the locked branch mounts no `ItemBody`), and every
  edit under `src/interactives/` (6.11's `FREE_SAMPLE`, the two `Scene3D` theme reads from the canvas's parent, the
  Workbench's `teacherReviewed` callout removed) and `src/content/scenarios/` (6.11's two cord test points). `diagnose.ts`,
  `merge.ts`, `assess.ts`, `quiz.ts` and `src/content/bank/` are byte-identical to `master`.
- 7.3, **freeze history:** `git log --follow --oneline tests/content-freeze.test.ts` shows `342cbd8 0.1: content freeze test`
  only. The test passes untouched.
- 7.3, **exploit-family hunt for an eleventh member, on the new surfaces.** (1) The test and quiz DOM before submit: no
  `value`, `data-` or class on any option that depends on the key (read live at 390: attributes in `main` are `class`,
  `tabindex`, `type`, `name`, `disabled`; every option `label.option`). (2) Every bank item's numbers with units against its
  module's readings (a throwaway scan, deleted): one hit, `1 kilohm`, a distractor of `b-m1-c2-b` used in m1 for an unrelated
  meter reading, not the case and not the key; the item's own bands (brown black orange) appear in no reading. (3) The m1
  diagram's bands (brown green yellow gold, 150 kilohms) are in no quiz or bank item. (4) The practice quiz answered blind
  (first option, pool's first step each time) scored 0 of 3 on m5 lo1: the drawn pool order is not the key. (5) Titles,
  section names, learn lines, briefs, headings: 6.11's by-hand hunt and the guard stand; nothing was added after it but 7.1's
  deletions. **No eleventh member found.** One research-validity point, not new, recorded in `CARRY-FORWARD.md` for the
  teacher: a post-test can be sat again and every sitting shows "You answered k of n correctly", so with two or three items a
  form the key can be found by retaking; it is `master`'s behaviour and `test-runner.md` forbade changing the retake path.
- 7.3, **"five bars" (7.2's question), settled:** the shipped CSS blurs exactly five bars, `.topbar`, `.tabbar`, `.playerbar`,
  `.testbar` and `.nextbar`, which are the five section 6 names. The update bar is solid (`--surface`, `--shadow-2`, 5.6). The
  text was right; a sentence saying so was added to section 6 of both `design-system.md` and `docs/DESIGN.md`, and
  `CARRY-FORWARD.md`'s bar list (which had left out the test bar) now names all five.
- 7.3, **found and recorded, not changed:** a done quiz opened again shows two near-black primaries ("Check answers" and the
  bar's "Go to next item"), and so does a marked lab whose simulation has its own primary ("Check the path"). That is what
  `design-system.md` 7.5's table says ("Lab, marked" and "Item done" give the bar a primary) and what
  `tests/player-view.test.ts` pins, so it was left and recorded under "Known edges" in `CARRY-FORWARD.md`, with the one-line
  fix.
- 7.3, browser check (epas-dev, light; JS reads of the live DOM, real clicks unless said). **390 x 844:** cleared storage;
  deep link `#/m/m5/lo/lo1` went to `#/consent`; "I agree to take part" by click; the deep link then redirected to
  `lo1/r1` and showed the lock card and nothing of the reading; `lo1/quiz` locked with no radio; `/test/post` showed "Take the
  pre-test first"; `lo1/constructor` and `m5/task/t1` (a task of another module) gave "Not found". Module page: one `h1`, one
  primary "Start the pre-test". Pre-test by click: Before card, Start, two picks, Submit: "You answered 2 of 2 correctly.",
  two `pretest` attempts under one `runId`, no option, radio or feedback class left. "Start the first lesson", two readings by
  "Go to next item" (each marked once in `itemsDone`), the ordering lab, "Mark lab as done" (focus moved to the new "Go to next
  item"), the quiz (answers by script, "Check answers" by click): one formative run of three, focus on the score line, outcome
  not completed until the bar's "Go to next item", which completed `lo1` and wrote no attempt. The fault lab in Service Mode,
  Home, Labs (19 cards), Progress (no score shown anywhere), Evaluate, Teacher, a bench task, not-found: `scrollWidth` 390 on
  every one. The bundle from `toBundle` in the page holds no `itemsDone`. **1280 x 800:** Home, the module page, a reading
  (article 656, outline 340), a lab (925), the quiz, the post-test, Labs, the multimeter and PCB lab pages, Progress, Evaluate,
  Teacher, Consent and a bench task: no sideways scroll (`scrollWidth` equals `clientWidth`). Console: only the dev server's
  WebSocket noise. Design checklist (section 14): no screen changed after 6.11, so it was not rerun beyond the primary count
  above.
- 7.3, **release file:** `npm run build:file` wrote `release/EPAS-Grade-12.html` (1956 KB). Not opened from the file system
  (the built-in browser cannot open `file://`); checked as 5.6 did: two inline scripts, the only `<link>` an inline `data:`
  icon, no `src` outside the bundled code, no `serviceWorker.register`, and no em or en dash anywhere in the file.
- 7.3, **not done, owed to the teacher:** `docs/OFFLINE-CHECK.md` on a real phone, the translucent-bar scroll check on the
  oldest Android phone, a full Test the parts run inside the player on a phone and full screen on a phone with a notch (no
  phone in this session). The thirteen questions of 6.11's "For the teacher" list are all in `CARRY-FORWARD.md` under "From
  the course redesign", with the lab frame's saved line, the checked quiz, 200 percent text at 320 px and the iron strip;
  none was acted on. Pushing `master` (it redeploys the live site, and must happen before the first class sits a pre-test)
  and raising `versionCode` before an Android release are the teacher's.
- 7.3 checks on `redesign/coursera`: `npm test` 1393 of 1393 (68 files), `npx tsc -b` clean, `npm run verify:offline` passed
  (22 emitted, 22 precached, 9 fonts), `npm run build:file` and `npm run build:apk` (web bundle and `cap sync`) succeeded;
  `cap sync` left only the two known line-ending-only `android/*.gradle` changes, not committed. `STATUS.md` now says the
  redesign is merged locally and not pushed. The merge into `master` and the checks on `master` follow this commit; their
  results are in the 7.3 report.
