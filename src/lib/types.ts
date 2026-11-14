export type Block =
  | { kind: 'text'; md: string }
  /** Unused today, kept. */
  | { kind: 'figure'; src: string; alt: string; caption?: string }
  | { kind: 'safety'; md: string }
  | { kind: 'note'; md: string }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'steps'; title?: string; items: string[] }
  /** Legacy lessons only. A `ReadingItem` never holds one; a lab is a `LabItem`. */
  | { kind: 'interactive'; simId: string; config?: Record<string, unknown> }
  /** An h2 inside a reading. */
  | { kind: 'heading'; text: string }
  | { kind: 'example'; title: string; given: string; steps: string[]; result: string }
  | { kind: 'diagram'; diagramId: string; alt: string; caption?: string }
  | { kind: 'terms'; items: { term: string; meaning: string }[] }

export type QuizItem =
  | { kind: 'mcq'; id: string; competency: string; stem: string; options: string[]; answer: number; rationale: string[] }
  | { kind: 'truefalse'; id: string; competency: string; stem: string; answer: boolean; rationale: string }
  | { kind: 'order'; id: string; competency: string; stem: string; steps: string[] }

/** The legacy lesson shape. Deleted with `lessons` once every module is rewritten into `items`. */
export interface Lesson {
  id: string
  title: string
  blocks: Block[]
}

export interface ReadingItem {
  kind: 'reading'
  /** Unique within the outcome: 'r1', 'r2'. */
  id: string
  title: string
  /** "What you'll learn", 2 to 4 lines. */
  learn: string[]
  /** Never contains an 'interactive' block. */
  blocks: Block[]
  /** "Key points", 3 to 5 lines. */
  summary: string[]
  /** An override only; normally computed. */
  minutes?: number
}

export interface LabItem {
  kind: 'lab'
  /** Unique within the outcome: 'lab1', 'lab2'. */
  id: string
  title: string
  /** Authored, not computed. */
  minutes: number
  simId: string
  config?: Record<string, unknown>
  brief: string
}

export type OutcomeItem = ReadingItem | LabItem

export interface LearningOutcome {
  id: string
  /** The Budget of Work wording, unchanged. */
  title: string
  /** A short student-facing section name. */
  name?: string
  /** The legacy shape. Exactly one of `lessons` and `items` is present. */
  lessons?: Lesson[]
  /** The new shape. */
  items?: OutcomeItem[]
  quiz: QuizItem[]
}

export interface Module {
  id: string
  week: string
  title: string
  /** Kept: two frozen lab diagrams read the tint tokens. */
  tint: string
  competencies: string[]
  outcomes: LearningOutcome[]
}

/** Which of the two matched forms an item belongs to. A is the pre-test. */
export type FormId = 'A' | 'B'

/**
 * A pre-test or post-test item. Always multiple choice, so the two forms
 * match on format as well as on competency. Carries no rationale: showing
 * a student why an answer was wrong between the pre-test and the post-test
 * would teach them, which is exactly what the gain is trying to measure.
 */
export interface BankItem {
  id: string
  moduleId: string
  competency: string
  form: FormId
  /** Matched pair key. The A and B items for one competency share it. */
  pair: string
  stem: string
  options: string[]
  answer: number
}

export type SurveyCategory =
  | 'Functional Suitability'
  | 'Reliability'
  | 'Usability'
  | 'Performance Efficiency'
  | 'Portability'

/** Who is answering. The paper reports the three groups separately. */
export type RespondentType = 'student' | 'teacher' | 'expert'

/**
 * One ISO/IEC 25010 evaluation statement, answered on a five point Likert
 * scale. The id is the CSV column name, so it must stay stable once data
 * has been collected: changing it silently renames a column mid-study.
 */
export interface SurveyItem {
  id: string
  category: SurveyCategory
  text: string
}

/** One line of a performance task rubric, scored by the teacher, not the app. */
export interface RubricRow {
  criterion: string
  /** What full marks looks like, shown to the student from the start. */
  descriptor: string
  points: number
}

/**
 * One Budget of Work performance task. `brief` is quoted from the Budget of
 * Work rather than paraphrased, because the task is the curriculum's and a
 * student should be able to match what they read here to what their teacher
 * was given.
 */
export interface PerformanceTask {
  id: string
  kind: 'individual' | 'group'
  title: string
  /** Quoted from the Budget of Work. */
  brief: string
  /** Modules whose lessons prepare a student for this task. */
  modules: string[]
  safety: string[]
  steps: string[]
  rubric: RubricRow[]
  /** A lab the sheet links to, by its id in `src/content/labs.ts`: 'pcb' for the PCB layout lab. */
  lab?: string
}
