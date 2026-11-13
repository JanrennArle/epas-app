# Screen spec: Home (`/`)

Mockup: `mockups/home.html`. Replaces `src/routes/ModuleMap.tsx`.

## Purpose

Answer "what do I do now?" in one glance, then show the whole course and how far along it is.

## Layout

1. Page head: the label "Grade 12 • Electronics Products Assembly and Servicing" and the `h1`.
2. **Lead card** (`.card.lead`): the label "Week n • Module n", the module title, a thin progress bar
   with "d of t items done • about m min left" under it, then, above a hairline, the "Up next" label
   (type and size) and title on the left and the screen's one primary button on the right.
3. **All modules**: one grouped list (`.group`) of nine rows in course order, one column at every
   width. Each row: the module icon drawn plainly, "Module n • Week n", the title, and either a thin
   bar with "d of t items done", "Not started", or "Complete"; then a chevron.

## Data it reads

`modules` (content), `moduleOutline` and `moduleProgress` from `src/lib/course.ts`, `continueTarget` from
the same engine, and the store facts those need (`hasTaken`, `completedOutcomes`, `itemsDone`).

## States

| State | What shows |
|---|---|
| First run (nothing recorded) | `h1` "Start your course". Continue card for Module 1: "Not started", Next box "Pre-test • Test • 3 questions", primary "Start" |
| In progress | `h1` "Pick up where you left off". Continue card for the first module that is started and not complete; primary "Continue" goes to that module's first item that is not done |
| Current module's next item is locked | The Next box names the pre-test; primary "Take the pre-test" |
| Between modules (one complete, next not started) | Continue card for the next module: "Not started", primary "Start" |
| Everything complete | `h1` "Course complete". The card says "All 9 modules complete" with a green check; primary "Evaluate the app" to `/evaluate` if the survey is unanswered, otherwise "See your progress" |
| Module row: not started | "Not started", no bar |
| Module row: in progress | bar and "d of t items done" |
| Module row: complete | "Complete" in `--pass` with a check, bar full in `--pass` |
| Consent not yet given | Never reached; the shell redirects |
| Offline | Identical |

There is no "unreviewed" state (R6).

## Interactions

- The primary button and the Continue card's Next box both go to the target item.
- A module row goes to `/m/:moduleId`. Rows are never locked.
- No opening animation.

## Done when

- [ ] `continueTarget` has engine tests for all five page states above, written before the screen.
- [ ] Exactly one `.btn--primary` in the DOM in every state.
- [ ] Progress words and `aria-valuenow` agree with the bar in every row.
- [ ] `src/routes/ModuleMap.tsx`, `src/ui/board/ToolBoard.tsx` and the board CSS are deleted, and nothing
      imports them.
- [ ] Browser, `epas-dev`: fresh data shows "Start your course" and Start opens the Module 1 pre-test
      intro. After a pre-test and one reading, Home shows 2 items done and Continue opens the next item.
      Checked at 390 px (no sideways scroll, tab bar does not cover the last row) and 1280 px.
