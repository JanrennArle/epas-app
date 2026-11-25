# product.md: the redesigned EPAS app in one page

Written 2026-11-13 by the planner. Decisions are numbered in `decisions.md` (R1 onward) and cited here.
This file says **what** the app becomes. `design-system.md` says how it looks, `lessons.md` how it
teaches, `data.md` what changes in the data, `screens/` what each screen does, `plan.md` how it is built.

## 1. The idea

The app becomes a **course player**, like a Coursera course, in a light theme. A student always knows
three things: where they are in the module, how long the next thing takes, and what to press to move on.
The pegboard world is retired (R9). The simulations, the tests, the scoring and the export are untouched.

## 2. Course structure

```
Course (one course: EPAS Grade 12)
  Module (9, one per Budget of Work week or pair of weeks)
    Section "Get started"
      Pre-test                 Test, form A, one item per competency
    Section per learning outcome (28 in all; 2 to 6 per module)
      Reading (1 to 3)         Reading, 3 to 7 min each
      Lab (0 to 2)             Lab, a simulation as its own item
      Practice quiz (1)        Practice quiz, the outcome's formative items
    Section "Finish the module"
      Bench task (0 to 2)      a performance task sheet, done at the bench
      Post-test                Test, form B
```

- **An item** is the unit of navigation and of progress. Item types: `Reading`, `Lab`, `Practice quiz`,
  `Pre-test`, `Post-test`, `Bench task`. Every item shows its type and its size in the outline:
  "Reading • 5 min", "Lab • 15 min", "Practice quiz • 3 questions", "Test • 3 questions",
  "Bench task • Individual".
- **A section** carries the outcome's short student-facing name (new field `name`, see `data.md`). The
  Budget of Work wording stays in the data and is shown on the module page as the competency.
- **A bench task appears in the last module of its `modules` list** (R17), when its preparation is
  complete: Tasks 1 and 2 in Module 2, Tasks 3 and 4 in Module 4, Task 5 in Module 5, Task 6 in Module 7,
  Tasks 7 and 8 in Module 9. Earlier modules name the task under "This module prepares you for".

## 3. Navigation

**Three tabs: Learn, Labs, Progress** (R15). A bottom tab bar on phones, top tabs from 768 px.

| Tab | Route | What is there |
|---|---|---|
| Learn | `/` | Home: one "continue" card for the current module, then the nine modules with their progress |
| Labs | `/labs` | The gallery of every simulation, each openable on its own |
| Progress | `/progress` | The student's progress, their data file export, and the "Evaluate the app" card |

Evaluate leaves the tab row and becomes a card on Progress (R15). Teacher stays a quiet text link at the
foot of Progress. Consent stays a gate in `Shell`.

**The side outline.** Inside a module, every item opens in the **player**: the module's outline on the
left, the item on the right, a "Go to next item" button at the bottom. The outline lists every section
and item with its state (done, current, to do, locked). From 1024 px it is pinned open and can be closed
with its X. Below 1024 px it is a drawer opened by the Outline button in the player's top bar (R13).

**Routes** (hash router, `base: './'`, unchanged rules):

| Route | Screen | Status |
|---|---|---|
| `/` | Home | replaces the module map |
| `/m/:moduleId` | Module page | restyled, now the full outline |
| `/m/:moduleId/lo/:outcomeId/:itemId` | Player: Reading, Lab or Practice quiz (`itemId` is `quiz` for the quiz) | new |
| `/m/:moduleId/lo/:outcomeId` | Redirects to the outcome's first item that is not done | kept as a redirect |
| `/m/:moduleId/test/:phase` | Player in test mode | **path unchanged** (`src/lib/updates.ts` matches it) |
| `/m/:moduleId/task/:taskId` | Player: bench task sheet | new |
| `/tasks/:taskId` | Bench task sheet, standalone | kept |
| `/labs`, `/labs/:labId` | Labs gallery, lab full screen | paths unchanged |
| `/progress`, `/evaluate`, `/teacher`, `/consent` | as now | paths unchanged |

## 4. Progress

**Progress is items done out of items that count.** Readings, labs, practice quizzes and the two tests
count. Bench tasks show a state but do not count, because the teacher marks them at the bench (R18).

| Item | Done when |
|---|---|
| Pre-test, Post-test | a recorded run exists (`hasTaken`), derived from existing data |
| Practice quiz | the outcome is in `completedOutcomes`, exactly as today |
| Reading | the student presses "Go to next item" (or "Mark as done") at its end |
| Lab | the student presses "Mark lab as done" after opening it |
| Bench task | the student presses "I have done this task" on the sheet (shown, not counted) |

Progress is shown in four places, always as a bar **and** words ("6 of 10 items done"):
the Home continue card, each module row on Home, the head of the module page and the top of the outline.
A finished module shows a green check and "Complete". There are no streaks, no daily goal, no points and
no celebration animation (R14). Pace is the teacher's: the card names the Budget of Work week.

**Locks** (R12). A module's readings, labs and practice quizzes are locked until its pre-test is
submitted. The post-test is locked until the pre-test is submitted, and warns (does not block) when items
are unfinished. Nothing locks one module behind another. Bench tasks and the Labs gallery are never
locked. An item that is already done is never locked, so data from the current app keeps working.
Item progress is a convenience for the student. It is **not** research data and is not exported (R21).

## 5. What happens to each current screen

| Current screen | Verdict | Becomes |
|---|---|---|
| Module map (`/`) | **Cut**, replaced | Home. The tool board, lamp and opening animation are deleted |
| Module overview | **Restyled and merged** | Module page: header, progress, competencies, the outline full width |
| Lesson reader | **Replaced** | The player. One outcome is no longer one scroll; each reading, lab and quiz is its own item |
| Assessment | **Restyled only** | Same component logic inside the player's test mode. No feedback, as now |
| Task sheet | **Restyled** | Same sheet, reachable as a player item and standalone |
| Labs gallery | **Restyled** | Same derived gallery, new cards and filter chips |
| Lab full screen | **Restyled frame only** | Same simulation, new frame |
| Progress | **Restyled and extended** | Adds per-module item progress and the Evaluate card |
| Evaluate | **Restyled, moved** | Same 20 items, reached from Progress |
| Teacher | **Restyled only** | Same merge and CSV |
| Consent | **Restyled only** | Same gate, same wording, same per-student rule |
| "Unreviewed by your teacher" warning | **Cut** (R6) | Removed from the module page and from the 3D Workbench, with the `teacherReviewed` field |

## 6. What does not change

Stated plainly, because a builder who changes any of these has broken the research or the bench:

- **The simulations' insides.** Multimeter, Workbench, PCB layout, power supply, Service Mode and the
  three light activities keep their code, their scoring and their evidence. Only the frame around a
  simulation changes. The one permitted edit inside a simulation is deleting the Workbench's
  `teacherReviewed` warning (R6). The `.instrument` and `.service` scopes stay dark (R8).
- **The test bank.** All 56 items, byte for byte. No rationale, no feedback, and the quiz component is
  never reused for a test.
- **The 84 formative items.** Ids, competency strings, stems, options, keys and rationales stay
  byte-identical through the lesson rewrite (R20).
- **Scoring.** `quiz.ts`, `assess.ts`, `activity.ts`, `bench.ts`, `diagnose.ts` (frozen) and every other
  engine in the `CLAUDE.md` table.
- **Export.** The 141 columns, the codebook, the bundle and `merge.ts`. Item progress is never exported.
- **Consent.** The gate in `Shell`, the screen's promise and the per-student rule in `merge.ts`.
- **Storage.** `schemaVersion` stays 1. New data is additive and optional (`data.md`).
- **Offline.** Three builds, everything precached, nothing fetched, the update prompt never interrupts a
  test.
- **Curriculum.** Competency strings and task briefs are the Budget of Work's, character for character.
