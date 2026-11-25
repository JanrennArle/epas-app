# Screen spec: Progress (`/progress`), restyles `src/routes/Progress.tsx`

Behaviour is kept. The screen is restyled to `design-system.md` and gains only what is listed here.
No mockup was drawn for it: it is built from the same cards, buttons, option rows and callouts as the
mocked screens. Shared states (consent gate, offline, update prompt) are in `shell.md`.

**Purpose.** The student's own record, and the export of their data file.

**Layout.** `h1` "Your progress". Then, in order:

1. A card with the student code in `--font-mono` and the consent answer as recorded.
2. **Modules**: an index with one numbered row per module, its scale and "d of t items done", the pre-test and post-test
   state ("Done" or "Not taken"), all from `moduleProgress`. Whatever score or gain figures the screen
   shows today stay, computed by the same functions.
3. **Your data file**: today's export section unchanged in behaviour (file name `epas-<code>.json`, the
   same bundle), with the screen's one primary button.
4. **Evaluate the app** card (R15): one line on what the survey is, and a secondary button "Open the
   survey" to `/evaluate`. Shows "Answered" with a check once `surveyAnswers()` is complete.
5. A quiet text link "Teacher" to `/teacher`, and whatever reset control exists today, unchanged.

**States.** Nothing recorded: every row "Not started", export still available as today. In study or not
in study: shown as today; the export rule is `merge.ts`'s and is not touched. Offline: identical.

**Done when.**
- [ ] `tests/export.test.ts` and `tests/merge.test.ts` pass unchanged.
- [ ] New assertion in `tests/export.test.ts`: a store with `itemsDone` set produces a bundle and a CSV
      row identical to the same store without it.
- [ ] Browser, `epas-dev`: export a file before and after the restyle from the same stored state (copy
      the `epas.v1` value across); the two files are byte-identical apart from any timestamp the export
      already writes.
