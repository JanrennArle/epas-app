# Screen spec: Evaluate (`/evaluate`), restyles `src/routes/Evaluate.tsx`

Behaviour is kept. The screen is restyled to `design-system.md` and gains only what is listed here.
No mockup was drawn for it: it is built from the same cards, buttons, option rows and callouts as the
mocked screens. Shared states (consent gate, offline, update prompt) are in `shell.md`.

**Purpose.** The 20-item ISO/IEC 25010 survey, for students, teachers and expert validators.

**Layout.** Back link to Progress, `h1`, the respondent type as option rows, then the five categories as
sections, each statement with a five-point scale drawn as five 44px radio pills labelled 1 to 5 with the
end labels in words. One primary "Submit".

**What must not change.** The 20 item ids and texts, the two reserved keys, `setSurvey`, and when the
answers are saved (`tests/survey.test.ts`).

**States.** Not answered; partly answered (as today); answered (as today, restyled). An expert validator
on a fresh device passes consent first, as today.

**Done when.**
- [ ] `tests/survey.test.ts` passes unchanged.
- [ ] Browser: answer the survey at 390 px with the keyboard only; every pill has a visible focus ring
      and a 44px target; the saved answers match what was chosen.
