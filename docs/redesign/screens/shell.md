# Screen spec: the shell (every route)

Mockup: every file in `mockups/` shows it. Design: `design-system.md` 7.1, 7.2.

## Purpose

`src/ui/Shell.tsx` wraps every route. It draws the chrome, holds the consent gate and hosts the update
prompt. It is the one place that can cover every route, so the gate stays here.

## Layout

| Mode | When | Chrome |
|---|---|---|
| App | Home, module page, Labs, Progress, Evaluate, Teacher, task sheet standalone | Top bar with brand and tabs; bottom tab bar below 768 px |
| Player | `/m/:moduleId/lo/...`, `/m/:moduleId/task/...` | From 1024 px the app top bar; below it the player top bar. No bottom tab bar |
| Test | `/m/:moduleId/test/:phase` while a sitting is in progress | Test bar only: the test's name and Leave |
| Bare | `/consent` | Brand only, no tabs |

A "Skip to content" link is the first focusable element in every mode. `main` is the only `main`.

## Data it reads

`hasConsented()` from `src/lib/store.ts`; the current route; `mayPrompt(pathname)` from
`src/lib/updates.ts`; the participant code for the top bar.

## States

| State | Behaviour |
|---|---|
| First run, consent not yet given | Any route, including a deep link to a player item, a test or a lab, renders the consent redirect exactly as today. Nothing of the requested screen mounts first |
| Consent given (either answer) | The route renders |
| Offline | No difference. Nothing is fetched. There is no "you are offline" banner, because offline is the normal case |
| Update waiting | The update bar (restyled: `--surface`, `--shadow-2`, one secondary button) appears where `mayPrompt` allows. It is withheld on the test route and on consent, and offered again after |
| Unknown route | "This page does not exist" card with a primary link to Home |
| Storage unreadable | As today: `store.ts` salvages and starts fresh; the shell shows nothing special |

## Interactions

- Tabs navigate to `/`, `/labs`, `/progress`. The current tab has `aria-current="page"`. Learn is current
  on `/`, `/m/...` and `/tasks/...`; Progress is current on `/progress`, `/evaluate` and `/teacher`.
- The brand links to `/`.

## Done when

- [ ] `tests/shell.test.tsx` (new): with no consent recorded, each of these paths renders the consent
      screen and not its own content: `/`, `/m/m1`, `/m/m1/lo/lo1/r1`, `/m/m1/lo/lo1/quiz`,
      `/m/m1/test/pre`, `/m/m1/task/t1`, `/labs/multimeter`, `/progress`. Mutation-checked by removing
      the gate.
- [ ] `tests/updates.test.ts` still passes unchanged, and gains the new player paths as allowed routes.
- [ ] No `prefers-color-scheme` rule and no hex colour in `Shell.tsx`.
- [ ] Browser, `epas-dev`, 390 px and 1280 px: clear site data, open `#/m/m1/lo/lo3/r2` directly, land on
      consent; answer; land on Home or the item as today's gate does. Tab through the top bar: skip link
      first, focus ring visible on every stop. Bottom tab bar present at 390 px on Home, absent in the
      player.
