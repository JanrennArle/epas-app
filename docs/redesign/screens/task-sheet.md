# Screen spec: Task sheet (`/tasks/:taskId` and `/m/:moduleId/task/:taskId`), restyles `src/routes/TaskSheet.tsx`

Behaviour is kept. The screen is restyled to `design-system.md` and gains only what is listed here.
No mockup was drawn for it: it is built from the same cards, buttons, option rows and callouts as the
mocked screens. Shared states (consent gate, offline, update prompt) are in `shell.md`.

**Purpose.** One Budget of Work performance task: the brief, the safety notes, the steps to tick, the
rubric, the student's notes. Done at the bench, marked by the teacher.

**Layout.** Meta "Bench task • Individual" or "Group", `h1` title, the brief as a quoted block marked
"From the Budget of Work", `callout--safety` for the `safety` lines, the steps as 52px checkbox rows, the
rubric as a table, the notes field, the lab link where `lab` is set (a secondary button), and a
secondary "I have done this task" button that records the item as done (shown, not counted, R18).

**What must not change.** The brief text, the rubric, `taskProgress` and `setTaskProgress`, and the
param handling that `tests/task-sheet.test.tsx` guards.

**Done when.**
- [ ] `tests/tasks.test.ts` and `tests/task-sheet.test.tsx` pass unchanged; the latter is extended to the
      new player route.
- [ ] Browser: open Task 1 from Module 2's outline and from `#/tasks/t1`; tick two steps in one and see
      them in the other; switch to Task 2 in the same session and see Task 2's own ticks.
