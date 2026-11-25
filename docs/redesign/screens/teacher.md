# Screen spec: Teacher (`/teacher`), restyles `src/routes/Teacher.tsx`

Behaviour is kept. The screen is restyled to `design-system.md` and gains only what is listed here.
No mockup was drawn for it: it is built from the same cards, buttons, option rows and callouts as the
mocked screens. Shared states (consent gate, offline, update prompt) are in `shell.md`.

**Purpose.** PIN-protected merge of the class's files into one CSV.

**Layout.** Cards for the PIN, the file drop, the per-file table and the downloads. The table scrolls
sideways in its own wrapper on phones. Consent filtering messages use `callout--caution`, never red.

**What must not change.** Every line of logic. `merge.ts` owns the consent rule; this screen calls it.

**Done when.**
- [ ] `tests/merge.test.ts` and `tests/export.test.ts` pass unchanged.
- [ ] Browser: merge the same three fixture files on `master` and on the branch; the two CSVs are
      byte-identical.
