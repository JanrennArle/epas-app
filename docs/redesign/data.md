# data.md: the content model and the storage change

Written 2026-11-13 by the planner. Source facts were checked against `src/lib/types.ts`,
`src/content/m1.ts`, `src/content/bank/m1.ts`, `src/lib/updates.ts` and the type declarations of
`src/lib/store.ts`. Everything else is marked (find) in `plan.md`.

## 1. In one paragraph

A learning outcome stops being "one lesson and a quiz" and becomes **an ordered list of typed items**
(readings and labs) followed by its unchanged quiz. A pure engine, `src/lib/course.ts`, turns a module
into the outline the player shows, and during the transition it can also derive that outline from the
old lesson shape, so the new app works on day one and the lessons are rewritten module by module
afterwards. The store gains one optional field. `schemaVersion` stays 1. Nothing the research reads
moves.

## 2. Type changes (`src/lib/types.ts`)

All additive, except the removal of `teacherReviewed` (R6).

```ts
export type Block =
  | { kind: 'text'; md: string }
  | { kind: 'figure'; src: string; alt: string; caption?: string }   // unused, kept
  | { kind: 'safety'; md: string }
  | { kind: 'note'; md: string }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'steps'; title?: string; items: string[] }               // title is new, optional
  | { kind: 'interactive'; simId: string; config?: Record<string, unknown> }   // legacy lessons only
  | { kind: 'heading'; text: string }                                // new: an h2 inside a reading
  | { kind: 'example'; title: string; given: string; steps: string[]; result: string }   // new
  | { kind: 'diagram'; diagramId: string; alt: string; caption?: string }                // new
  | { kind: 'terms'; items: { term: string; meaning: string }[] }                        // new

export interface ReadingItem {
  kind: 'reading'
  id: string            // unique within the outcome: 'r1', 'r2'
  title: string
  learn: string[]       // "What you'll learn", 2 to 4 lines
  blocks: Block[]       // never contains 'interactive'
  summary: string[]     // "Key points", 3 to 5 lines
  minutes?: number      // override only; normally computed
}

export interface LabItem {
  kind: 'lab'
  id: string            // 'lab1', 'lab2'
  title: string
  minutes: number       // authored
  simId: string
  config?: Record<string, unknown>
  brief: string
}

export type OutcomeItem = ReadingItem | LabItem

export interface LearningOutcome {
  id: string
  title: string              // the Budget of Work wording, unchanged
  name?: string              // new: short student-facing section name
  lessons?: Lesson[]         // legacy shape. Exactly one of `lessons` and `items` is present
  items?: OutcomeItem[]      // new shape
  quiz: QuizItem[]           // unchanged
}

export interface Module {
  id: string
  week: string
  title: string
  tint: string               // kept: two frozen lab diagrams read the tint tokens
  competencies: string[]
  // teacherReviewed: removed (R6)
  outcomes: LearningOutcome[]
}
```

`md` strings stay plain text. `BlockRenderer` renders them as a paragraph today, with no markdown, and
the rewrite does not add markdown. `Lesson` stays until the last module is rewritten, then it and
`lessons` are deleted (plan, Phase 6 last task).

`teacherReviewed` is also removed from the Workbench appliance type in `src/lib/workbench.ts`, the five
files in `src/content/workbench/`, the fixture in `tests/workbench.test.ts`, and the warning at
`src/interactives/workbench/Workbench.tsx` near line 300. That warning is the one edit made inside a
simulation.

## 3. The course engine (`src/lib/course.ts`, new)

Pure, total, dependency-free, unit-tested like the other engines. It replaces `src/lib/board.ts`, which
is deleted with its tests once Home no longer uses it.

```ts
export type ItemKind = 'pretest' | 'reading' | 'lab' | 'quiz' | 'task' | 'posttest'

export interface CourseItem {
  key: string            // unique within the module, stable: see the key table
  kind: ItemKind
  title: string
  meta: string           // "Reading • 5 min", built here so every surface says the same thing
  minutes: number | null // null for tests and tasks
  counts: boolean        // false for bench tasks
  route: string          // hash route of the item
  outcomeId?: string
}
export interface CourseSection { id: string; name: string; competency?: string; items: CourseItem[] }

/** What the engine needs to know about one student and one module. Built by the caller from store.ts. */
export interface ModuleFacts {
  preTaken: boolean; postTaken: boolean
  completedOutcomes: string[]
  itemsDone: Record<string, string>
}
export type ItemState = 'done' | 'todo' | 'locked'

export function moduleOutline(m: Module, tasks: PerformanceTask[], testLength: number): CourseSection[]
export function itemState(item: CourseItem, facts: ModuleFacts): ItemState
export function moduleProgress(outline: CourseSection[], facts: ModuleFacts): { done: number; total: number; minutesLeft: number; complete: boolean }
export function nextItem(outline: CourseSection[], key: string): CourseItem | null
export function prevItem(outline: CourseSection[], key: string): CourseItem | null
export function firstOpenItem(outline: CourseSection[], facts: ModuleFacts): CourseItem | null
export function continueTarget(all: { module: Module; outline: CourseSection[]; facts: ModuleFacts }[]): { moduleId: string; item: CourseItem | null; state: 'first-run' | 'in-progress' | 'next-module' | 'complete' }
export function estimateMinutes(r: ReadingItem): number
export function proseWords(r: ReadingItem): number
```

**Item keys and routes**

| Item | `key` | Route |
|---|---|---|
| Pre-test | `pre` | `/m/<m>/test/<the phase segment the app uses today>` (find in `App.tsx` and `Assessment.tsx`) |
| Reading, Lab | `<outcomeId>/<itemId>` | `/m/<m>/lo/<outcomeId>/<itemId>` |
| Practice quiz | `<outcomeId>/quiz` | `/m/<m>/lo/<outcomeId>/quiz` |
| Bench task | `task/<taskId>` | `/m/<m>/task/<taskId>` |
| Post-test | `post` | as the pre-test |

`quiz` is therefore a reserved item id; the guard rejects a reading or lab called `quiz`.

**Rules the engine owns, each with tests written first**

- **Order:** "Get started" (pre-test), one section per outcome in `outcomes` order (its items, then its
  quiz), "Finish the module" (bench tasks, then post-test).
- **Task placement:** a task appears in the module that is **last** in its `modules` list (R17).
  `preparesFor(m, tasks)` returns the tasks that list the module but live later.
- **Done:** tests by `preTaken` and `postTaken`; a quiz by `completedOutcomes`; a reading, lab or task
  by `itemsDone[key]`.
- **Locked:** a reading, lab or quiz is locked when `preTaken` is false and the item is not done. The
  post-test is locked when `preTaken` is false. The pre-test and bench tasks are never locked.
- **Progress:** counts items with `counts: true`. `complete` is `done === total`.
- **Minutes:** `estimateMinutes` is `max(2, round(proseWords / 90))` plus 1 for each `steps` block and
  each `table`, unless `minutes` is set. 90 words a minute is slow on purpose: technical English as a
  second language, on a phone, at a bench. A quiz is `ceil(items * 1.5)` minutes for "minutes left";
  its meta line shows the question count instead. Tests and tasks contribute 0 to "minutes left".
- **Legacy derivation** (an outcome with `lessons`): each `Lesson` becomes a reading with `id` and
  `title` from the lesson, empty `learn` and `summary`, and its blocks without the `interactive` ones.
  Each `interactive` block becomes a lab that follows that reading: id `<lessonId>-lab<n>`, the same
  `simId` and `config`, minutes and title from the table below, empty `brief`.

| `simId` | Legacy lab title | Minutes |
|---|---|---|
| `multimeter` | Multimeter lab | 15 |
| `psu` | Power supply lab | 8 |
| `troubleshoot` | Fault finding lab | 10 |
| `match`, `hotspot`, `sequence` | Activity | 5 |
| `workbench`, `pcb` (not embedded in lessons today) | 3D Workbench, PCB layout lab | 15 |

The legacy titles are subjects, not answers, by construction. When an outcome is rewritten its item ids
change (`l1` becomes `r1`, `r2`, `lab1`), so an `itemsDone` key written against the legacy id stops
matching. That is acceptable only because no class has started (R1) and the rewrite ships with the
redesign. If that stops being true, keep the old id on the first reading of each rewritten outcome.

## 4. Migration: by hand, with no script

| Step | What | How |
|---|---|---|
| 1 | The app works on the old content | The legacy derivation in `course.ts`. No content file is edited |
| 2 | Each module is rewritten | By hand, one module per task, following `lessons.md`. `lessons` is replaced by `items`, and `name` is added. The `quiz` arrays are not touched |
| 3 | The legacy path is deleted | After the ninth module: `Lesson`, `lessons?`, the derivation and the `interactive` block kind are removed, and the guard requires `items` everywhere |

A script could only do the mechanical cut, and the engine already does that at run time. The rest is
writing, which a script cannot do. So there is no migration script (R19).

## 5. Storage (`src/lib/store.ts`)

One additive, optional field inside `schemaVersion: 1`:

```ts
export interface ModuleProgress {
  started?: string
  completedOutcomes: string[]
  /**
   * Items the student marked done, by course item key, with when. Readings, labs and bench tasks only:
   * tests and quizzes are derived from attempts and completedOutcomes. A convenience for the student,
   * not a record: the export leaves it out. Optional, so a store written before the redesign loads
   * unchanged.
   */
  itemsDone?: Record<string, string>
}

export function markItemDone(moduleId: string, key: string): void   // idempotent; keeps the first timestamp
export function itemsDone(moduleId: string): Record<string, string> // {} for a missing or damaged field
```

Why this needs no version bump: `migrate()` returns a version 1 payload as it is, so an old store loads
with the field absent, and a new store read by an older cached bundle carries a field that bundle never
looks at. The worst case is an old bundle rewriting a `ModuleProgress` without the field, which loses
check marks and no research data. The stale-bundle hazard in `CLAUDE.md` is about a bundle meeting a
schema number it does not know; the number does not change. `SCHEMA_VERSION` stays 1 and
`STORAGE_KEY` stays `epas.v1`.

Rules:

- `itemsDone` is read through `itemsDone()` only, which returns `{}` when the field is missing, not an
  object, or holds non-string values. A damaged field costs the check marks and never the store.
- Nothing else is stored. The outline's open or closed state, the open sections and the lab's
  full-screen flag are React state.
- `markOutcomeComplete`, `recordAttempt`, `recordSim`, `setTaskProgress` and `setConsent` are called
  exactly where they are called today.
- `started` is set as it is today (find in `store.ts` what sets it) and is not given a new meaning.

## 6. What must stay byte-identical

`tests/content-freeze.test.ts` is written in Phase 0, **before any other change**, and pins a SHA-256
of the canonical JSON of each of these as they are on `master`:

| Frozen | Why |
|---|---|
| `src/content/bank/*`: all 56 items, every field | The pre-test and post-test are the instrument |
| Every formative `QuizItem` in `m1.ts` to `m9.ts`: id, kind, competency, stem, options, answer, rationale, steps (one hash per module, of the `quiz` arrays in outcome order) | Formative scores are exported, and R20 |
| `competencies` of every module, and every module id and outcome id | They key attempts, `completedOutcomes`, the gain and the export |
| The eight task sheets: id, kind, title, brief, modules, safety, steps, rubric | `tests/tasks.test.ts` quotes the Budget of Work |
| The twenty survey items | Column names |
| The list of every `interactive` block as (module id, outcome id, `simId`, canonical `config`) | A rewritten `lab` item must pass the simulation exactly what the old block passed, or its `SimRecord` changes. `simId` alone does not identify an exercise (`CARRY-FORWARD.md`) |

Also unchanged, held by the existing suites: the 141 export columns, the codebook, the bundle
(`tests/export.test.ts`), the consent rule (`tests/merge.test.ts`), `Attempt` and `SimRecord`, every
engine in the `CLAUDE.md` table, and `src/lib/diagnose.ts`.

The freeze test is mutation-checked when written: change one character of one option, see it fail,
change it back. It stays in the suite after the redesign.

## 7. The new content guard (`tests/course-content.test.ts`)

Walks all nine modules. Extend this file rather than adding per-module assertions.

- Each outcome has exactly one of `lessons` and `items`. (After Phase 6: `items` only.)
- New-format outcome: at least one reading; every lab comes after at least one reading; at least one
  `example` block; no `interactive` block; item ids unique and none is `quiz`.
- Reading: title 60 characters or fewer; `learn` 2 to 4; `summary` 3 to 5; `proseWords` 500 or fewer;
  each `steps` block 9 items or fewer; each `table` 8 rows or fewer; `estimateMinutes` from 2 to 10.
- Lab: `simId` resolves in the registry; `brief` is not empty; minutes from 5 to 20.
- Every `diagramId` resolves in `src/content/diagrams/`.
- No U+2014 and no U+2013 in any string of any item, name or diagram text.
- **Surfaces do not carry answers.** For each module, take the keyed option text of every formative
  `mcq` and every bank item, lower-cased. No reading title, lab title, outcome `name`, `learn` line, lab
  `brief` or diagram caption may contain one of them. Options shorter than 12 characters are checked as
  whole words. Mutation-check it with the escaping trap in mind (`CLAUDE.md`: a word boundary written
  with one backslash in a template literal is a backspace).
- **Readings do not reuse bank cases.** No reading text contains a bank stem or a bank keyed option
  verbatim.
- Each outcome's `name`, where present, is unique within the module.
- Every competency line the module page prints equals a string in `module.competencies`.

What no test can hold, and the safety read must: the power state of each step, a safety block that bans
a required technique, a positive list, reused numbers from the bank, and whether each quiz item is
answerable from the new text.

## 8. Approved by the teacher

Approved on 2026-11-13, recorded in `decisions.md` as A5 to A7. In short:

1. **Data model:** the new block kinds, `items` and `name` on an outcome, and the removal of
   `teacherReviewed` from modules and from the 3D Workbench.
2. **Storage:** the optional `itemsDone` field, inside schema version 1, never exported.
3. **Bench tasks** shown in the last module of their list rather than in every module that names them.
