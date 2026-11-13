# Screen spec: the course player

Routes: `/m/:moduleId/lo/:outcomeId/:itemId` (Reading, Lab, Practice quiz) and
`/m/:moduleId/task/:taskId` (Bench task). Mockups: `mockups/player-reading.html`, `player-lab.html`,
`player-quiz.html`. Replaces `src/routes/LessonReader.tsx`. The test route shares the frame and is
specified in `test-runner.md`.

## Purpose

One item at a time, with the module's outline beside it and one obvious way forward.

## Layout

- **From 1024 px:** app top bar; under it a two-column grid: the outline (360px, pinned, closable) and
  the main column. The main column holds the item and ends with the sticky next-item bar.
- **Below 1024 px:** player top bar (Outline button, "Module n" and "d of t items done", close), the
  item full width, the next-item bar fixed at the bottom. The outline is a drawer.
- The item column is 720px wide for a Reading, a Practice quiz and a Bench task, and up to 1040px for a
  Lab.

Design: `design-system.md` 7.3 (outline), 7.4 (drawer), 7.5 (next-item bar), 7.8 to 7.10, 7.13.

## Data it reads

The route params; the module; `moduleOutline`, item states, `nextItem`, `prevItem` from
`src/lib/course.ts`; the store through `store.ts` only. The item to render is looked up from the params
**on every render**. Nothing is copied from a param into `useState`.

## The four item bodies

| Item | Body |
|---|---|
| Reading | Meta line, `h1`, the "What you'll learn" box (`learn`), the blocks in order through `BlockRenderer`, then "Key points" (`summary`). A legacy lesson (no `learn`, no `summary`) renders its blocks alone |
| Lab | Meta line, `h1`, the `brief`, the `.lab-frame` holding the simulation from `registry.ts` with the item's `simId` and `config` and the module's own `moduleId`, then the saved-on-this-device line |
| Practice quiz | Meta line, `h1`, the practice line, today's `Quiz` component restyled. Its `onFinish` still calls `markOutcomeComplete` |
| Bench task | Today's task sheet body restyled (`task-sheet.md`), plus an "I have done this task" secondary button |

## States

| State | Behaviour |
|---|---|
| Item to do | Renders. Outline row is current |
| Item done | Renders the same, re-readable. The next-item bar says "Go to next item" |
| Item locked (module pre-test not submitted, item not done) | The item body is replaced by a card: lock icon, "This opens after the pre-test", one primary button "Take the pre-test". Nothing of the item mounts, so a deep link cannot read a lesson or run a lab early |
| Unknown outcome or item id | The shell's not-found card, with a link to the module page |
| `/m/:moduleId/lo/:outcomeId` (no item) | Redirect (`replace`) to the outcome's first item that is not done, or its first item |
| Reading with a `diagram` whose id is missing | Cannot happen: the guard resolves every id |
| Lab, no WebGL, lost context, or chunk fails to load | The lab's own fallback (`SimpleView`, `FlatMeter`) inside the same frame. The player does nothing |
| Lab in full screen | The frame covers the viewport; `Escape` or "Exit full screen" returns. The simulation is never remounted |
| Quiz not submitted | The quiz's "Check answers" is the primary action; the bar offers quiet "Skip for now" |
| Quiz submitted | Feedback as today; the bar's primary is "Go to next item" |
| Last item of the module | Primary "Back to the module" |
| Next item locked | Primary "Take the pre-test first" |
| Outline hidden (1024 px and up) | Main column takes the full width; "Show outline" button at its top left |
| Drawer open (below 1024 px) | Modal, focus trapped, scrim, page does not scroll |
| First run, consent not yet given | The shell redirects before the player mounts |
| Offline | Identical |
| Update waiting | The update bar may appear here. A lost unsubmitted practice answer is acceptable, as today (`src/lib/updates.ts` says why) |

## Interactions

- **Changing item** (outline row, next, previous): the URL changes, the item body is replaced, the page
  scrolls to the top, focus moves to the new `h1`, the drawer closes. The item body is keyed by
  `moduleId/outcomeId/itemId` so React remounts it: no state of one item (quiz answers, a lab's run, a
  full-screen flag) can survive into another.
- **Next on a Reading** calls `markItemDone` then navigates. **Previous** only navigates.
- **"Mark lab as done"** calls `markItemDone` and turns into "Go to next item". It is available as soon
  as the lab item is open: a lab's success is recorded four different ways across the simulations
  (`CARRY-FORWARD.md`), so the player does not judge it.
- The outline's order and titles come from `moduleOutline` unchanged.

## Done when

- [ ] `tests/player.test.tsx` (new, modelled on `tests/task-sheet.test.tsx`): mount the player on one
      item, navigate the same mounted router to a second item, and assert the body, the `h1`, the
      current outline row and the quiz state are all the second item's. Mutation-checked by seeding the
      item from the param in a `useState` initialiser and watching it fail.
- [ ] Same suite: a locked item's route renders the lock card and none of the item's text; the lab
      component is not mounted.
- [ ] Same suite: pressing next on a reading records `itemsDone` for that key and no other store field
      changes.
- [ ] A lab item passes the simulation exactly the `simId`, `config` and `moduleId` the old
      `interactive` block passed (held by the pinned list in `tests/content-freeze.test.ts`).
- [ ] Drawer: focus trap, `Escape`, focus return, scroll lock.
- [ ] Browser, `epas-dev`, 390 px and 1280 px: read `m1/lo3/r2` to the end and press next; the row gets
      its check and the lab opens. Run the multimeter lab, go full screen and back without losing the
      run. Submit the quiz; the outcome shows complete on the module page. Open the drawer, tab through
      it, close with `Escape`. In DevTools disable WebGL and reopen the lab: the flat meter appears in
      the frame.
