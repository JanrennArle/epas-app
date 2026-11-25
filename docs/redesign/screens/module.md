# Screen spec: Module page (`/m/:moduleId`)

Mockup: `mockups/module.html`. Restyles `src/routes/ModuleOverview.tsx`.

## Purpose

The table of contents of one module: what it covers, every item in order with its state, and the way
back in.

## Layout

A statement beside an index, the same grammar as Home. One column below 1024 px, two from 1024 px with
the left one sticky.

1. **Statement** (left): the "All modules" quiet back link, the `h1` module title, "Module n • Week n"
   under it, the scale at its large size and "d of t items done • about m min left".
2. **Lead card** (left, under the statement): the next item's title with "Next • type • size" under it
   and the primary "Continue" button. It holds nothing else.
3. **Sections** (right): one index per section. Heading row: the section name, with "d of t" at the
   right. Rows: the same item rows the side outline uses (`design-system.md` 7.3 and 7.6); the current
   item's row is raised on white. For an outcome, a foot under the rows: "Competency: <Budget of Work
   wording>", quoted character for character from `module.competencies`.
4. **This module prepares you for** (right, last): bench tasks that list this module but appear in a
   later one (R17), as index rows linking to `/tasks/:taskId`. Omitted when there are none.

## Data it reads

The module, `moduleOutline`, `moduleProgress`, item states, `tasks` (for the last section and for
"prepares you for"). The competency under each outcome is matched by the outcome's own `title` against
`competencies`; where no exact match exists the line is omitted rather than guessed.

## States

| State | What shows |
|---|---|
| Not started | Every tick short, "0 of t items done". Next box: the pre-test. Primary "Start the pre-test". Every reading, lab and quiz row is locked with "Opens after the pre-test"; the post-test row is locked; bench task rows are open |
| In progress | As the mockup. Primary "Continue" |
| Pre-test done, nothing else | Primary "Start the first lesson" |
| All counted items done | Every tick long in `--pass`, "Complete" with a check. Primary becomes secondary "Review the module"; no primary on the page |
| Post-test opened with items unfinished | Not this screen: the warning lives on the test intro (`test-runner.md`) |
| Unknown `moduleId` | The shell's not-found card |
| Unreviewed module | Removed (R6). No warning exists |
| Consent not yet given, offline | As the shell |

## Interactions

- A row navigates to its item. A locked row is not a link; it is announced as unavailable with its
  reason.
- Sections are always open on this page. Only the side outline collapses them.
- The order of rows is the outline's order and is never sorted by state.

## Done when

- [ ] The page renders from `moduleOutline` only. It contains no list of its own.
- [ ] `tests/course.test.ts` covers the lock rule and the task placement rule this page shows.
- [ ] The `teacherReviewed` warning and its copy are gone from this file.
- [ ] Competency lines are compared to `module.competencies` in `tests/course-content.test.ts`.
- [ ] Browser, `epas-dev`: on fresh data every lesson row of Module 1 is locked and says why; after
      submitting the pre-test they open without a reload. Module 2 shows Tasks 1 and 2 in "Finish the
      module"; Module 1 shows them under "prepares you for". Checked at 390 px and 1280 px.
