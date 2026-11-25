# Screen spec: Home (`/`)

Mockup: `mockups/home.html`. Replaces `src/routes/ModuleMap.tsx`.

## Purpose

Answer "what do I do now?" in one glance, then show the whole course and how far along it is.

## Layout

A statement beside an index (`design-system.md` section 4 and 7.6). One column below 1024 px, two
columns from 1024 px with the left one sticky.

1. **Statement** (left): the `h1` in the display size, then one quiet line under it: "Grade 12
   Electronics Products Assembly and Servicing." Nothing sits above the `h1`.
2. **Lead card** (left, under the statement): the module title, "Module n • Week n" under it, the scale
   at its large size, "d of t items done • about m min left", then, above a hairline, the next item's
   title with "Next • type • size" under it and the screen's one primary button with a forward arrow.
3. **Modules** (right): an index headed "Modules" with "n of 9 started" at the right. Nine numbered
   rows in course order: the module number large and light, the title, a meta line ("Week n • d of t
   items done", "Week n • t items • Not started" or "Week n • Complete"), and the module's scale at its
   small size. No icon per module. A chevron at the right.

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
| Module row: not started | "t items • Not started"; every tick short |
| Module row: in progress | "d of t items done"; done ticks long, the next item's tick blue |
| Module row: complete | "Complete" with a check in `--pass`; every tick long and `--pass` |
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
- [ ] The number of ticks in every scale equals that module's counted items, and the long ticks equal
      the items done. The lead card's `aria-valuenow` agrees with its words.
- [ ] At 1280 px the statement and lead card stay in view while the nine rows scroll.
- [ ] `src/routes/ModuleMap.tsx`, `src/ui/board/ToolBoard.tsx` and the board CSS are deleted, and nothing
      imports them.
- [ ] Browser, `epas-dev`: fresh data shows "Start your course" and Start opens the Module 1 pre-test
      intro. After a pre-test and one reading, Home shows 2 items done and Continue opens the next item.
      Checked at 390 px (no sideways scroll, tab bar does not cover the last row) and 1280 px.
