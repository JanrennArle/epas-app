# Screen spec: the pre-test and post-test (`/m/:moduleId/test/:phase`)

Mockup: `mockups/test.html` (three states). Restyles `src/routes/Assessment.tsx`. **The path does not
change**, because `src/lib/updates.ts` silences the update prompt by matching it.

## Purpose

Measure. The pre-test (form A) before the lessons, the post-test (form B) after. This is the research
instrument, so this screen changes its clothes and nothing else.

## What must not change

- The items shown, their order logic, the grading, `recordAttempt`, `newRunId`, one sitting is one run,
  the retake rule (`hasTaken`), and the score line shown after submit. Read `Assessment.tsx` before
  touching it and keep every branch.
- **No feedback.** No rationale, no right or wrong marks, no review of answers, before or after submit.
- **`Quiz.tsx` is not used here** and no quiz feedback class appears in this component.
- All questions on one page with one Submit, as today. The whole sitting stays in React state until
  submit, as today.

## Layout

| State | Chrome | Body |
|---|---|---|
| Before | App mode | Back link to the module, `h1` "Module n pre-test", the meta line "Test • n questions" under it, a card of three plain lines and the primary "Start the pre-test" |
| Sitting | Test mode: test bar with the name and "Leave" | One question per block, parted by hairlines, no card: "Question i of n", the stem, four option rows. Sticky foot: "a of n answered" and the primary "Submit", disabled until all are answered |
| After | App mode | `h1` "Pre-test recorded", the meta line "Test • Done", today's score line, one sentence on what opened, the module's scale with this test's tick landing and "d of t items done", and one primary button. No card. The tick marks that the test was taken, never how it went (`design-system.md` 7.11) |

The intro's three lines. Pre-test: what it is for; that there is no feedback; that the lessons open when
it is submitted. Post-test: that it matches the pre-test; that there is no feedback; that it should be
taken after the lessons.

## Data it reads

Exactly what `Assessment.tsx` reads today (the bank form for the module and phase, `attemptsFor`,
`hasTaken`), plus `moduleProgress` for the unfinished-items warning.

## States

| State | Behaviour |
|---|---|
| Pre-test, not taken | Before, Sitting, After as above. After submit the primary is "Start the first lesson" |
| Pre-test, already taken | Whatever `Assessment.tsx` does today for a retake, restyled. Do not add or remove a retake path |
| Post-test, pre-test not taken | Locked card: "Take the pre-test first", primary to the pre-test. The post-test does not mount. (A post-test before a pre-test would be recorded with `ordered: false` and count for nothing) |
| Post-test, items unfinished | The Before card adds a `callout--caution`: "You have d of t items left in this module. You can still take the post-test now." The Start button stays enabled (R12) |
| Post-test, taken | After submit the primary is "Back to the module" |
| Leave pressed while sitting | Dialog: "Leave the test? Your answers so far will not be saved." "Keep going" (primary) and "Leave" (secondary) |
| Unknown module or phase | The shell's not-found card |
| Update waiting | Withheld on this route (`mayPrompt`), offered after |
| Consent not yet given | The shell redirects |
| Offline | Identical |

## Interactions

- Choosing an option only selects it. There is no per-question confirmation.
- Leaving through the browser's back button while sitting loses the sitting, as today. Do not add
  persistence of a half-finished sitting: that would be new research behaviour.
- After submit, the module's lesson rows unlock without a reload.

## Done when

- [ ] `tests/assess.test.ts`, `tests/bank.test.ts` and `tests/updates.test.ts` pass unchanged.
- [ ] `tests/test-runner.test.tsx` (new): sit a pre-test end to end against a fixture store and assert
      the recorded attempts (ids, `context`, one shared `runId`, `correct` flags) are deep-equal to what
      the same answers recorded on `master` (fixture captured in Phase 0). Assert no element with a
      feedback class or the words "Correct" or "Not quite" exists after submit.
- [ ] Same suite: the post-test route with no pre-test recorded mounts no question.
- [ ] Grep: `Assessment.tsx` imports nothing from `Quiz.tsx`; `BankItem` still has no `rationale`.
- [ ] Browser, `epas-dev`, 390 px and 1280 px: on fresh data sit the Module 1 pre-test; no colour or
      text reveals correctness at any point; after submit the lessons are open. Reopen `#/m/m1/test/pre`:
      it behaves as it does on `master`. With an update pending (see `docs/OFFLINE-CHECK.md`), the bar
      does not appear during the sitting.
