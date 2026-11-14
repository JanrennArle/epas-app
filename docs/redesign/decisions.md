# decisions.md: every decision, one line each

Written 2026-11-13. "Teacher" means an answer the teacher gave in the planning session. "Planner" means
a decision Fable 5.2 made; each can be overturned by the teacher before the build starts.

## Decisions

| # | Decision | Who | Reason |
|---|---|---|---|
| R1 | No class has sat a pre-test yet, so lesson content and presentation may both change, and the redesign must be live before the first pre-test | Teacher | Changing lessons between a pre-test and a post-test would change the intervention mid-study |
| R2 | There is no deadline | Teacher | Nothing in the study is running yet |
| R3 | Lessons become fuller readings, in stages: every outcome is cut into items first, then rewritten module by module | Teacher | The app must work on day one, before 28 lessons are rewritten |
| R4 | Opus writes one module at a time; a second Opus session that did not write it does a safety read and records it | Planner | Six unsafe procedures shipped on this project and two survived a warned review; the writer never checks its own steps |
| R5 | A reading is "What you'll learn", explanation, safety before the procedure, steps, a worked example, "Key points"; 250 to 450 words of prose; 3 to 7 minutes | Planner | A student at a bench finishes one item between two jobs; this is the Coursera shape without the video |
| R6 | The "unreviewed by your teacher" warning and the `teacherReviewed` field are removed everywhere, including the 3D Workbench; nobody reviews lessons after the safety read | Teacher | The teacher does not want to review anything; the lessons are simply lessons |
| R7 | No video and no audio; drawn SVG diagrams bundled in the app | Teacher | Offline, a single HTML file and an APK, on phones where data costs money |
| R8 | `.instrument` and `.service` stay dark and unchanged, each inside a light frame | Teacher | "Too dark" meant the app around them; no simulation internals are edited |
| R9 | The pegboard world is retired in full; three light themes were offered and the teacher chose Warm Paper | Teacher | The teacher asked for suitable themes to choose from |
| R10 | One sans family for everything (Atkinson Hyperlegible Next, one variable file, weights 400 to 700) plus Geist Mono for readings; Barlow Condensed is dropped; no new font package | Planner | Both are already bundled and legible on low-end screens; the premium feel comes from size-tied tracking and weight, not from a new face |
| R11 | Light only; the dark mode that follows the system setting is removed | Planner | The teacher finds the app too dark and asked for a dark mode only on request; one theme halves the checking |
| R12 | A module's readings, labs and quizzes are locked until its pre-test is submitted; the post-test opens after the pre-test and warns, without blocking, when items are unfinished; nothing locks module behind module; a done item is never locked | Teacher (6A), detail by Planner | The pre-test must come before the lessons it measures; a post-test before a pre-test counts for nothing; the teacher sets the pace across modules |
| R13 | Phone first; the outline is a drawer below 1024 px and pinned from 1024 px | Teacher | Most students are on phones |
| R14 | No daily goal, streaks, points or celebration; the continue card names the Budget of Work week and "n of m items done" | Teacher | The class is paced by the teacher's weekly schedule |
| R15 | Three tabs: Learn, Labs, Progress; a bottom tab bar on phones; Evaluate is a card on Progress; Teacher is a quiet link | Teacher | Fewer, clearer destinations; the survey is used once |
| R16 | A module's outline runs: pre-test, then each outcome as readings, labs, practice quiz, then bench tasks, then post-test | Teacher | The Coursera pattern, with the tests where the research needs them |
| R17 | A bench task appears in the last module of its `modules` list; earlier modules name it under "prepares you for" | Planner | Tasks 1 and 2 need Module 2's soldering; showing them at the end of Module 1 invites a task the student cannot yet do |
| R18 | Progress is items done out of items that count; bench tasks show a state but do not count | Planner | The teacher marks tasks at the bench; a self-ticked task must not make a module look complete |
| R19 | Outcomes gain `items` (readings and labs) and a short `name`; the old lesson shape is derived into items by the engine until each module is rewritten by hand; no migration script | Planner | A script could only do the mechanical cut, which the engine does at run time; the rest is writing |
| R20 | All 84 formative items stay byte-identical through the rewrite, held by a freeze test written first | Planner | Formative scores are exported; a "small fix" to a distractor has made a wrong option true twice |
| R21 | Item progress is one optional field, `itemsDone`, inside schema version 1; it is never exported | Planner | A version bump has a silent data-loss hazard; check marks are a convenience, not research data |
| R22 | Every existing token and class name the simulations use stays alive with new values | Planner | The simulations restyle themselves with no edit to their code |
| R23 | The test route path does not change; the player gets new routes; old lesson URLs redirect | Planner | `updates.ts` silences the update prompt by matching that path |
| R24 | The test and the quiz keep their flows exactly: one page, one submit, the same score line, the same feedback; characterisation tests are written before the restyle | Planner | They are the instrument; a restyle must be provably only a restyle |
| R25 | The Labs gallery stays open before any pre-test, as it is today | Planner | Experts and teachers need it; closing it would be a new rule nobody asked for (see A9) |
| R26 | Reading minutes are computed from the word count at 90 words a minute; lab minutes are authored | Planner | Typed minutes drift; 90 is honest for technical English as a second language on a phone |
| R27 | All work is on the branch `redesign/coursera`; nothing is pushed; the final task merges into `master` locally | Teacher, with the standing preference to merge locally | Pushing `master` redeploys the live site |
| R28 | A lab item is marked done by the student, not judged by the player | Planner | Success is recorded four different ways across the simulations; unifying it is out of scope and near scoring |
| R29 | On the consent screen both answers are buttons of equal weight; neither is the primary | Planner | A highlighted "I agree" steers a decision that must be free |
| R30 | A reading may not reuse a bank item's case, and a worked example may not reuse a formative item's case | Planner | The bank measures transfer; a copied case turns the post-test into recall |
| R31 | The mockups are built by one script into self-contained files with a state switch; after the theme was chosen they carry Warm Paper only | Planner | A builder can regenerate them, and nobody builds from a theme that was not chosen |
| R32 | Warm Paper was redrawn to feel premium in the way Apple's interfaces do, after the teacher said the first version looked machine-made | Teacher | The teacher's words: "it looks to AI for me", "make it look premium just like Apple" |
| R33 | Five rules carry the look: type does the work; surfaces have no borders; ink is the brand; lists are grouped; motion answers the finger (`design-system.md` section 1) | Planner | Premium is restraint; each rule removes something the first draft added |
| R34 | The indigo accent is dropped. The primary button is a near-black capsule and the one accent is a calm blue used only for links, selection and focus | Planner | A purple accent on tinted boxes is the most recognisable template look; ink buttons and a single quiet accent are not |
| R35 | Icons are drawn plainly, never in a tinted tile; callouts lose their side stripe; steps lose their numbered circles; "What you'll learn" loses its tinted box; the logo square is replaced by a wordmark | Planner | Each was a stock pattern that added decoration without adding meaning |
| R36 | The five bars are a translucent material with solid fallbacks, and become solid for everyone if scrolling janks on a low-end Android phone | Planner | Content scrolling under a bar gives depth; smooth scrolling on the students' phones outranks it |
| R37 | Reduced motion is gentler, not absent; reduced transparency and increased contrast are each honoured | Planner | A student who asks for less motion still needs to see that something changed |
| R38 | Superseded by R42. (Was: Home, the module page and the Labs gallery are single-column grouped lists, 760px wide, on every screen size) | Planner | A phone column stretched across a lab PC wastes the screen and reads as unfinished |
| R39 | The build runs as eight sessions, one per phase: an Opus coordinator hands each task to a fresh subagent, checks it, and stops at the phase's end | Planner, from the teacher's standing preference for subagent-driven work with no check-ins | One session per task would be about fifty sessions for the teacher to start; a subagent gives each task the same clean context |
| R40 | Warm Paper had a third pass after the teacher asked for award-level design that a professional UI/UX designer would pass. It stays the approved theme: same colours, same typeface, same components | Teacher | The teacher's words: "make it more awwwards-winning", "if a professional UI/UX designer evaluate it, it will pass" |
| R41 | Title first, meta beneath. No label, kicker or eyebrow sits above any heading | Planner | The small grey label over every title was the strongest remaining template tell, and it made every screen start with noise |
| R42 | Home, the module page and Labs are a statement beside an index: one column below 1024 px, two columns (5 to 7) from 1024 px with the statement sticky | Planner | Uses the desktop instead of stretching a phone column; what to do next stays in view while the list scrolls |
| R43 | Progress is a scale with one tick per item (long ink done, blue current, short to do) in place of every progress bar | Planner | A bar says "64 percent"; the scale says "7 of 11, and here are the sections". It comes from the meter face the course teaches, and height carries the state as well as colour |
| R44 | Lists are indexes drawn on the paper under one ink rule; module rows carry a large light number and no icon; the only white surface on an index screen is the lead card | Planner | A picture per module was decoration; the number is real order. One white surface makes "what to do next" the only thing that stands out |
| R45 | One authored motion moment, the tick of the item just finished landing; and the surfaces the browser draws (selection, caret, prose links, placeholder, scrollbars, forced colours) are specified | Planner | A tool earns its polish in details, not in choreography; these are what a reviewer checks first |
| R46 | Award-level here means craft, not spectacle: no scroll effects, cursor effects or entrance animation; no second typeface was added | Planner | The app is a tool used on low-end phones at a bench, and the tests are a research instrument. A serif for titles was considered; the question could not be put to the teacher, so nothing was downloaded or added |
| R47 | Contrast is computed by the mockup build from the token values and shown on `mockups/components.html`, and `design-system.md` section 14 is the review every screen must pass | Planner | "It passes" has to be something a builder can re-run, not a claim |

## Approved by the teacher

All ten approvals were answered on 2026-11-13. Nothing is waiting, and no phase of `plan.md` is blocked
on the teacher. A builder who wants to reopen one asks the teacher first; it is not the builder's call.

| # | What was approved | Answer |
|---|---|---|
| A1 | **The theme.** Warm Paper, redrawn to feel premium (R32 to R38) | Chosen by the teacher |
| A2 | **The look and layout of the seven redrawn mockups** (the second pass): the home card, the module page, the player with its outline, the lab frame, the quiz, the test, the gallery | Approved: "Looks right". The third pass (A10) builds on it |
| A3 | **The sample lesson** in `lessons.md` section 6 as the standard for the other 27, including its one new safety sentence: "Open a mains appliance only in the workshop, with your teacher present." | Approved |
| A4 | **What "no review" means.** With the warning gone and no teacher review, a second AI session's safety read is the last check before students follow rewritten procedures on mains equipment. `docs/PRODUCT.md` stops saying that content declares its review status. The teacher was offered a one-time sign-off per module instead and chose not to take it | Approved |
| A5 | **The content model**: outcomes gain `items` and `name`, four new block kinds, and `teacherReviewed` is deleted from modules and from the 3D Workbench (`data.md` section 2) | Approved |
| A6 | **Storage**: one optional `itemsDone` field inside schema version 1, never exported (`data.md` section 5) | Approved |
| A7 | **Bench tasks appear in the last module of their list** (R17), so Tasks 1 and 2 show in Module 2, not Module 1 | Approved |
| A8 | **Dark mode is removed** (R11). The app no longer goes dark when the phone is in dark mode | Approved |
| A9 | **The Labs gallery stays open before the pre-test** (R25). A student can practise in a lab before a module's pre-test, as they can today | Approved |
| A10 | **The third pass** (R40 to R47): no labels above titles, the two-column index screens on a desktop, the tick scale in place of progress bars, numbered module rows with no icons, and the `mockups/components.html` sheet. The builders match `mockups/*.html` and `design-system.md` as they stand now; the mockups as first approved are in commit `bfb48e0` | Approved: "Looks right" |

Because A4 makes the safety read the last check, a Phase 6 safety read is never skipped, shortened or
done by the session that wrote the module (`lessons.md` section 5, `plan.md` Phase 6).
