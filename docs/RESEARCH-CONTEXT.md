# EPAS Interactive Learning App: context for the research project

This file describes the app that the research is about. It is written for an AI research assistant (and any human collaborator) who has not seen the app or its code. Read it before helping with the paper, the analysis, or the instruments.

Everything below is taken from the app's source code and specification as of 24 September 2026 (the 3D workbench lab in section 3.2 was added that day and is not yet on the live site or in the Android app). Where a fact is something only the researcher can supply (school, sample, dates of data collection), it is marked **[fill in]** rather than guessed.

---

## 1. The research at a glance

| Item | Detail |
|---|---|
| Researcher | Arle Janrenn, the teacher of the class **[fill in title and school]** |
| Subject taught | *Electronics Product Assembly and Servicing* (EPAS), a DepEd TechPro, IA Industrial Technologies, Grade 12 elective |
| Curriculum authority | The DepEd TechPro Grade 12 EPAS **Three-Term Budget of Work** (last updated 28 April 2026). Not TESDA NC II units. |
| Participants | Grade 12 TVL students in the researcher's EPAS class **[fill in number, section, school year]** |
| Evaluators | Students, teachers and expert validators, who rate the app with a built-in ISO/IEC 25010 survey |
| What was built | An offline-capable learning app that teaches the elective and records the research data at the same time |
| Live link | https://janrennarle.github.io/epas-app/ |
| Source code | https://github.com/JanrennArle/epas-app (public) |
| Data collection dates | **[fill in]** |

**Why the app exists (the problem it answers):**

1. Schools running this elective often lack enough working equipment for every student to practise: testing components, assembling a regulated power supply, diagnosing a faulty appliance. The app's simulations stand in for that scarce equipment, so every student gets repeated practice instead of watching one demonstration.
2. The teacher needs defensible evidence of learning. The measurement is built into the same app students learn from, so the numbers describe what students actually did rather than a separate test bolted on afterwards.

**What the app does not claim to be:** it is not a learning management system (no accounts, no server, no roster), not a circuit design tool, and not a replacement for shop work. The eight performance tasks stay physical, done at a real bench and marked by the teacher.

---

## 2. How students get and use it

The app works with **no internet** after it is first opened. Three forms of the same app exist:

| Form | For | How |
|---|---|---|
| Website (installable PWA) | Students and teachers with internet at least once | Open the link, optionally "Add to Home screen". It then works offline. |
| Android app, `EPAS-Grade-12.apk` (version 1.1) | Phones with no internet at all | Shared by Bluetooth, USB cable or memory card, installed directly |
| Single HTML file, `EPAS-Grade-12.html` | School computers with no internet | Copied onto the computer, opened in a browser |

All student data stays **on the student's own device**. Nothing is sent to any server. Data reaches the teacher only when a student exports a file and hands it in.

Target conditions, which shaped every design decision: low-end Android phones, shared lab PCs, unreliable school Wi-Fi, mobile data that costs students money, and students often standing at a workshop bench while using it.

---

## 3. What the app contains

### 3.1 Nine modules, following the Budget of Work week by week

| # | Module | Week | Competencies |
|---|---|---|---|
| M1 | Electronic Systems and Component Testing | 1 | 3 |
| M2 | PCB, Soldering and Power Supplies | 2 | 4 |
| M3 | Appliances with Electric Motors | 3 | 2 |
| M4 | Heating Appliances and Lighting Units | 4 to 5 | 5 |
| M5 | CCTV Systems | 6 | 2 |
| M6 | Fire Alarm Principles and Installation | 7 | 2 |
| M7 | Fire Alarm Servicing and Audio Introduction | 8 | 2 |
| M8 | Audio Products and Systems | 9 | 2 |
| M9 | Television, Control Boards, Sensors and Actuators | 10 to 11 | 6 |
| | **Total** | **11 weeks** | **28** |

Each competency's wording is **quoted verbatim** from the Budget of Work, not paraphrased. Each competency is one "learning outcome" in the app, with its own readings, embedded labs and practice quiz.

### 3.2 Learning materials

| Element | Count | What it is |
|---|---|---|
| Outcomes | 28 | One per competency, each cut into short readings (text, step-by-step procedures, worked examples, tables, safety callouts and a few diagrams), with embedded labs where the module has one, and a practice quiz. A module's readings, labs and quiz open only after its pre-test has been taken |
| Formative quiz items | 84 | In each outcome's practice quiz. Instant feedback with a written reason for every option. |
| Simulations and activity types | 8 | 3D multimeter, power supply builder, fault troubleshooter, 3D workbench, PCB layout lab, and three activity formats (match, hotspot, sequence) |
| Fault-diagnosis scenarios | 8 | Electric fan, electric flat iron, rechargeable LED lamp, CCTV camera channel, fire alarm zone, audio amplifier, flat screen television, motor control board |
| Activities | 7 | Parts of a flat iron, boards inside a television, parts of a rechargeable lamp, parts on a control board, audio signal path, CCTV signal path, fire alarm signal path |
| Labs | 19 | Every simulation, scenario and activity, openable on its own for free practice |
| 3D workbench appliances | 5 | Flat iron, rechargeable lamp, electric fan, television, control board. One lab, in the Labs only; no lesson embeds it |
| PCB layout lab | 3 circuits | A practice lab in the Labs, linked from the Task 1 and Task 2 sheets. A student places the parts of a starter board, a regulated power supply or an LED flasher on a board, routes the copper corner by corner, runs the board check and, once it passes, saves a true scale print file to etch. There is no autorouter and no suggestion of a route. See the note below |
| Performance task sheets | 8 | The Budget of Work's eight tasks (4 individual, 4 group), with the brief quoted verbatim, an ordered step checklist, safety notes, and the rubric shown from the start (33 rubric criteria in total) |

**The fault troubleshooter** is the app's most research-relevant simulation. A student sees an appliance with a customer's complaint, must tick every safety step before any test unlocks, chooses which test points to measure (each returns a meter reading), and must run at least one test before naming the fault. A correct diagnosis scores 1.0 minus 0.15 for every test beyond the minimum needed, with a floor of 0.4; a wrong diagnosis scores 0. This rewards the systematic, stage-by-stage sweep the module teaches over a lucky guess.

**The 3D multimeter** (rebuilt 25 September 2026, replacing the old five-part multimeter trainer) is a WebGL lab reached from the Labs screen or embedded in a lesson, with four modes: **Free look** (turn the dial, plug in leads, clip probes, no task and no score), **Practice** (the same on one part at a time, with hints, unscored), **Test the parts** (a graded run, 5 samples embedded in a lesson or 8 from the Labs screen: judge each part good or faulty, name the fault if faulty, and type the reading the meter showed) and **Read the analog meter** (ten needle readings on a drawn analog face, each one marked right or wrong immediately with the correct reading shown, and recorded as a scored run on the tenth answer). Test the parts scores three points per sample: the good-or-faulty verdict, the named fault, and a typed reading that matches the best-range display the student actually saw, never a coarser range where the marked value and a real reading can look the same. Meter-handling mistakes (a probe plug in the wrong jack, measuring a charged capacitor before discharging it, judging a part without a suitable reading) are recorded beside the score rather than taken off it, so the data keeps "knows the parts" apart from "uses the meter safely". On a device that cannot run WebGL it falls back to a flat, drawn meter with the same controls. Free look and Practice record nothing; only a submitted Test the parts run and a finished analog run are stored. Only a finished analog run is recorded: a student who sees a miss partway through can abandon the run rather than let it count, so recorded analog scores lean high, and any analysis of them should say so.

**The 3D workbench** (added 24 September 2026) is a practice lab, reached only from the Labs screen. A student turns and zooms a 3D model of one of five appliances in four modes: **Explore** (tap a part to read what it is, what it does and how to test a healthy one), **Take apart** (confirm the unplug step, then remove parts in the authored order), **Find the part** (six questions per appliance of the form "which part does this job", answered by tapping the part, with names hidden and the parts numbered afresh each run) and **Put it back** (reassemble in the reverse order, from a parts list shuffled afresh each run). Find the part scores the share of questions answered right on the first tap; Put it back scores the share of steps placed right first time. On a device that cannot run 3D it falls back to a simple view: for four appliances the matching flat activity with the safety warnings above it, for the fan a parts list and the take-apart steps. It is **practice only and never feeds the pre-test, post-test or gain**. Each appliance is marked not yet reviewed by the teacher.

**The PCB layout lab** (added 4 to 5 November 2026) is a practice lab at `/labs/pcb`. Pressing **Check** runs ten rules (unrouted connections, short, clearance 0.5 mm, trace width 1.0 mm, annular ring 0.4 mm, board edge 1.0 mm, off-board, overlap, angle at multiples of 45 degrees, and the corner kept for the code text) and reports one warning, `dangling` (a trace end touching nothing), which does not fail a board. Only a passing board can be printed, and any edit after a pass locks printing until the next Check passes. It does not feed the gain.

**The eight performance tasks:**

| Id | Title | Kind | Modules |
|---|---|---|---|
| t1 | Assembly and testing of a regulated DC power supply | Individual | M1, M2 |
| t2 | Electronic circuit assembly and functional testing project | Group | M1, M2 |
| t3 | Servicing and functional testing of a motor operated or heating appliance | Individual | M3, M4 |
| t4 | Comprehensive servicing of rechargeable and electronic controlled lighting units | Group | M4 |
| t5 | Troubleshooting and servicing of a CCTV camera unit | Individual | M4, M5 |
| t6 | Fire alarm system inspection, troubleshooting and restoration project | Group | M6, M7 |
| t7 | Troubleshooting and servicing of an audio amplifier or control board | Individual | M8, M9 |
| t8 | Integrated system servicing of a motor controller with sensors and actuators | Group | M9 |

---

## 4. The research instruments

The app carries four instruments that all write to the same on-device store.

### 4.1 Pre-test and post-test (the learning-gain measure)

- **Design:** one group, measured before and after each module. The app has no control group and no random assignment of its own.
- **Item bank:** 56 multiple-choice items, four options each. They form **28 matched pairs, one pair per competency**. In each pair, item A is on the **pre-test (form A)** and item B is on the **post-test (form B)**. The two items in a pair test the same competency at the same difficulty with different questions, so a student cannot pass the post-test by remembering the pre-test.
- **Length:** each module's test has one item per competency of that module, so tests are short: 2 to 6 items (M1: 3, M2: 4, M3: 2, M4: 5, M5 to M8: 2 each, M9: 6).
- **No answers shown after the pre-test.** Test items have no written explanations, by design. Showing a student why they were wrong between the two measurements would teach them, which is exactly what the gain is trying to detect. Only the practice quizzes explain answers.
- **Blank answers count as wrong,** so both forms keep the same denominator.
- **A retake replaces the earlier sitting.** Each submission is one "run". Only the newest run of each test counts; retakes are not averaged.
- **The update prompt never interrupts a test.** The app withholds its "new version available" bar on the test and consent screens.

**How a gain is defined (this is the headline number, and it is deliberately narrow):**

For each competency, the student either got its single pre-test item right (1) or wrong (0), and the same for the post-test.

- **Gained = 1** only when the student was **wrong on the pre-test and right on the post-test, in that order**.
- A competency already answered correctly on the pre-test is **not** a gain (0).
- If either side was never taken, the gain is **blank** (not measurable), not zero.
- If the pre-test was taken **after** the post-test, it does not count as a before-and-after measurement, and the gain is blank. This stops a student raising their own gain by sitting the easier-looking form again at the end.

Because each competency is measured by **one item per side**, a competency-level result is a single right-or-wrong observation. Analysis at the level of a module or the whole course (for example, the proportion of competencies gained per student, or total pre-test versus total post-test correct) is more robust than reading any single competency on its own.

### 4.2 Formative quizzes (practice, not measurement)

84 items in the practice quizzes, with instant feedback. They are recorded, but they are **excluded from the gain**. A student can retake them as often as they like, and the quiz explains each option, so the formative counts measure engagement, not learning.

### 4.3 Performance task sheets

Students tick the steps they carried out and write notes. **These ticks are the student's own record, not evidence of performance.** The app deliberately does not turn ticks into a score. The teacher scores each task by watching the student work, on a blank marking grid the app exports (one row per student per rubric criterion, with the maximum points and an empty score column).

### 4.4 Evaluation survey (ISO/IEC 25010)

20 statements, **four for each of five quality characteristics** of ISO/IEC 25010, rated on a **five-point Likert scale** (1 strongly disagree to 5 strongly agree). The respondent also chooses a type (**student, teacher, or expert validator**) and may leave free-text comments.

| Characteristic | Items |
|---|---|
| Functional Suitability | fs1 The app covers the EPAS topics I need for this subject. fs2 The lessons cover what we were told we would study this term. fs3 The simulations behave the way the real equipment does. fs4 The app does what I expect it to do when I use it. |
| Reliability | rl1 The app keeps working without crashing or freezing. rl2 My answers and my progress are still there when I come back to it. rl3 The app keeps working when the internet connection drops. rl4 The app is ready to use whenever I open it. |
| Usability | us1 I could work out how to use the app without being taught. us2 It is easy to find the module or the lesson I am looking for. us3 The text and the diagrams are easy to read on my device. us4 The app looks clear and tidy rather than cluttered. |
| Performance Efficiency | pe1 The app opens quickly on my device. pe2 Screens and simulations respond without me having to wait. pe3 The app does not slow my device down while I am using it. pe4 The app works without taking up much space on the device. |
| Portability | po1 The app works on the device I normally use. po2 The app fits the screen of the device I use without zooming or scrolling sideways. po3 Getting the app open on my device was straightforward. po4 I could use this app in place of a printed module or handout. |

The survey covers five of the ISO/IEC 25010 characteristics, not all of them. The usual way to report it is a mean and standard deviation per item and per characteristic, with a verbal interpretation band, reported separately for each respondent type.

---

## 5. Consent and ethics

On first launch every student sees a consent screen before anything else in the app. It says, in summary:

- The app is part of a study the teacher is running on how well an interactive resource helps students learn EPAS.
- **What is recorded:** answers to the quizzes and tests, how the simulations were used, a participant code (for example `EPAS-CP52LL`) that identifies the work, and the student's name **only if they choose to give it**.
- **Where it goes:** everything stays on the device and nothing is sent anywhere. The teacher receives results only when the student chooses to export and hand them in. Students can take part without giving a name and can ask the teacher to remove their results at any time.
- **Declining:** students can still use the whole app; it is their coursework either way. Their work simply stays out of the study, and nothing of theirs is included in what the teacher reports.

Two buttons: **"I agree to take part"** and **"Use the app without taking part"**. The name is stored only when a student agrees.

**How the consent promise is enforced** (useful for the ethics section of the paper):

- Consent is decided **per student, not per file**. If a student hands in several files and they disagree about consent, that student is **excluded entirely** until they hand in one clean file. Consent is never inferred from which file is newer.
- A file from before the consent choice existed is treated as **not** consenting.
- The teacher's merge screen lists who was left out and why.
- The one output that includes non-consenting students is the **blank rubric marking grid**, because declining the study does not stop a student being marked as a class member. That grid carries nothing of theirs except the participant code.
- The teacher's merge screen is behind a PIN the teacher sets on first use (it is a light barrier, not strong security).

---

## 6. The data: files, columns and how to read them

### 6.1 How data moves

1. **Student:** opens Progress and saves `epas-<code>.json` (everything, lossless) and optionally a CSV copy for themselves. They hand the JSON file to the teacher (Bluetooth, USB, shared folder).
2. **Teacher:** opens the Teacher screen, loads all the students' JSON files at once, and downloads three files:
   - **`epas-class.csv`**: one row per **consenting** student, 141 columns. This is the analysis file.
   - **`epas-codebook.csv`**: what every column means.
   - **`epas-rubric-sheet.csv`**: the blank marking grid for the performance tasks (every student who handed in).

### 6.2 The 141 columns of `epas-class.csv`

| Group | Columns | Count |
|---|---|---|
| Identity and provenance | `participant_code`, `name`, `consented_at`, `in_study` (yes / no / unknown), `exported_at`, `files_from_student` | 6 |
| Pre, post and gain for each of the 28 competencies | `pre__m1-c1`, `post__m1-c1`, `gain__m1-c1`, ... `gain__m9-c6` | 84 |
| Survey answers | `sq_fs1` ... `sq_po4` (1 to 5) | 20 |
| Performance tasks | `task_t1_steps_done`, `task_t1_steps_total`, `task_t1_notes`, ... for t1 to t8 | 24 |
| Engagement | `lessons_completed`, `formative_attempted`, `formative_correct`, `sims_run`, `sims_distinct` | 5 |
| Survey context | `respondent` (student / teacher / expert), `comments` | 2 |
| | **Total** | **141** |

**Coding rules that matter for analysis:**

- `pre__`, `post__`: **1** correct, **0** wrong, **blank** not taken.
- `gain__`: **1** wrong before and right after, **0** otherwise, **blank** not measurable. Blank is missing data, not "no learning". Do not treat blanks as zeros.
- The competency key (for example `m4-c3`) is a short id; the codebook gives the full competency sentence for each.
- A row with only the identity columns filled means the student handed in a file the app could not read. Everything else is left blank rather than zero, because a zero is a score a student can earn.
- `formative_attempted` and `formative_correct` include repeats. A determined student can raise them without learning anything. They measure engagement.
- `sims_run` includes repeats and free practice in the Labs; `sims_distinct` counts different simulations used at least once. Once the 3D workbench and the PCB layout lab reach students, both can include them (each finished Find the part or Put it back run is one run, and `workbench` is a seventh distinct simulation; each Check press in the PCB layout lab is one run, and `pcb` is an eighth), so `sims_distinct` can reach 8 where it could reach 6 before.
- `task_*_steps_done` is self-reported and is 0 both for a sheet opened and left and a sheet never opened.
- `lessons_completed` counts learning outcomes marked complete (one outcome is one lesson). Since the November 2026 redesign an outcome is marked complete when the student finishes its practice quiz (checks the answers, then moves on); before it, a button on the quiz did the same. Per-item check marks for readings and labs are kept on the device for the student's progress display and are never exported.

**Practice in the Labs is kept apart from the gain.** Runs started from the Labs screen are recorded as practice, not as work on any module, and never feed the pre-test, post-test or gain columns.

### 6.3 Traps if you analyse the raw JSON rather than the class CSV

- The eight simulations record on different triggers: the 3D multimeter writes one record when a Test the parts run is submitted or when an analog run's last item is answered, and Free look, Practice and Read the analog meter's unfinished state write nothing (a version-less multimeter record predates 25 September 2026 and is the old five-part bench, which wrote one record when all five components had been judged); the power supply writes one per "Test" press; the troubleshooter writes one when a fault is named, right or wrong; match and hotspot write only when every item is answered, and sequence only when a full chain is checked; the 3D workbench writes one when the last Find the part question is answered or the last part is put back, and **Explore and Take apart write nothing**; the PCB layout lab writes one per Check press, and **Save PDF writes nothing**.
- **"Did the student succeed" is stored several ways:** troubleshooter `evidence.correct`, power supply `evidence.solved`, match, hotspot, the 3D workbench and the 3D multimeter's version 2 records `evidence.wrong.length === 0`, and the PCB layout lab `evidence.passed`. A multimeter record with no `evidence.version` predates 25 September 2026 and is the old five-part bench, which means success by `score === 1` instead; **never pool a version-less multimeter record with a version 2 one in the same analysis.** Do not compare `score` across simulation types.
- **A missing record is not proof of no engagement.** A partly done match or hotspot activity leaves no record at all.
- The simulation id alone does not identify the exercise (the troubleshooter is used for eight different appliances); use `evidence.scenario` or `evidence.activity` as well.
- **3D workbench records** have `simId: 'workbench'`, `moduleId: 'labs'` and `evidence` of `{ appliance, mode, wrong }`: `appliance` is `iron`, `lamp`, `fan`, `tv` or `control-board`; `mode` is `find` (Find the part) or `rebuild` (Put it back); `wrong` lists the question ids missed on the first tap, or the reassembly step ids not placed right first time. A run left before its end (a Find the part run before its last question, a Put it back before its last part) leaves no record. The simple view's flat activities record as ordinary `match` or `hotspot` runs, not as `workbench`.
- **PCB layout lab records** have `simId: 'pcb'`, `moduleId: 'labs'`, a `score` of 1 for a passing Check and 0 otherwise, and `evidence` of `{ version: 1, circuit, passed, attempt, errors: [{ kind, count }], unrouted }`: `circuit` is `starter`, `psu` or `flasher`. Read it with these in mind:
  - **Every Check press writes exactly one record,** passing or not. Save PDF, placing, routing and Undo write nothing.
  - **`attempt` counts every Check of that circuit on the device,** and Start over does not reset it, so a student who clears the board and begins again continues at the next number.
  - **A reloaded board is re-passed silently, with no record,** but only when that circuit already has a passed record. Otherwise it comes back unpassed and the student must press Check. The pass record is per circuit, not per board: pass, Start over, rebuild and reload can reach Print without a Check record for the new board. The print file re-checks the board itself, so it cannot be made from a board that does not pass.
  - **The `unrouted` error kind counts two things:** parts still in the tray and connections still to make. `evidence.unrouted` counts connections only, so `errors[{ kind: 'unrouted' }].count` can be larger than `evidence.unrouted`.
  - **A passing record can carry `dangling` warnings** in `errors`. A warning does not fail the board, so `passed: true` with a non-empty `errors` list is normal.
  - **Success is `evidence.passed`,** a fifth way success is encoded across the labs.
  - **These records reach the teacher in the JSON bundle only.** The class CSV has no PCB columns (the teacher's decision), so a `pcb` record is read from each student's JSON file.
  - **Saved boards are left out of the export.** The board a student was working on is stored on their phone in an optional `pcb` field and `toBundle` removes it, so the teacher sees what each Check found and never the layout.
- **3D multimeter records** have `simId: 'multimeter'` and, from 25 September 2026, `evidence.version: 2`. A **Test the parts** run has `evidence` of `{ version: 2, mode: 'test', size, seed, samples: [{ id, kind, value, fault, verdictOk, faultOk, readingOk }], mistakes: [{ sample, kind }], wrong }`: `size` is 5 for a lesson's embedded run or 8 from the Labs screen, each sample can earn up to three points (the verdict, the named fault, and a reading that matches the best-range display actually seen), and `mistakes` lists meter-handling mistakes (a probe plug in the wrong jack, measuring a charged capacitor before discharging it, judging a part without a suitable reading) as a measure kept separate from the score, not subtracted from it. A **Read the analog meter** run has `evidence` of `{ version: 2, mode: 'analog', seed, items: [{ id, fn, range, answer, given, ok }], wrong }`. In both, success is `evidence.wrong.length === 0`. **A record with no `evidence.version` is the old five-part multimeter trainer** retired on 25 September 2026: it means success by `score === 1` instead, has a different shape entirely, and must never be pooled with a version 2 record in the same figure.

---

## 7. Limitations and threats to validity to state honestly in the paper

These are known and were accepted deliberately. A reviewer is likely to raise several of them, so it is better that the paper raises them first.

1. **One group, no control.** Gains are before-and-after within the same students. Improvement cannot be attributed to the app alone rather than to classroom teaching, maturation, or the teacher's own lessons running in parallel.
2. **One item per competency per test.** Each competency's pre and post result is a single right-or-wrong answer. Competency-level results are noisy; module-level and whole-course summaries are sturdier. Four-option multiple choice also allows a 25 percent guessing rate.
3. **A small, known test-taking edge.** Absolute words ("always", "never", "only", "cannot") appear in about 30 percent of wrong options against about 11 percent of right answers. A student who ignores absolutely-worded options and guesses among the rest scores about 33 percent instead of 25 percent. Several larger shortcuts of this kind were found and removed during development (right answers bunched on one letter, the right answer usually the longest option, pairs of unequal difficulty, answer pools listed in answer order, lab descriptions that named the answers, and in the 3D workbench's Find the part a red safety outline that marked answers and a numbered parts list drawn in the same order as Explore's named list, and in its Put it back a parts list in take-apart order, which tapped from the bottom up rebuilt the fan without a mistake).
4. **The answer keys are not secret.** The app works offline with no server, so every test key ships inside the app, and the source code is public on GitHub. A determined, technically able student could find the keys, and the on-device data can be edited in browser developer tools. No offline app can prevent this.
5. **Self-reported task data.** Performance task ticks are the student's own claims; only the teacher's rubric scores are an assessment.
6. **Engagement counts can be inflated** by repeating quizzes and simulations.
7. **Content review status.** The app declares no review status: the "not yet reviewed by your teacher" banner and the `teacherReviewed` field were removed from every module and from the 3D workbench in the November 2026 course redesign (section 8), because nobody reviews the lessons after the safety read described next. Every module was rewritten into short readings, and each rewritten procedure had a recorded **safety read** by a separate reviewing session that did not write it (`docs/redesign/safety-reads/m1.md` to `m9.md`, nine files): it listed every safety sentence and power transition the old lesson made, traced the power state step by step, checked that no safety line bans a measurement the outcome requires, and answered every formative item from the new text. The lessons were drafted from the competencies, and they are not a substitute for the teacher's own reading. Students may act on procedures near live mains voltage, so the teacher's reading of safety-critical content (especially the eight task sheets, which are frozen and were not rewritten) is part of the method, not an optional extra. Several questions the reads left to the teacher (task sheet wording, two scenario scoring choices, a missing fuse in the module 2 build) are listed in the redesign's handover notes. The five 3D workbench appliances no longer carry a flag or a warning either; four of them have take-apart steps that discharge a charge-holding part. **[fill in: date the teacher read the task sheets and the modules]**
8. **Known content gaps:** no module teaches electrostatic discharge (ESD) precautions, although one task brief names them; one decoy fault in the motor control board scenario ("Open relay coil") is mislabelled and cannot be reached.
9. **Device testing.** The website was checked live in a browser and offline. The Android app was built and verified (version, signing, contents) but has not yet been installed and tested on a real phone by the developer. **[fill in: any field testing done in class]**
10. **The multimeter lab does not score polarity identification as a separate skill.** A polar part (electrolytic capacitor, rectifier, signal diode, LED) is drawn facing either way at random, independent of whether it is good or faulty, and both its leads are labelled neutrally, "Lead 1" and "Lead 2", never by polarity. Scoring accepts a reading taken with the probes clipped either way round, so a Test the parts run measures whether a student can judge a part and read the meter, not whether they can also tell which lead is which by eye.
11. **Mid-study version changes.** On 18 September 2026 the app's visual design was replaced (see section 8). Scoring, recording, consent and content did not change, but if data collection spans that date, note it. The November 2026 course redesign (see the version history in section 8) changed the structure students move through, not the instruments. The 3D workbench lab (built 24 September 2026) adds practice records that raise `sims_run` and `sims_distinct` for students who use it; if data collection spans its release, compare engagement counts across that date with care. The multimeter trainer was rebuilt as a 3D lab on 25 September 2026 (section 8); the `simId` stays `multimeter`, but its records changed shape and how success is read from them, so a data set spanning that date must not pool the old and new record shapes.

---

## 8. Version history relevant to the method

| Date | Change | Affects the data? |
|---|---|---|
| 2026-09-06 | Design specification approved | No |
| 2026-09-13 | All nine modules, simulations, assessment layer, survey, export, task sheets and labs complete | Defines the instruments |
| 2026-09-16 | First public deployment to GitHub Pages; offline check passed | No |
| 2026-09-16 | Android app 1.0 and single HTML file produced for offline students | No |
| 2026-09-18 | Visual redesign ("Shadow Board": a workshop pegboard look; "Service Mode": a pixel-art repair shop inside the eight troubleshooting labs). Android app 1.1. | **No.** Visual only. No scoring rule, stored field, export column, consent rule, item or lesson text changed. |
| 2026-09 | 3D workbench lab added (five appliances, four modes), in the Labs only. Built 24 September; not yet deployed or in the Android app at the time of writing. **[fill in: date it reached students]** | **Not the gain.** No test item, lesson, consent rule, export column or existing exercise's scoring changed. Its practice runs count toward `sims_run` and `sims_distinct` only. |
| 2026-09-25 | The multimeter trainer rebuilt as a 3D lab, reusing the Workbench's WebGL renderer, in four modes (Free look, Practice, Test the parts, Read the analog meter). New records carry `evidence.version: 2` and mean success by `evidence.wrong.length === 0`; a version-less record is the retired five-part trainer and still means success by `score === 1`. Not yet deployed or in the Android app at the time of writing. **[fill in: date it reached students]** | **Not the gain.** No test item, lesson or consent rule changed. `simId` stays `multimeter`, so `sims_run` and `sims_distinct` are unaffected, but the two record shapes must not be pooled in the same analysis. |
| 2026-11-05 | PCB layout lab added (three circuits), in the Labs only and linked from the Task 1 and Task 2 sheets. Built 4 to 5 November; not yet deployed at the time of writing. **[fill in: date it reached students]** | **Not the gain.** No test item, lesson, consent rule, export column or existing exercise's scoring changed. It adds `simId: 'pcb'` practice records to `sims`, which raise engagement counts for students who use it. |
| 2026-11 | Course redesign ("Warm Paper"). Every module rewritten from one lesson per outcome into short readings, embedded labs and a practice quiz, with an outline, a progress scale and a bench task row; the test runs in its own screen; a module's readings, labs and practice quiz stay locked until its pre-test has been taken. The "not yet reviewed" banner and `teacherReviewed` field removed (limitation 7). Dark mode removed. Built November 2026; not yet deployed or in the Android app at the time of writing. **[fill in: date it reached students]** | **Not the instruments.** The 84 formative items, the 56 test items, the competency wording, the survey, the task sheets, every scoring rule, the consent rule and every export column are unchanged and held by a content freeze, and the record shape of every lab is unchanged. What did change: lesson text (rewritten, each procedure safety read), the order a student meets things in (pre-test before any lesson), `lessons_completed` now ticks on finishing the practice quiz, two fault-lab test point descriptions (the electric fan's and the flat iron's cord test; wording only, every score proven identical), and the Free look practice part of the meter lab (8.2 kilohm instead of 4.7 kilohm, because 4.7 kilohm was a quiz item's case). Compare engagement counts across this date with care, as for the labs above. |

---

## 9. Technical facts, for the methods or system description

- **Type:** installable progressive web app (PWA), also packaged as an Android app with Capacitor and as a single self-contained HTML file.
- **Built with:** React 19, TypeScript (strict mode), Vite, Tailwind CSS v4, React Router, `vite-plugin-pwa` with Workbox, and three.js (WebGL) for the app's two 3D labs, the Workbench and the multimeter, bundled with the app rather than downloaded and each lazy-loaded into its own chunk only when that lab opens.
- **Offline:** a service worker precaches every file on first load (26 files, including 11 font files and both 3D labs' code). A build check fails if any file is missing from the precache.
- **Storage:** the browser's local storage on the device, under one key. No server, no database, no accounts, no analytics.
- **Updates:** when a new version is published, students are offered it with a button; it never reloads on its own, and never during a test.
- **Quality assurance:** 1,393 automated tests across 68 test files. Many of these suites are "guard" suites that walk the whole content set and fail the build on authoring mistakes: a content freeze that pins the quiz items, the 56 test items, the competency wording, the eight task sheets, the survey and the embedded labs by hash, so a redesign cannot change them without a test failing; a course guard that holds every reading and lab (no title, section name, heading or learning line naming an answer, no reading reusing a test item's case, length caps, no dash characters); scenario scores pinned so a reworded test point cannot move a score; a guard that only one file may touch the browser's storage; answer-key distribution within each test form, item-length tells, matched-pair structure (56 items, one A and one B per competency), competency wording matching the Budget of Work exactly, no lab card naming its own answers, the consent filter, the CSV columns agreeing with the codebook, for the 3D workbench the unplug step first, discharge before any charge-holding part comes out, and no Find the part question or parts list giving away its answer, and for the 3D multimeter a balanced generated run, no part's model or flat drawing revealing its fault, no lead named by its polarity, and no part finish sitting near the safety red, and for the PCB layout lab every circuit routing on one layer, the board check's thresholds, no label or message telling a student where to route, a print file that is ASCII, true scale and inside the safe area, and no finished layout under `src/`.
- **Accessibility:** large touch targets (44 px minimum), visible keyboard focus, reduced-motion support, honouring of the reduced-transparency, more-contrast and forced-colours settings, one light theme (there is no dark mode), high-legibility body font (Atkinson Hyperlegible Next).
- **Visual design:** "Warm Paper", a calm light theme in the manner of a well-made book: a warm off-white ground, white surfaces, near-black ink, one blue accent for links and "you are here", and a progress scale of ticks (one per item) instead of a bar. A module is a short course with an outline: readings, labs, a practice quiz and a bench task, and the test appears alone on its own screen with no feedback. The eight fault-diagnosis labs keep "Service Mode", a pixel-art repair shop, and the meter and power supply panels keep their dark instrument skin. Red is reserved for safety warnings only; a wrong answer is never shown in red. (Until November 2026 the look was "Shadow Board", a workshop pegboard with a tool per module.)

---

## 10. How to help with this research (for the AI assistant)

- Treat the **pre-test/post-test per competency** as the learning-gain instrument and the **ISO/IEC 25010 survey** as the acceptability instrument. The formative quizzes, simulation counts and task ticks are engagement or process data, not outcome measures.
- Use the **codebook** (`epas-codebook.csv`) to decode column names. Never treat a blank as a zero.
- Keep the gain definition exactly as stated in section 4.1 (wrong then right, in that order). Do not redefine it as post minus pre on a score, which would count competencies already known.
- Report the limitations in section 7 rather than overstating the design. Do not claim causation from a one-group design.
- The curriculum authority is the DepEd TechPro Grade 12 EPAS Budget of Work, not TESDA NC II.
- When quoting the app in the paper, cite the live URL (https://janrennarle.github.io/epas-app/) and the public repository.
- Ask the researcher for anything marked **[fill in]** instead of guessing: title, school, sample size, section, school year, data collection dates, review dates, and field testing.
