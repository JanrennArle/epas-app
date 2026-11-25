/**
 * The content freeze. Written before the redesign touched anything, and never
 * edited afterwards: `git log --follow` on this file should show one commit.
 *
 * Each group below is the SHA-256 of a canonical JSON rendering of content the
 * research reads. The redesign rewrites every lesson, so the lesson prose is
 * deliberately NOT frozen. What is frozen is what an attempt, a gain, an export
 * column or a SimRecord is keyed on or graded by (docs/redesign/data.md
 * section 6):
 *
 *   1. the 56 bank items, every field (the pre-test and post-test instrument)
 *   2. every formative quiz item, one hash per module, in outcome order
 *   3. every module id, outcome id and competency string
 *   4. the eight task sheets: id, kind, title, brief, modules, safety, steps, rubric
 *   5. the twenty survey items (their ids are CSV column names)
 *   6. every lab a lesson embeds, as (module id, outcome id, simId, config)
 *
 * If one of these fails, the content you changed is part of the instrument.
 * Put it back. Do not update the hash: a new hash means data collected before
 * and after the change no longer measure the same thing.
 *
 * Group 6 reads both content shapes, because the lessons move from
 * `lessons[].blocks` with `interactive` blocks to `items` with `lab` items
 * during the redesign, and the `interactive` kind is then deleted from the
 * types. It therefore reads the content as untyped data, so this file keeps
 * compiling after `Lesson` and `lessons` are gone. Within one outcome the labs
 * are sorted by their canonical JSON, so a rewrite may move a lab to a
 * different place in the outcome; it may not change, add or drop one.
 */
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { MODULES } from '../src/content'
import { BANK } from '../src/content/bank'
import { TASKS } from '../src/content/tasks'
import { SURVEY } from '../src/content/survey'

/** JSON with object keys sorted at every depth, so field order never matters. */
function canonical(value: unknown): string {
  if (value === undefined) return 'null'
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  const obj = value as Record<string, unknown>
  const keys = Object.keys(obj).filter(k => obj[k] !== undefined).sort()
  return '{' + keys.map(k => JSON.stringify(k) + ':' + canonical(obj[k])).join(',') + '}'
}

function sha(value: unknown): string {
  return createHash('sha256').update(canonical(value), 'utf8').digest('hex')
}

function pick(obj: Record<string, unknown>, fields: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const f of fields) out[f] = obj[f]
  return out
}

type Loose = Record<string, unknown>

function asArray(v: unknown): Loose[] {
  return Array.isArray(v) ? (v as Loose[]) : []
}

/** Every lab an outcome carries, from either content shape, in a canonical order. */
function labsOf(outcome: Loose): { simId: unknown; config: unknown }[] {
  const labs: { simId: unknown; config: unknown }[] = []
  for (const lesson of asArray(outcome.lessons)) {
    for (const block of asArray(lesson.blocks)) {
      if (block.kind === 'interactive') labs.push({ simId: block.simId, config: block.config ?? null })
    }
  }
  for (const item of asArray(outcome.items)) {
    if (item.kind === 'lab') labs.push({ simId: item.simId, config: item.config ?? null })
  }
  return labs.sort((a, b) => (canonical(a) < canonical(b) ? -1 : canonical(a) > canonical(b) ? 1 : 0))
}

function freezeHashes() {
  const modules = MODULES as unknown as Loose[]
  const quizzes: Record<string, string> = {}
  for (const m of modules) {
    quizzes[m.id as string] = sha(asArray(m.outcomes).map(o => o.quiz))
  }
  return {
    bank: sha(BANK),
    quizzes,
    competencies: sha(modules.map(m => ({
      id: m.id,
      competencies: m.competencies,
      outcomes: asArray(m.outcomes).map(o => o.id),
    }))),
    tasks: sha((TASKS as unknown as Loose[]).map(t =>
      pick(t, ['id', 'kind', 'title', 'brief', 'modules', 'safety', 'steps', 'rubric']))),
    survey: sha(SURVEY),
    labs: sha(modules.map(m => ({
      id: m.id,
      outcomes: asArray(m.outcomes).map(o => ({ id: o.id, labs: labsOf(o) })),
    }))),
  }
}

const PINNED = {
  bank: '705d37844f2ae42d654c1a55bd1d4bae3411b6d431aaa7b1956de85c44e0fd2e',
  quizzes: {
    m1: '28cbe05aa88816111020870ff3435bab905f083fb445866c8f5a98b4a2ecf40e',
    m2: '62549f23575404fd8e3b019e1400521db53e9caa6ef741d5dc2ac7cafb5ee8dd',
    m3: '13b35b91f1254c0ad27a1cbb037707eb5fd536a8361cf90281550857d617d10b',
    m4: '84f764bf50d394868b60329e707f18c300210a37ce461aa9c5b893ad2210f273',
    m5: '971a38dcb805e1d0fe8b0bc3169f2924ada6253c1052b8c2ea9c15659ff3c1e2',
    m6: 'f933ddfb84a3ee2da00af687942afa7f95055bae811a4628034968b08b1fe291',
    m7: '11a6176e44fdd958ba214c5bae96495e7d4f690abfb4c72f413e58620b0c5d6a',
    m8: '7b2f71520c8c6805136fb5cb38b676b229e5d3e013ea466f15812998b5ecdc59',
    m9: '65262434d67fbed9d109ed88ebc783dec71321e8cec6419d3e2eec33e22321f0',
  },
  competencies: '817499c7a7d7b5157004b6da10b07301cae707a294fa19a71599d4e180c8a395',
  tasks: '4b1d7945c413ee278008f4aba860173f3841662b2085044890f2b2c097af8c8c',
  survey: '9a13ddeb3ea125f89bb637ec4752b7db8516408f9208372c2ce0777372e602ed',
  labs: '6d700c70ed6820f5d76dee2e0b3341d6cac418d0aa62d2595ee8a6a585304e54',
}

describe('content freeze', () => {
  const now = freezeHashes()

  it('sees the content it pins', () => {
    expect(BANK).toHaveLength(56)
    expect(MODULES.map(m => m.id)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'])
    expect(TASKS).toHaveLength(8)
    expect(SURVEY).toHaveLength(20)
    const quizCount = MODULES.reduce((n, m) => n + m.outcomes.reduce((k, o) => k + o.quiz.length, 0), 0)
    expect(quizCount).toBe(84)
    const labCount = (MODULES as unknown as Loose[])
      .reduce((n, m) => n + asArray(m.outcomes).reduce((k, o) => k + labsOf(o).length, 0), 0)
    expect(labCount).toBe(18)
  })

  it('canonical JSON ignores key order and nothing else', () => {
    expect(canonical({ b: 1, a: [1, { d: 2, c: 'x' }] })).toBe(canonical({ a: [1, { c: 'x', d: 2 }], b: 1 }))
    expect(canonical({ a: 'x' })).not.toBe(canonical({ a: 'y' }))
    expect(canonical([1, 2])).not.toBe(canonical([2, 1]))
  })

  it('the bank items are unchanged', () => {
    expect(now.bank).toBe(PINNED.bank)
  })

  it.each(Object.keys(PINNED.quizzes))('the %s formative quiz items are unchanged', id => {
    expect(now.quizzes[id]).toBe(PINNED.quizzes[id as keyof typeof PINNED.quizzes])
  })

  it('no module was added or removed from the quiz pin', () => {
    expect(Object.keys(now.quizzes)).toEqual(Object.keys(PINNED.quizzes))
  })

  it('module ids, outcome ids and competency strings are unchanged', () => {
    expect(now.competencies).toBe(PINNED.competencies)
  })

  it('the task sheets are unchanged', () => {
    expect(now.tasks).toBe(PINNED.tasks)
  })

  it('the survey items are unchanged', () => {
    expect(now.survey).toBe(PINNED.survey)
  })

  it('every embedded lab passes the same simId and config', () => {
    expect(now.labs).toBe(PINNED.labs)
  })
})
