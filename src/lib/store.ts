import { restoreBoard } from './pcb'
import type { Board, BoardCircuitId } from './pcb'
import type { ModuleFacts } from './course'

export const STORAGE_KEY = 'epas.v1'
export const SCHEMA_VERSION = 1

export type AttemptContext = 'formative' | 'pretest' | 'posttest'

export interface Attempt {
  itemId: string
  moduleId: string
  competency: string
  correct: boolean
  at: string
  context: AttemptContext
  /** Identifies one sitting. Absent on records written before runs existed. */
  runId?: string
}

export interface SimRecord {
  simId: string
  moduleId: string
  /** Fraction 0..1. */
  score: number
  at: string
  evidence: Record<string, unknown>
  /** Identifies one sitting. Absent on records written before runs existed. */
  runId?: string
}

export interface ModuleProgress {
  /** When the module's first outcome was completed. Set by `markOutcomeComplete` only. */
  started?: string
  completedOutcomes: string[]
  /**
   * Items the student marked done, by course item key, with when. Readings, labs and bench tasks only:
   * tests and quizzes are derived from attempts and completedOutcomes. A convenience for the student,
   * not a record: the export leaves it out. Optional, so a store written before the redesign loads
   * unchanged, and read through `itemsDone()` only.
   */
  itemsDone?: Record<string, string>
}

/**
 * What a student recorded against one performance task. Ticks are the
 * student's own record of what they did, not evidence that they did it: a
 * student can tick a step they skipped. The teacher's rubric score is the
 * assessment, and the export labels these as engagement for that reason.
 */
export interface TaskProgress {
  /** Indices of the steps the student has ticked. */
  checked: number[]
  notes?: string
  /** When the sheet was last touched. */
  at?: string
}

export interface StoreV1 {
  schemaVersion: 1
  participant: { code: string; name?: string; consentedAt?: string; research?: boolean }
  modules: Record<string, ModuleProgress>
  attempts: Attempt[]
  sims: SimRecord[]
  survey?: Record<string, number | string>
  tasks?: Record<string, TaskProgress>
  /**
   * The board a student was laying out, one per circuit, so closing the tab
   * does not lose it. Work in progress rather than a record: the teacher's
   * export leaves it out, and a check's outcome lives in `sims` instead.
   * Optional, so a store written before the PCB lab loads unchanged.
   */
  pcb?: Partial<Record<BoardCircuitId, Board>>
}

function newCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  for (const b of bytes) out += alphabet.charAt(b % alphabet.length)
  return `EPAS-${out}`
}

function freshState(code = newCode()): StoreV1 {
  return {
    schemaVersion: SCHEMA_VERSION,
    participant: { code },
    modules: {},
    attempts: [],
    sims: [],
  }
}

function migrate(raw: unknown): StoreV1 {
  if (typeof raw !== 'object' || raw === null) return freshState()
  const r = raw as Record<string, unknown>

  if (r.schemaVersion === 1) return r as unknown as StoreV1

  // Version 0 stored a flat participantCode and no modules map.
  if (r.schemaVersion === 0) {
    const code = typeof r.participantCode === 'string' ? r.participantCode : newCode()
    const base = freshState(code)
    if (Array.isArray(r.attempts)) base.attempts = r.attempts as Attempt[]
    if (Array.isArray(r.sims)) base.sims = r.sims as SimRecord[]
    return base
  }

  return freshState()
}

export function loadState(): StoreV1 {
  let raw: string | null = null
  let parsed: unknown
  try {
    raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) {
      const s = freshState()
      saveState(s)
      return s
    }
    parsed = JSON.parse(raw)
  } catch {
    // Storage blocked (raw is still null), or a payload that is not JSON. The second is a
    // student's data in a form this bundle cannot read: keep the raw string, as for an unknown
    // version below, before the fresh state replaces it.
    salvage(raw)
    const s = freshState()
    saveState(s)
    return s
  }
  const migrated = migrate(parsed)
  if (migrated !== parsed) {
    salvage(raw)
    saveState(migrated)
  }
  return migrated
}

/** Keeps a payload this bundle cannot read under `epas.v1.unreadable.<timestamp>`, so a teacher can recover it. */
function salvage(raw: string | null): void {
  if (!raw) return
  try {
    localStorage.setItem(`${STORAGE_KEY}.unreadable.${Date.now()}`, raw)
  } catch {
    // Storage full or blocked. Nothing more can be kept; the app carries on rather than crashing.
  }
}

export function saveState(s: StoreV1): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
  } catch {
    // Storage full or blocked. The session continues in memory rather than
    // crashing a student mid-quiz.
  }
}

function update(fn: (s: StoreV1) => void): void {
  const s = loadState()
  fn(s)
  saveState(s)
}

export function recordAttempt(a: Attempt): void {
  update(s => { s.attempts.push(a) })
}

export function recordSim(r: SimRecord): void {
  update(s => { s.sims.push(r) })
}

export function markOutcomeComplete(moduleId: string, outcomeId: string): void {
  update(s => {
    const m = s.modules[moduleId] ?? { completedOutcomes: [], started: new Date().toISOString() }
    // An entry made by `markItemDone` has no start time, because a check mark is not the start
    // `started` has always recorded. The first completed outcome still sets it, as it did before.
    if (m.started === undefined) m.started = new Date().toISOString()
    if (!m.completedOutcomes.includes(outcomeId)) m.completedOutcomes.push(outcomeId)
    s.modules[moduleId] = m
  })
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/**
 * A clean copy of a stored `itemsDone`, or `{}` when it is missing, not an object, or holds any value
 * that is not a string. All or nothing on purpose: a map with one bad value was written by something
 * other than `markItemDone`, so none of it is trusted. Own keys only, built with `defineProperty` so a
 * key such as `__proto__` stays an entry and never becomes a prototype.
 */
function cleanItemsDone(v: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  if (!isPlainObject(v)) return out
  for (const [k, at] of Object.entries(v)) {
    if (typeof at !== 'string') return {}
    Object.defineProperty(out, k, { value: at, enumerable: true, writable: true, configurable: true })
  }
  return out
}

/**
 * The items of one module the student marked done, by course item key, with when. `{}` for a module
 * with none, and for a missing or damaged field or module entry: a damaged field costs the check marks
 * and never the store. The result is a copy.
 */
export function itemsDone(moduleId: string): Record<string, string> {
  const modules: unknown = loadState().modules
  if (!isPlainObject(modules) || !Object.prototype.hasOwnProperty.call(modules, moduleId)) return {}
  const m = modules[moduleId]
  return isPlainObject(m) ? cleanItemsDone(m.itemsDone) : {}
}

/**
 * Marks a reading, lab or bench task done. Idempotent, and keeps the first timestamp: marking the same
 * item again changes nothing. Creates the module's progress when there is none, with no outcome
 * completed and no start time. A damaged field is replaced by a clean one. Never touches
 * `completedOutcomes`, attempts, sims, tasks or consent.
 */
export function markItemDone(moduleId: string, key: string): void {
  update(s => {
    const modules: unknown = s.modules
    // A modules map or entry that is not an object was not written by this file. Leave it for the
    // salvage path rather than overwrite it for the sake of a check mark.
    if (!isPlainObject(modules)) return
    const existing: unknown = Object.prototype.hasOwnProperty.call(modules, moduleId) ? modules[moduleId] : undefined
    if (existing !== undefined && !isPlainObject(existing)) return
    const m = (existing ?? { completedOutcomes: [] }) as unknown as ModuleProgress
    const done = cleanItemsDone(m.itemsDone)
    if (!Object.prototype.hasOwnProperty.call(done, key)) {
      Object.defineProperty(done, key, {
        value: new Date().toISOString(), enumerable: true, writable: true, configurable: true,
      })
    }
    m.itemsDone = done
    s.modules[moduleId] = m
  })
}

export function resetAll(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export function newRunId(): string {
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

/**
 * The attempts from the most recent sitting of one module and context, given
 * any list of attempts. A repeat sitting supersedes an earlier one rather
 * than being averaged with it, so a student who retakes a test is measured on
 * the retake. Records written before runs existed share the run `undefined`
 * and are returned together.
 *
 * Pure, so the export can apply the same rule to another student's file.
 */
export function newestRun(
  attempts: Attempt[],
  moduleId: string,
  context: AttemptContext,
): Attempt[] {
  const all = attempts.filter(a => a.moduleId === moduleId && a.context === context)
  if (all.length === 0) return []
  let newest = all[0]!
  // `>=` rather than `>` so that when two sittings share a timestamp the
  // later written one wins. Records are appended, so the last match is the
  // most recent. With distinct timestamps the two behave identically.
  for (const a of all) if (a.at >= newest.at) newest = a
  return all.filter(a => a.runId === newest.runId)
}

/** `newestRun` over the local store. */
export function attemptsFor(moduleId: string, context: AttemptContext): Attempt[] {
  return newestRun(loadState().attempts, moduleId, context)
}

export function hasTaken(moduleId: string, context: AttemptContext): boolean {
  return attemptsFor(moduleId, context).length > 0
}

/**
 * What `course.ts` needs to know about one module, read from the store: whether each
 * test has a recorded run, the outcomes whose quiz is complete, and the check marks.
 * One reader, so every screen that shows a count (the player bar, Home, the module page,
 * the outline) counts the same thing. A damaged entry reads as nothing done.
 */
export function moduleFacts(moduleId: string): ModuleFacts {
  const modules: unknown = loadState().modules
  const entry = isPlainObject(modules) && Object.prototype.hasOwnProperty.call(modules, moduleId)
    ? modules[moduleId]
    : undefined
  const outcomes = isPlainObject(entry) && Array.isArray(entry.completedOutcomes)
    ? entry.completedOutcomes.filter((o): o is string => typeof o === 'string')
    : []
  return {
    preTaken: hasTaken(moduleId, 'pretest'),
    postTaken: hasTaken(moduleId, 'posttest'),
    completedOutcomes: outcomes,
    itemsDone: itemsDone(moduleId),
  }
}

/**
 * Records consent. The participant code was issued when the store was first
 * created, so consenting never changes it: a student who consents keeps the
 * identity their earlier work is already filed under.
 */
export function setConsent(name?: string, research = true): void {
  update(s => {
    const trimmed = name?.trim()
    s.participant.consentedAt = new Date().toISOString()
    s.participant.research = research
    if (research) {
      if (trimmed) s.participant.name = trimmed
    } else {
      // Withdrawing takes the name with it. Leaving it would hand the teacher
      // a named file from a student who asked not to be in the study.
      delete s.participant.name
    }
  })
}

/**
 * Whether this student agreed to their work being used in the study. A
 * student who declined still uses the app, because it is their coursework;
 * the export simply leaves them out. Absent on records written before the
 * choice existed, which the export must treat as unknown rather than as yes.
 */
export function inStudy(): boolean {
  return loadState().participant.research === true
}

export function hasConsented(): boolean {
  return loadState().participant.consentedAt !== undefined
}

/**
 * Replaces the whole survey record. The survey is an opinion of the app
 * rather than a performance that can improve, so a second pass corrects
 * the first instead of being kept beside it as another run.
 */
export function setSurvey(answers: Record<string, number | string>): void {
  update(s => {
    const kept: Record<string, number | string> = {}
    for (const [k, v] of Object.entries(answers)) {
      // A blank string is an erased answer, not an answer of "". Storing it
      // makes an empty comment look like a comment that was left.
      if (typeof v === 'string' && v.trim() === '') continue
      kept[k] = v
    }
    s.survey = kept
  })
}

export function surveyAnswers(): Record<string, number | string> {
  return loadState().survey ?? {}
}

/**
 * The teacher tool's gate lives under its own key, outside the participant
 * record, for two reasons: handing a device to the next student clears the
 * record and must not clear this, and a student's export is a copy of the
 * record and must never contain it.
 *
 * This keeps a curious student out of a screen that is empty until files are
 * loaded into it. It is not protection against anyone determined, and the
 * screen says so rather than implying otherwise.
 */
const TEACHER_PIN_KEY = `${STORAGE_KEY}.teacher.pin`

export function teacherPin(): string | undefined {
  try {
    return localStorage.getItem(TEACHER_PIN_KEY) ?? undefined
  } catch {
    return undefined
  }
}

export function setTeacherPin(pin: string): void {
  try {
    localStorage.setItem(TEACHER_PIN_KEY, pin)
  } catch {
    // Storage full or blocked. The tool still works for this session.
  }
}

export function taskProgress(taskId: string): TaskProgress {
  return loadState().tasks?.[taskId] ?? { checked: [] }
}

/**
 * Replaces one task's record. Replace rather than merge, or unticking a step
 * would leave it ticked, which is the sort of thing a student would notice
 * only after handing in.
 *
 * Because it replaces, **the caller must pass the whole record**. Sending
 * `checked` without carrying the existing `notes` through erases the note, and
 * the student would have no way of knowing. `checked` is stored deduplicated
 * and in ascending order, so the sequence a student ticked in is not
 * recoverable; nothing needs it, and the export counts ticks rather than
 * reading their order. Deduplication is what makes that count trustworthy:
 * `checked` is a set of step indices, and the same index stored twice would
 * report ten steps done out of nine.
 */
export function setTaskProgress(taskId: string, progress: TaskProgress): void {
  update(s => {
    const notes = progress.notes?.trim()
    const kept: TaskProgress = {
      checked: [...new Set(progress.checked)].sort((a, b) => a - b),
      at: new Date().toISOString(),
    }
    if (notes) kept.notes = notes
    s.tasks = { ...(s.tasks ?? {}), [taskId]: kept }
  })
}

/** The `pcb` map as stored, or an empty one when it is missing or not a map. */
function pcbMap(s: StoreV1): Partial<Record<BoardCircuitId, Board>> {
  const m: unknown = s.pcb
  return typeof m === 'object' && m !== null && !Array.isArray(m) ? m : {}
}

/**
 * The board saved for one circuit, or null when none is. Whatever is stored
 * goes through `restoreBoard`, so a damaged entry costs the student the damaged
 * part and never the lab, and a restored board has not passed a check.
 */
export function loadBoard(id: BoardCircuitId): Board | null {
  const stored: unknown = pcbMap(loadState())[id]
  return stored === undefined ? null : restoreBoard(stored, id)
}

/** Replaces the saved board for its circuit. Other circuits are left alone. */
export function saveBoard(b: Board): void {
  update(s => {
    s.pcb = { ...pcbMap(s), [b.circuit]: JSON.parse(JSON.stringify(b)) as Board }
  })
}

/**
 * Forgets one circuit's saved board. Attempt numbers and records live in
 * `sims` and are untouched, so starting over does not hide earlier checks.
 */
export function clearBoard(id: BoardCircuitId): void {
  update(s => {
    const rest = { ...pcbMap(s) }
    delete rest[id]
    if (Object.keys(rest).length > 0) s.pcb = rest
    else delete s.pcb
  })
}
