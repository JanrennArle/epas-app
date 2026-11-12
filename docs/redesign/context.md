# Redesign context packet (for the Fable planning session)

Written 2026-11-13 by Opus from the repository, so the planner does not have to read the source. Every
fact below was checked against the code on `master` at commit `2363afc`. Where something is a guess it
says so.

The planner (Fable 5.2) is available until **2026-11-16**. After that, Opus 5.5 and Sonnet 5.5 build from
the planner's files. Nothing the planner decides in chat survives; only files do.

---

## 1. What the user wants (their words, 2026-11-13)

> I want to change the design to make it look more premium and make the buttons and tabs of the app be
> like coursera or udemy where it is more ergonomic and easy to use. and the design is too dark for me.
> and i dont like how the lessons are taught. make it same with other courses in coursera. but keep the
> simulations we made.

> like this with tabs on the side to see your progress and the task or lessons.

The reference screenshot is `docs/redesign/reference/coursera-lesson.png` (a Coursera lesson page). What it
shows, described so nothing depends on opening the image:

- **Light page.** White reading surface on a very pale blue-grey ground, dark text, one blue accent.
- **Left course outline panel** (about 440 px wide on desktop), with the course title and a close (X)
  button at its top.
- **A "Today's goal" card** at the top of that panel: "Today's goal • 0/3 items" with a small flag
  illustration, collapsible, and the line "Complete 3 items today to stay at a good pace!".
- **A section heading** in the outline ("Design great prompts"), collapsible.
- **Outline items**, one per row: a green check circle when done, the item title, and under it a second
  line in the accent colour giving **type and length**: "Video • 3 min", "Reading • 4 min",
  "Dialogue • 15 min", "Ungraded App Item • 4 min". The current item is highlighted with a pale blue
  background.
- **Main column**, readable width (about 960 px), with an audio/video player bar at the top (play,
  0:03 / 4:56, scrubber, 1x speed, volume, settings), then **plain headings and short paragraphs**
  ("What is multimodal prompting?", "Benefits and considerations").
- **A solid blue "Go to next item →" button** fixed at the bottom right.

The user also said, separately: the redesign is "not totally" a rebuild. The simulations, the research
layer and the content data stay. What changes is the look, the navigation and how a lesson is presented
and taught.

---

## 2. What the app is

An offline-capable learning app for EPAS (Electronics Products Assembly and Servicing), a DepEd TechPro
Grade 12 elective, built by the class's own teacher and **submitted as part of a research paper**. Two
facts that shape everything:

- **Students follow these procedures on real mains-powered appliances.** A wrong step is a physical
  hazard, not a content bug.
- **The quizzes, tests and simulation scores are the research instrument.** Anything that lets a student
  score well without doing the work invalidates the data.

Users: Grade 12 TVL students on low-end Android phones and shared lab PCs, often with no signal and
mobile data that costs them money, often standing at a workshop bench. One teacher-researcher.

No accounts, no server. All data stays on the device until a student exports a file and hands it in.

Ships three ways from one codebase: an installable PWA (live at https://janrennarle.github.io/epas-app/,
**redeployed on every push to `master`**), a single offline HTML file for lab PCs, and an Android APK
(Capacitor).

Stack: React 19, React Router (hash router), TypeScript strict, Vite, Tailwind v4 for preflight only
(styling is CSS classes in `src/index.css` plus inline style), Phosphor icons, three.js for two 3D labs.
Fonts are bundled through `@fontsource`; nothing may be fetched from the network at run time.

---

## 3. What the app has now (screen inventory)

Top navigation in `src/ui/Shell.tsx`: **Modules, Labs, Progress, Evaluate**. Every route is wrapped by
`Shell`, which also holds the consent gate (a student who has not answered the consent screen is sent to
`/consent` from any route, including deep links).

| Route | Screen | What it does |
|---|---|---|
| `/` | Module map | Hero line "Every tool has its place.", a Start or Continue button for the next thing to do, a link to the labs, and "Your board": nine module tiles drawn as tools on a pegboard |
| `/m/:moduleId` | Module overview | Week and title, an "unreviewed by your teacher" warning, the list of competencies, buttons for Pre-test, Post-test and that module's performance task sheets, then the list of learning outcomes with "Done" marks |
| `/m/:moduleId/lo/:outcomeId` | Lesson reader | One learning outcome on one long page: its lesson blocks top to bottom, then its formative quiz. Finishing the quiz marks the outcome complete. A decorative side rail above 1100 px shows the module's tool and "n of m outcomes" |
| `/m/:moduleId/test/:phase` | Assessment | The pre-test (form A) or post-test (form B) for that module. No feedback on items, by design |
| `/tasks/:taskId` | Task sheet | One of eight Budget of Work performance tasks: brief, rubric, ticks and notes |
| `/labs` | Labs gallery | 19 exercises plus the 3D labs, each openable on its own |
| `/labs/:labId` | Lab, full screen | One simulation outside any lesson. Records to `moduleId: 'labs'`, never feeds the research gain |
| `/progress` | Progress | The student's own progress and the export of their data file |
| `/evaluate` | Evaluate | The 20-item ISO/IEC 25010 acceptability survey |
| `/teacher` | Teacher | PIN-protected: merge the class's exported files into one CSV |
| `/consent` | Consent | Research consent, decided per student |

---

## 4. How lessons are taught now (what the user dislikes)

Content is data, not components. Types are in `src/lib/types.ts`:

```ts
type Block =
  | { kind: 'text'; md: string }
  | { kind: 'figure'; src: string; alt: string; caption?: string }
  | { kind: 'safety'; md: string }
  | { kind: 'note'; md: string }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'steps'; items: string[] }
  | { kind: 'interactive'; simId: string; config?: Record<string, unknown> }

interface Lesson { id; title; blocks: Block[] }
interface LearningOutcome { id; title; lessons: Lesson[]; quiz: QuizItem[] }
interface Module { id; week; title; tint; competencies: string[]; teacherReviewed: boolean; outcomes: LearningOutcome[] }
```

**Volume.** 9 modules (`src/content/m1.ts` .. `m9.ts`), 28 learning outcomes, and **exactly one lesson per
outcome**, so 28 lessons in all. Across the whole course there are about 51 `text` blocks, 20 `safety`,
23 `note`, 17 `table`, 12 `steps` and 18 `interactive` blocks, plus 84 formative quiz items (45 multiple
choice, 23 true or false, 16 put-in-order). There are **no figures and no video or audio** anywhere.

**A typical lesson, verbatim shape** (`m1` outcome `lo1`, "Explain the overview of Electronic Systems
Servicing", lesson "What servicing actually involves"): two paragraphs of text, one safety callout
("Never open a mains-powered appliance while it is plugged in..."), one six-item steps list, then a
three-item quiz (one multiple choice, one true or false, one put-in-order), each option with a rationale.

**Why it likely feels wrong to the user (Opus's guess, confirm with the user):**

- An outcome is one long scroll with the quiz bolted to the bottom. There is no sense of small items, of
  time, or of where you are.
- No outline of the whole module beside the lesson; to move on you go back to the module overview.
- Lessons are short and dense: a couple of paragraphs, then straight to a procedure. No stated "what you
  will learn", no worked example, no summary, no pictures.
- Simulations sit inside the scroll as one more block rather than as their own item ("Lab • 10 min").
- The outcome titles are the Budget of Work's wording ("Discuss the procedures in servicing appliances
  with heating components"), which reads like a syllabus, not a lesson title. The lesson titles are better
  ("Finding the break in a cold iron").

Module list, for reference:

| Module | Week | Outcomes |
|---|---|---|
| M1 Electronic Systems and Component Testing | 1 | 3 |
| M2 PCB, Soldering and Power Supplies | 2 | 4 |
| M3 Appliances with Electric Motors | 3 | 2 |
| M4 Heating Appliances and Lighting Units | 4 to 5 | 5 |
| M5 CCTV Systems | 6 | 2 |
| M6 Fire Alarm Principles and Installation | 7 | 2 |
| M7 Fire Alarm Servicing and Audio Introduction | 8 | 2 |
| M8 Audio Products and Systems | 9 | 2 |
| M9 Television, Control Boards, Sensors and Actuators | 10 to 11 | 6 |

---

## 5. The simulations (keep all of them)

Registered in `src/interactives/registry.ts`; a lesson embeds one with
`{ kind: 'interactive', simId, config }`. Their insides are not part of this redesign. Their **frame**
(where they sit, how a student reaches them, what surrounds them) is.

| simId | What it is | Where it appears now |
|---|---|---|
| `multimeter` | 3D digital multimeter lab (DT-9205A) plus an analog meter: Free look, Practice, Test the parts, Read the analog meter. Falls back to a flat drawn meter without WebGL | M1 lo2, lo3; `/labs/multimeter` |
| `workbench` | 3D Workbench: five appliances, Explore, Take apart, Find the part, Put it back | `/labs/workbench` |
| `pcb` | PCB layout lab: place parts, route by finger, check, print a true scale file | `/labs/pcb`; linked from Task 1 and 2 |
| `psu` | Power-supply stage waveforms | M2 lo4 |
| `troubleshoot` | Eight fault-diagnosis scenarios in "Service Mode", a 16-colour pixel repair shop | M3, M4 (x2), M5, M7, M8, M9 (x2) |
| `match`, `hotspot`, `sequence` | Light activities: match pairs, tap the part, order the chain | M4, M5, M6, M8, M9 |

Two scoped dark worlds exist on purpose and must not leak: `.instrument` (the dark meter panels) and
`.service` (the Service Mode pixel world). Whether these count as "too dark" is an open question (§8).

---

## 6. Design today

`docs/DESIGN.md` is the current visual authority: **"Shadow Board"**, a technician's pegboard. Dark
ground, painted tool outlines, "tape" headings in Barlow Condensed, "plate" buttons (one yellow primary
plate per screen), body text in Atkinson Hyperlegible Next, mono in Geist Mono. Finishing a module "hangs
its tool on the hook". The redesign replaces this world. `docs/DESIGN.md` sections 10 to 12 (the 3D
Workbench, the 3D multimeter, PCB layout) describe lab internals and probably survive in some form.

Rules from DESIGN.md that are about safety or accessibility, not taste, and should carry over:
red (`--danger`) is reserved for safety hazards, never for wrong answers or emphasis; the accessibility
floor (DESIGN.md §9); one obvious primary action per screen.

---

## 7. Hard rules that still apply (from `CLAUDE.md`, read it in full)

These are load-bearing for the research and for student safety. A design that breaks one is wrong even
if it looks right.

1. **Pre-test and post-test give no feedback.** Bank items carry no rationale, by design. Do not show why
   an answer was wrong, and do not reuse the formative quiz component for a test.
2. **The exploit family.** Ten ways to score without reading have been found; all are "a surface feature
   correlating with correctness". Card copy, outline item titles, tile labels, link text, headings and
   instructions are surfaces a student reads before answering. **An outline item or a lab card must name
   the subject, never the answer.** A list drawn in authoring order is a key to the procedure. Watch this
   especially in the new outline sidebar and any "what you'll learn" text placed next to a quiz.
3. **Power state.** Every procedure names each power transition in the step text ("Isolate the supply
   and...", "Restore the supply and..."). Any rewritten lesson must keep this.
4. **Safety blocks must not forbid a technique the module later requires.** Permissions are positive lists.
5. **No em dashes in any user-visible copy.** Absolute.
6. **Red is for safety hazards only.**
7. **The consent gate lives in `Shell`** and must cover every route, including any new player route.
8. **`localStorage` is touched only through `src/lib/store.ts`** (schema version 1). Bumping
   `SCHEMA_VERSION` has a documented stale-bundle hazard (CLAUDE.md, "The service worker"). Prefer
   additive optional fields within version 1.
9. **The service worker prompts, never auto-reloads**, and must never interrupt a test in progress.
10. **Everything offline.** No fetched fonts, images, video or scripts. Every emitted file must be precached
    (`npm run verify:offline`). Video or audio would have to ship inside the bundle and the APK.
11. **Every `competency` string must match its module character for character**; item ids are globally
    unique. The 28 competencies are the DepEd Budget of Work's, not TESDA's.
12. **Pushing `master` redeploys the live site.** All redesign work happens on a branch.
13. `src/lib/diagnose.ts` is frozen.

---

## 8. Open questions the plan must settle (ask the user)

1. **Has any class already sat a pre-test in the app, and when is the post-test?** If data collection is
   under way, changing what students learn from between pre and post changes the intervention mid-study.
   This decides whether lesson *content* may change now, or only its presentation, or whether the
   redesign ships after the study closes.
2. **How far should lessons change?** Re-cut the existing text into Coursera-style items (Reading,
   Practice, Lab, Quiz) with little new writing; or write fuller readings (what you'll learn, worked
   example, summary, figures); or both in stages. Who writes the new content, and does the teacher
   re-review every rewritten safety procedure?
3. **Video or audio?** The screenshot leads with a player. The app has no media, must work offline, and
   ships as a single HTML file and an APK on phones where data costs money. Recorded video would multiply
   the download size. Options include no media, drawn diagrams, or short narrated audio.
4. **"Too dark": does it include the meter panels and the Service Mode pixel world**, or only the app
   around them?
5. **Is the pegboard idea retired entirely** (tools hanging on hooks, painted outlines), or kept as a small
   motif inside a light, Coursera-like app?
6. **Where do the pre-test, post-test, performance tasks and labs sit in the new outline?** For example:
   "Pre-test" as the first item of each module and "Post-test" as the last, task sheets as "Assignment"
   items, labs as "Lab" items. The pre-test must come before the lessons it measures.
7. **Device priority.** Mostly phones (the side outline becomes a drawer or a bottom sheet) or mostly lab
   PCs (the side outline is always visible)?
8. **"Today's goal" and pace.** Want a daily goal like Coursera's, or is the class paced by the teacher's
   week-by-week schedule?
9. **Deadline.** When must the new version be in students' hands, if ever during this study?
10. **Top navigation.** Keep Modules, Labs, Progress, Evaluate, or change the set?

---

## 9. Files the planner may read

Enough to plan without reading component code:

- This file and `docs/redesign/reference/coursera-lesson.png`.
- `CLAUDE.md` (project rules), `docs/PRODUCT.md` (47 lines), `docs/DESIGN.md` (current visual authority).
- `src/lib/types.ts` (the content model) and **one** sample module, `src/content/m1.ts` (196 lines, three
  outcomes, two of them with the multimeter lab).
- `docs/superpowers/specs/2026-09-06-epas-learning-app-design.md` sections 4, 5, 7, 8 and 9 only, if a
  decision depends on the original spec.
