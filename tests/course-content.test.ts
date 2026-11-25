/**
 * The content guard for the lesson format (docs/redesign/data.md section 7,
 * lessons.md section 5). It walks all nine modules. Since task 6.10 every
 * outcome must be in the `items` shape: the legacy `lessons` shape, the
 * `interactive` block kind and the run-time derivation are gone, and every
 * rule runs on every outcome. Extend this file rather than adding per-module
 * assertions.
 *
 * Every rule is a function of one module that returns violations. The guard
 * is proved three ways:
 *   1. the nine modules as they are report nothing;
 *   2. the lessons.md sample (tests/fixtures/course/good.ts), put in as
 *      Module 1's `lo3`, reports nothing;
 *   3. every rule has at least one bad fixture (tests/fixtures/course/bad.ts),
 *      and each bad fixture reports exactly the rules it names, while the
 *      edge fixtures, which sit on each limit, report nothing.
 *
 * The types now forbid a legacy outcome and an `interactive` block, but the
 * guard still reads the modules as data for both, because a cast or a module
 * built outside the typed content would get past the compiler.
 *
 * What no test can hold, and the safety read must: the power state of each
 * step, a safety block that bans a required technique, a positive list,
 * numbers reused from the bank, and whether each quiz item is answerable from
 * the new text.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MODULES } from '../src/content'
import { BANK } from '../src/content/bank'
import { SIMS } from '../src/interactives/registry'
import { estimateMinutes, moduleOutline, proseWords, type CourseSection } from '../src/lib/course'
import { resistorBands } from '../src/lib/samples'
import type { BankItem, Block, Module, OutcomeItem, ReadingItem } from '../src/lib/types'
import { BAD, EDGE, type CourseFixture } from './fixtures/course/bad'
import { goodModule, sampleOutcome } from './fixtures/course/good'

// ---------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------

const RULES = [
  'shape',
  'has-reading',
  'lab-after-reading',
  'example',
  'no-interactive',
  'unique-ids',
  'reserved-quiz',
  'id-format',
  'reading-title',
  'learn',
  'summary',
  'prose',
  'steps-cap',
  'table-cap',
  'minutes',
  'steps-title',
  'reading-blocks',
  'sim',
  'brief',
  'lab-minutes',
  'diagram',
  'dash',
  'answer-surface',
  'bank-case',
  'name-unique',
  'competency-line',
  'competency-missing',
] as const
type Rule = (typeof RULES)[number]

interface Violation {
  rule: Rule
  where: string
  detail: string
}

/**
 * Outcomes whose title matches no entry of `module.competencies`, so the module
 * page prints no competency line under them (module.md: omitted, never
 * guessed). Empty since 6.2 gave m2 lo1 the full Budget of Work wording ("...,
 * including design software and layout transfer techniques"), so every outcome
 * now prints a line. Outcome titles are not frozen, so a rewrite that edits one
 * would silently drop its line; the competency-missing rule fails on that, and
 * an entry may be added here only for a title that truly matches no competency.
 */
const NO_COMPETENCY_LINE: readonly string[] = []

/**
 * Bank keys that are the name of a part or a place, not a case: teaching the
 * subject means writing the word, so the bank-case rule does not look for
 * them verbatim in reading text. The answer-surface rule still does (a title
 * may not name them). The bank is frozen, so this list cannot grow without a
 * bank change; each entry is checked below to be a real keyed bank option of
 * at most three words after its article, with no digit.
 */
const BANK_TERM_KEYS: readonly string[] = ['a thermistor', 'the main board', 'a shaded pole motor']

/** Options shorter than this are matched as whole words (data.md section 7). */
const WHOLE_WORD_BELOW = 12

const ID_FORMAT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DASHES = ['\u2014', '\u2013'] as const

function isWordChar(c: string | undefined): boolean {
  return c !== undefined && /[\p{L}\p{N}]/u.test(c)
}

/**
 * Whether `hay` contains `needle`, ignoring case. A needle shorter than 12
 * characters counts only as a whole word: the characters on each side of it
 * must not be letters or digits, so "continuity" is found in "Checking
 * continuity" and not in "a discontinuity", and "270 ohms" not in "1270 ohms".
 * Written with indexOf rather than a RegExp built from a string, so there is
 * no escaping to get wrong (CLAUDE.md: a word boundary written with one
 * backslash in a template literal is a backspace).
 */
function contains(hay: string, needle: string): boolean {
  const h = hay.toLowerCase()
  const n = needle.trim().toLowerCase()
  if (n === '') return false
  if (n.length >= WHOLE_WORD_BELOW) return h.includes(n)
  for (let at = h.indexOf(n); at >= 0; at = h.indexOf(n, at + 1)) {
    if (!isWordChar(h[at - 1]) && !isWordChar(h[at + n.length])) return true
  }
  return false
}

/** Every string inside a value, with a path to each. `config` is skipped: it is passed to a simulation, never shown, and frozen. */
function strings(value: unknown, path: string, out: { path: string; text: string }[] = []): { path: string; text: string }[] {
  if (typeof value === 'string') out.push({ path, text: value })
  else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out))
  else if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === 'config') continue
      strings(v, `${path}.${k}`, out)
    }
  }
  return out
}

function readings(items: OutcomeItem[]): ReadingItem[] {
  return items.filter((i): i is ReadingItem => i.kind === 'reading')
}

function blocksOf(r: ReadingItem, kind: Block['kind']): Block[] {
  return r.blocks.filter(b => b.kind === kind)
}

function keyOf(q: { options: string[]; answer: number }): string | undefined {
  return q.options[q.answer]
}

interface Context {
  bank: readonly BankItem[]
  diagramIds: ReadonlySet<string>
  /** The outline the module page prints. Replaceable only to prove the competency rule. */
  outline: (m: Module) => CourseSection[]
}

/** The rules for an outcome in the new shape: how its items are built. */
function newShapeRules(items: OutcomeItem[], where: string, push: (r: Rule, w: string, d: string) => void): void {
  const firstReading = items.findIndex(i => i.kind === 'reading')
  if (firstReading < 0) push('has-reading', where, 'no reading')
  items.forEach((i, at) => {
    if (i.kind === 'lab' && (firstReading < 0 || at < firstReading)) push('lab-after-reading', `${where}/${i.id}`, 'a lab before any reading')
  })
  if (!readings(items).some(r => blocksOf(r, 'example').length > 0)) push('example', where, 'no example block')

  const ids = items.map(i => i.id)
  for (const id of new Set(ids)) {
    if (ids.filter(x => x === id).length > 1) push('unique-ids', where, `id "${id}" used twice`)
  }
  for (const i of items) {
    const w = `${where}/${i.id}`
    if (i.id === 'quiz') push('reserved-quiz', w, '"quiz" is the practice quiz key')
    else if (!ID_FORMAT.test(i.id)) push('id-format', w, `id "${i.id}" is not lower-case letters, digits and hyphens`)

    if (i.kind === 'reading') {
      // The kind is gone from the type; read as data, so a cast cannot carry a lab into a reading.
      if (i.blocks.some(b => (b as { kind: string }).kind === 'interactive')) push('no-interactive', w, 'an interactive block inside a reading')
      if (i.title.length > 60) push('reading-title', w, `title is ${i.title.length} characters`)
      if (i.learn.length < 2 || i.learn.length > 4) push('learn', w, `${i.learn.length} learn lines`)
      if (i.summary.length < 3 || i.summary.length > 5) push('summary', w, `${i.summary.length} summary lines`)
      const words = proseWords(i)
      if (words > 500) push('prose', w, `${words} words of prose`)
      for (const b of i.blocks) {
        if (b.kind === 'steps') {
          if (b.items.length > 9) push('steps-cap', w, `a steps block of ${b.items.length}`)
          if (b.title === undefined || b.title.trim() === '') push('steps-title', w, 'a steps block with no title')
        }
        if (b.kind === 'table' && b.rows.length > 8) push('table-cap', w, `a table of ${b.rows.length} rows`)
      }
      const minutes = estimateMinutes(i)
      if (!(minutes >= 2 && minutes <= 10)) push('minutes', w, `${minutes} minutes`)
      if (i.blocks.length === 0) push('reading-blocks', w, 'no blocks')
    } else {
      if (!Object.prototype.hasOwnProperty.call(SIMS, i.simId)) push('sim', w, `simId "${i.simId}" is not in the registry`)
      if (i.brief.trim() === '') push('brief', w, 'empty brief')
      if (!(i.minutes >= 5 && i.minutes <= 20)) push('lab-minutes', w, `${i.minutes} minutes`)
    }
  }
}

/** Every violation in one module. An empty list means the module passes. */
function checkModule(m: Module, ctx: Context): Violation[] {
  const out: Violation[] = []
  const push = (rule: Rule, where: string, detail: string) => out.push({ rule, where, detail })

  // The keys a surface must not carry: this module's formative mcq keys and bank keys.
  const surfaceKeys: string[] = []
  for (const o of m.outcomes) {
    for (const q of o.quiz) {
      if (q.kind !== 'mcq') continue
      const k = keyOf(q)
      if (k !== undefined) surfaceKeys.push(k)
    }
  }
  for (const b of ctx.bank) {
    if (b.moduleId !== m.id) continue
    const k = keyOf(b)
    if (k !== undefined) surfaceKeys.push(k)
  }
  // The bank cases a reading must not reuse: every bank item, any module.
  const bankStems = ctx.bank.map(b => b.stem)
  const bankKeys = ctx.bank
    .map(keyOf)
    .filter((k): k is string => k !== undefined && !BANK_TERM_KEYS.includes(k.trim().toLowerCase()))

  // Every outcome is in the items shape. Read as data: the type requires `items` and has no
  // `lessons`, but a cast or an untyped module would get past the compiler. A module that
  // fails here reports nothing else, because the outline and every rule below read `items`.
  for (const o of m.outcomes) {
    const raw = o as unknown as Record<string, unknown>
    if (!Array.isArray(raw.items)) push('shape', `${m.id}/${o.id}`, 'no items list')
    if ('lessons' in raw) push('shape', `${m.id}/${o.id}`, 'a legacy lessons field')
  }
  if (out.length > 0) return out

  const outline = ctx.outline(m)
  const sectionName = new Map(outline.map(s => [s.id, s.name]))

  for (const o of m.outcomes) {
    const where = `${m.id}/${o.id}`
    const items = o.items
    newShapeRules(items, where, push)

    // Diagrams resolve.
    for (const b of readings(items).flatMap(r => r.blocks)) {
      if (b.kind === 'diagram' && !ctx.diagramIds.has(b.diagramId)) push('diagram', where, `diagram "${b.diagramId}" is not in the registry`)
    }

    // No em dash and no en dash, in any string of any item, the name or the title.
    for (const s of [...strings(items, `${where}.items`), ...strings({ name: o.name, title: o.title }, where)]) {
      if (DASHES.some(d => s.text.includes(d))) push('dash', s.path, s.text)
    }

    // Surfaces: the section name as shown, item titles, learn lines, lab briefs, diagram captions,
    // and (6.11, CLAUDE.md: "headings ... are all surfaces a student reads before answering") the
    // headings, steps titles and example titles a student can skim inside a reading.
    const surfaces: { path: string; text: string }[] = [{ path: `${where}.name`, text: sectionName.get(o.id) ?? o.name ?? o.title }]
    for (const i of items) {
      const w = `${where}/${i.id}`
      surfaces.push({ path: `${w}.title`, text: i.title })
      if (i.kind === 'lab') surfaces.push({ path: `${w}.brief`, text: i.brief })
      else {
        i.learn.forEach((l, n) => surfaces.push({ path: `${w}.learn[${n}]`, text: l }))
        i.blocks.forEach((b, n) => {
          if (b.kind === 'diagram' && b.caption !== undefined) surfaces.push({ path: `${w}.caption`, text: b.caption })
          if (b.kind === 'heading') surfaces.push({ path: `${w}.blocks[${n}].heading`, text: b.text })
          if (b.kind === 'steps' && b.title !== undefined) surfaces.push({ path: `${w}.blocks[${n}].title`, text: b.title })
          if (b.kind === 'example') surfaces.push({ path: `${w}.blocks[${n}].title`, text: b.title })
        })
      }
    }
    for (const s of surfaces) {
      for (const k of surfaceKeys) {
        if (contains(s.text, k)) push('answer-surface', s.path, `"${s.text}" carries the key "${k}"`)
      }
    }

    // Readings do not reuse a bank case: no stem and no keyed option, verbatim.
    for (const r of readings(items)) {
      for (const s of strings(r, `${where}/${r.id}`)) {
        for (const stem of bankStems) {
          if (contains(s.text, stem)) push('bank-case', s.path, `holds the bank stem "${stem}"`)
        }
        for (const k of bankKeys) {
          if (contains(s.text, k)) push('bank-case', s.path, `holds the bank key "${k}"`)
        }
      }
    }
  }

  // Section names as shown are unique within the module.
  const names = m.outcomes.map(o => sectionName.get(o.id) ?? o.name ?? o.title)
  for (const n of new Set(names)) {
    if (names.filter(x => x === n).length > 1) push('name-unique', m.id, `section name "${n}" used twice`)
  }

  // The competency line the module page prints is quoted from module.competencies.
  for (const s of outline) {
    if (s.id === 'start' || s.id === 'finish') continue
    if (s.competency !== undefined && !m.competencies.includes(s.competency)) {
      push('competency-line', `${m.id}/${s.id}`, `prints "${s.competency}", which is not a competency of ${m.id}`)
    }
    if (s.competency === undefined && !NO_COMPETENCY_LINE.includes(`${m.id}/${s.id}`)) {
      push('competency-missing', `${m.id}/${s.id}`, 'the module page would print no competency line')
    }
  }

  return out
}

// ---------------------------------------------------------------------------
// Diagrams: the registry and the drawings' own text
// ---------------------------------------------------------------------------

const DIAGRAMS_DIR = 'src/content/diagrams'

/**
 * The diagram registry, `DIAGRAMS` exported from src/content/diagrams/index.ts.
 * Task 4.2 creates it. Until then there is none, so every `diagramId` fails
 * to resolve, which is the safe way round.
 */
const registry = import.meta.glob('../src/content/diagrams/index.ts', { eager: true }) as Record<string, Record<string, unknown>>
const registryModule = Object.values(registry)[0]
const REAL_DIAGRAM_IDS: ReadonlySet<string> = new Set(
  registryModule && typeof registryModule.DIAGRAMS === 'object' && registryModule.DIAGRAMS !== null
    ? Object.keys(registryModule.DIAGRAMS)
    : [],
)

/** Every file under src/content/diagrams, as text. Empty while the folder does not exist. */
function diagramSources(dir = DIAGRAMS_DIR): Record<string, string> {
  const out: Record<string, string> = {}
  let names: string[]
  try {
    names = readdirSync(dir)
  } catch {
    return out
  }
  for (const n of names) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) Object.assign(out, diagramSources(p))
    else out[p] = readFileSync(p, 'utf8')
  }
  return out
}

/** A drawing's labels are text a student reads: no em dash and no en dash in any diagram file. */
function diagramDashes(files: Record<string, string>): Violation[] {
  const out: Violation[] = []
  for (const [path, text] of Object.entries(files)) {
    text.split('\n').forEach((line, n) => {
      if (DASHES.some(d => line.includes(d))) out.push({ rule: 'dash', where: `${path}:${n + 1}`, detail: line.trim() })
    })
  }
  return out
}

const REAL: Context = {
  bank: BANK,
  diagramIds: REAL_DIAGRAM_IDS,
  outline: m => moduleOutline(m, [], 14),
}

function check(f: CourseFixture): Violation[] {
  // The registry's own drawings resolve too, since 6.1 put one in Module 1, which every fixture is built on.
  return checkModule(f.module, { ...REAL, diagramIds: new Set([...REAL_DIAGRAM_IDS, ...(f.diagramIds ?? [])]) })
}

function rulesOf(v: Violation[]): string[] {
  return [...new Set(v.map(x => x.rule))].sort()
}

// ---------------------------------------------------------------------------
// The nine modules
// ---------------------------------------------------------------------------

describe('the nine modules', () => {
  it('walks nine modules and 28 outcomes', () => {
    expect(MODULES).toHaveLength(9)
    expect(MODULES.flatMap(m => m.outcomes)).toHaveLength(28)
  })

  it.each(MODULES.map(m => [m.id, m] as const))('%s passes every rule', (_id, m) => {
    expect(checkModule(m, REAL)).toEqual([])
  })

  it('gives every module keys to check its surfaces against', () => {
    for (const m of MODULES) {
      const mcq = m.outcomes.flatMap(o => o.quiz).filter(q => q.kind === 'mcq')
      expect(mcq.length, m.id).toBeGreaterThan(0)
      expect(BANK.filter(b => b.moduleId === m.id).length, m.id).toBe(m.competencies.length * 2)
    }
  })

  it('prints a competency line under every outcome but the pinned exceptions, and each exception really has none', () => {
    for (const key of NO_COMPETENCY_LINE) {
      const [mid, oid] = key.split('/')
      const m = MODULES.find(x => x.id === mid)
      expect(m, key).toBeDefined()
      if (!m) continue
      const s = REAL.outline(m).find(x => x.id === oid)
      expect(s, key).toBeDefined()
      expect(s?.competency, `${key} now matches a competency: delete it from NO_COMPETENCY_LINE`).toBeUndefined()
    }
  })

  it('every outcome is in the items shape, with no legacy lessons field', () => {
    for (const m of MODULES) {
      for (const o of m.outcomes) {
        expect(Array.isArray(o.items), `${m.id}/${o.id}`).toBe(true)
        expect(Object.keys(o), `${m.id}/${o.id}`).not.toContain('lessons')
      }
    }
  })
})

// ---------------------------------------------------------------------------
// The good outcome
// ---------------------------------------------------------------------------

describe('the lessons.md sample as Module 1 lo3', () => {
  it('passes every rule inside Module 1, against its quiz keys and the whole bank', () => {
    expect(checkModule(goodModule(), REAL)).toEqual([])
  })

  it('is Module 1 lo3 as shipped, pasted unchanged (A3)', () => {
    const lo3 = MODULES.find(m => m.id === 'm1')?.outcomes.find(o => o.id === 'lo3')
    expect(lo3?.name).toBe(sampleOutcome().name)
    expect(lo3?.items).toEqual(sampleOutcome().items)
  })

  it('keeps Module 1 lo3 quiz as it is', () => {
    const m1 = MODULES.find(m => m.id === 'm1')
    expect(sampleOutcome().quiz).toEqual(m1?.outcomes.find(o => o.id === 'lo3')?.quiz)
  })

  it('shows the outline lines the engine computes (data.md formula: 4 and 5 minutes, not lessons.md 5 and 7)', () => {
    const lo3 = REAL.outline(goodModule()).find(s => s.id === 'lo3')
    expect(lo3?.name).toBe('Testing components with a multimeter')
    expect(lo3?.items.map(i => [i.title, i.meta])).toEqual([
      ['Asking the meter the right question', 'Reading \u2022 4 min'],
      ['Making a part safe to measure', 'Reading \u2022 5 min'],
      ['Multimeter lab: test the parts', 'Lab \u2022 15 min'],
      ['Practice quiz', 'Practice quiz \u2022 3 questions'],
    ])
  })
})

// ---------------------------------------------------------------------------
// Every rule has a bad fixture
// ---------------------------------------------------------------------------

describe('every rule fails on a bad fixture', () => {
  it('has a bad fixture for every rule, and names only real rules', () => {
    const named = new Set(BAD.flatMap(f => f.rules))
    for (const r of RULES) {
      // competency-line cannot be broken through content (the engine quotes
      // module.competencies); its fixture is a broken engine, below.
      if (r === 'competency-line') continue
      expect(named.has(r), `no bad fixture for ${r}`).toBe(true)
    }
    for (const r of named) expect(RULES as readonly string[], r).toContain(r)
    for (const f of [...BAD, ...EDGE]) expect(f.rules.length > 0, f.name).toBe(BAD.includes(f))
  })

  it('has unique fixture names', () => {
    const names = [...BAD, ...EDGE].map(f => f.name)
    expect(new Set(names).size).toBe(names.length)
  })

  it.each(BAD.map(f => [f.name, f] as const))('%s', (_n, f) => {
    expect(rulesOf(check(f))).toEqual([...f.rules].sort())
  })

  it('a competency line not quoted from module.competencies (a broken engine)', () => {
    const broken: Context = {
      ...REAL,
      outline: m => moduleOutline(m, [], 14).map(s => (s.id === 'lo3' ? { ...s, competency: 'Demonstrate procedures in testing electronic components' } : s)),
    }
    expect(rulesOf(checkModule(goodModule(), broken))).toEqual(['competency-line'])
  })
})

describe('edge fixtures, each on a limit, pass', () => {
  it.each(EDGE.map(f => [f.name, f] as const))('%s', (_n, f) => {
    expect(check(f)).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// The matching the surface and bank rules stand on
// ---------------------------------------------------------------------------

describe('matching a keyed option', () => {
  it('finds a short key only as a whole word, in any case', () => {
    expect(contains('Checking a fuse with continuity', 'Continuity')).toBe(true)
    expect(contains('Continuity: the fuse test', 'Continuity')).toBe(true)
    expect(contains('CONTINUITY', 'continuity')).toBe(true)
    expect(contains('continuity.', 'Continuity')).toBe(true)
    expect(contains('Finding a discontinuity', 'Continuity')).toBe(false)
    expect(contains('Continuityx', 'Continuity')).toBe(false)
  })

  it('finds a whole-word key after an earlier match inside a longer word', () => {
    // Phase 2 review: a matcher that stopped at the first occurrence passed every other case.
    expect(contains('From a discontinuity to continuity', 'Continuity')).toBe(true)
    expect(contains('1270 ohms, then 270 ohms', '270 ohms')).toBe(true)
  })

  it('treats digits as word characters and a dot as a dot', () => {
    expect(contains('a 270 ohms part', '270 ohms')).toBe(true)
    expect(contains('up to 1270 ohms', '270 ohms')).toBe(false)
    expect(contains('270 ohmsx', '270 ohms')).toBe(false)
    expect(contains('a 4x7 part', '4.7')).toBe(false)
    expect(contains('a 4.7 part', '4.7')).toBe(true)
  })

  it('finds a key of 12 characters or more anywhere', () => {
    expect(contains('why it is within tolerance and is goodness', 'It is within tolerance and is good')).toBe(true)
    expect(contains('xa thermistor', 'a thermistor')).toBe(true)
    expect(contains('a thermisto', 'a thermistor')).toBe(false)
  })

  it('never matches an empty key', () => {
    expect(contains('anything', '')).toBe(false)
    expect(contains('anything', '   ')).toBe(false)
  })
})

describe('bank keys left out of the bank-case rule', () => {
  it('are each a keyed bank option, a name of at most three words after its article, with no digit', () => {
    const keyed = BANK.map(keyOf).filter((k): k is string => k !== undefined).map(k => k.toLowerCase())
    for (const t of BANK_TERM_KEYS) {
      expect(keyed, t).toContain(t)
      expect(t, t).not.toMatch(/[0-9]/)
      expect(t.replace(/^(a|an|the) /, '').split(' ').length, t).toBeLessThanOrEqual(3)
    }
  })

  it('are still answer surfaces', () => {
    expect(BANK_TERM_KEYS.every(t => contains(`Testing ${t}`, t))).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Diagrams
// ---------------------------------------------------------------------------

describe('diagrams', () => {
  it('reads the registry from DIAGRAMS in src/content/diagrams/index.ts, once it exists', () => {
    if (registryModule === undefined) return
    expect(typeof registryModule.DIAGRAMS, 'index.ts must export DIAGRAMS: Record<string, Component>').toBe('object')
    expect(registryModule.DIAGRAMS).not.toBeNull()
  })

  it('finds a dash in a drawing\'s source', () => {
    expect(diagramDashes({ 'probe.tsx': '<text>Probe \u2014 red</text>' }).map(v => v.where)).toEqual(['probe.tsx:1'])
    expect(diagramDashes({ 'band.tsx': 'a\n<text>10\u201320</text>' }).map(v => v.where)).toEqual(['band.tsx:2'])
    expect(diagramDashes({ 'ok.tsx': '<text>Probe, red - black</text>' })).toEqual([])
  })

  it('no drawing under src/content/diagrams has an em or en dash', () => {
    expect(diagramDashes(diagramSources())).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// The multimeter lab's Free look part (6.11)
// ---------------------------------------------------------------------------

describe('the Free look part', () => {
  // Free look is m1 lo2's lab and sits right before that outcome's quiz. Its one
  // part was 4.7 kilohms, banded yellow violet red gold: m1-lo2-q1's own case,
  // readable on a working meter just before the question. Free look records
  // nothing, so changing it moves no score; this holds that no quiz item, no
  // bank item and no reading uses its value or its bands. The part is set in
  // `src/interactives/meter/MeterLab.tsx` (FREE_SAMPLE), read here as source.
  const source = readFileSync(join(__dirname, '../src/interactives/meter/MeterLab.tsx'), 'utf8')
  const found = /const FREE_SAMPLE = makeSample\('free', \{ kind: 'resistor', nominal: (\d+), variant: '4-band'/.exec(source)

  it('is a four band resistor whose value the test can read', () => {
    expect(found, 'FREE_SAMPLE is no longer a four band resistor written as this test expects').not.toBeNull()
  })

  it('is a case no quiz item, bank item or reading uses', () => {
    const nominal = Number(found?.[1])
    const bands = resistorBands(nominal, 0.05)
    const needles = [
      `${bands[0]}, ${bands[1]}, ${bands[2]}`,
      `${bands[0]} ${bands[1]} ${bands[2]}`,
      `${nominal} ohm`,
      ...(nominal >= 1000 ? [`${nominal / 1000} kilohm`, `${nominal / 1000}k`] : []),
    ]
    const hay = [
      ...MODULES.flatMap(m => m.outcomes.flatMap(o => strings({ quiz: o.quiz, items: o.items }, `${m.id}/${o.id}`))),
      ...strings(BANK, 'bank'),
    ]
    const hits = hay.flatMap(s => needles.filter(n => s.text.toLowerCase().includes(n)).map(n => `${s.path}: "${n}"`))
    expect(hits).toEqual([])
  })
})
