# Screen spec: Consent (`/consent`), restyles `src/routes/Consent.tsx`

Behaviour is kept. The screen is restyled to `design-system.md` and gains only what is listed here.
No mockup was drawn for it: it is built from the same cards, buttons, option rows and callouts as the
mocked screens. Shared states (consent gate, offline, update prompt) are in `shell.md`.

**Purpose.** The research consent decision, per student.

**Layout.** Bare mode chrome. One card, 720px: `h1`, the existing text **word for word**, the optional
name field, and the two answers as buttons of **equal weight** (both secondary, side by side from 480 px,
stacked below). Neither answer is styled as the primary: a primary button on "I agree" would steer a
decision that must be free.

**What must not change.** The wording, `setConsent`, what each answer records, and that declining still
lets the student use the whole app.

**Done when.**
- [ ] The screen's text is diffed against `master`: no change.
- [ ] `tests/shell.test.tsx` gate tests pass (`shell.md`).
- [ ] Browser: on fresh data, decline; use the app; export; confirm the file is treated by the Teacher
      screen exactly as on `master`.
