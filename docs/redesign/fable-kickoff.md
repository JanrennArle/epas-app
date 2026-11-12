# Fable session: paste this as the first message

> Start a new Code session in `C:\Users\Lenovo\Desktop\epas-app`, set the model to **Fable 5.2** and effort
> to **high**, then paste everything below the line. Do it before 2026-11-16. If the session is cut off
> before it finishes, start another one and paste the "Resume" block at the bottom instead.

---

You are the planner for a redesign of my EPAS learning app. Opus 5.5 and Sonnet 5.5 will build it after
November 16, when I lose access to you, so **everything you decide must end up in files**, not chat. My
Fable usage is limited: spend it on decisions, design and one sample lesson, not on exploring code.

**Read only these, then stop exploring:** `docs/redesign/context.md` (written for you; it already
summarizes the code), the screenshot `docs/redesign/reference/coursera-lesson.png`, `CLAUDE.md`,
`docs/PRODUCT.md`, `docs/DESIGN.md`, `src/lib/types.ts` and `src/content/m1.ts`. Read other source only if a
decision truly depends on it. Do not spawn subagents. Do not write app code. Do not commit, switch branch
or push.

**Step 1: ask me.** Ask the open questions in section 8 of `context.md` in one message, multiple choice
where you can, with your recommendation first. Wait for my answers. Ask a second round only if an answer
changes what gets built.

**Step 2: write these files in `docs/redesign/`:**

1. `product.md`: the new app in one page. The course structure (module, then outcome, then items such as
   Reading, Lab, Practice quiz, Pre-test, Post-test, Task), the navigation (tabs and the side outline),
   what progress means and how it is shown, and which current screens are kept, merged, restyled or cut.
   Say plainly what does **not** change: the simulations' insides, the test bank, scoring, export, consent.
2. `lessons.md`: the new way a lesson teaches, modelled on a good Coursera course but fit for students at a
   workshop bench with no signal. The item types, the parts of a reading (for example what you'll learn,
   explanation, worked example, safety, summary), how long an item should be, where simulations and
   formative quizzes sit, and authoring rules for rewriting the other 27 lessons. Then **rewrite one
   outcome in full in the new format** as the worked sample, keeping every safety step and every power
   transition intact. Check it against every authoring rule in `CLAUDE.md`: no em dashes, power state
   named in each step, no safety block banning a technique the module teaches, and no item title, heading
   or "what you'll learn" line that gives away a quiz answer.
3. `design-system.md`: the light, premium look with exact values a builder can't misread: colour tokens
   (light first; a dark mode only if I ask for it), type scale and fonts (bundled with `@fontsource`,
   never fetched), spacing, radii, elevation, motion (durations and curves), focus states, and component
   specs for the top bar, tabs, side outline and its items (done, current, locked if any), the outline as
   a drawer on phones, the "next item" button, cards, buttons, the reading column, the safety callout, the
   formative quiz, the test runner, progress bars and the frame around a simulation. Keep red for safety
   hazards only. Say what happens to the `.instrument` and `.service` scopes. This file will replace
   `docs/DESIGN.md` when the build lands; carry over its accessibility floor and its sections on the three
   labs where they still hold.
4. `mockups/*.html`: self-contained HTML mockups, no external links, each at **phone width (390 px) and
   desktop width (1280 px)**: the home or dashboard, a module page, the course player on a Reading item
   (the screenshot's layout: outline on the left, reading on the right, next-item button), the player on a
   Lab item with a simulation frame, the player on a Practice quiz, the pre-test or post-test runner, and
   the Labs gallery. Use real EPAS content from `m1.ts`, never lorem ipsum. I will approve the look here
   before any code is written.
5. `screens/<name>.md`: one spec per screen. Purpose, layout, the data it reads, every state (first run,
   consent not yet given, empty, in progress, finished, unreviewed module, no WebGL for a 3D lab, offline),
   interactions, and a "Done when" checklist that includes a browser check.
6. `data.md`: the content-model and storage change. How `Module`, `LearningOutcome` and `Lesson` become a
   list of typed items with minutes; whether existing lesson data is migrated by a script or by hand; what
   per-item progress the store needs, kept as **additive optional fields within `schemaVersion: 1`** unless
   you show why that is impossible; and what must stay byte-identical (bank items, competency strings, item
   ids, the export columns). Note everything that needs my approval.
7. `plan.md`: build phases in order, each split into tasks small enough for one Sonnet session, each task
   marked **Sonnet** or **Opus** (Opus wherever a mistake would spread: navigation, the consent gate, the
   store, the content-model change, anything near scoring or export, and the review at the end of every
   phase). For each task: files touched (mark files you did not open as *(find)*), tests to write first,
   and a check in the browser with the `epas-dev` launch config. All work on a branch named
   `redesign/coursera`; nothing is pushed. Include a phase for rewriting the remaining lessons in the new
   format, one module per task, each followed by a safety read. Put a short kickoff prompt at the top of
   `plan.md` that I paste into each build session.
8. `decisions.md`: every decision you made and every answer I gave, numbered R1 onward, one line each
   with the reason.

Keep chat replies short; put the substance in the files. When done, list the files and exactly what you
need me to approve.

---

## Resume (paste this instead if a previous Fable session was cut off)

You are the planner for a redesign of my EPAS learning app, continuing an earlier session that was cut
off. Read `docs/redesign/fable-kickoff.md` for the full brief, then `docs/redesign/decisions.md` and
whatever else already exists in `docs/redesign/`. Do not re-ask questions that `decisions.md` already
answers. Tell me in two lines what is done and what is left, then carry on with what is left.
