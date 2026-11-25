import type { Block, LabItem, LearningOutcome, Module, ReadingItem } from '../../../src/lib/types'
import { BANK } from '../../../src/content/bank'
import { proseWords } from '../../../src/lib/course'
import { goodModule } from './good'

/**
 * Bad fixtures for tests/course-content.test.ts: the good module (Module 1
 * with the lessons.md sample as `lo3`) with one defect put in. `rules` is the
 * exact set of rules the guard must report for it, no more and no fewer, so a
 * rule that stops firing and a rule that fires on the wrong thing both fail.
 *
 * `edge` fixtures sit exactly on a limit and must pass: they hold the
 * off-by-one in every numeric rule.
 *
 * The strings here are written to break one rule each. Do not reuse them as
 * content.
 */
export interface CourseFixture {
  name: string
  /** The rules the guard must report, exactly. Empty for an edge fixture. */
  rules: string[]
  module: Module
  /** Diagram ids that resolve for this fixture. Default: none. */
  diagramIds?: string[]
}

function outcome(m: Module, id: string): LearningOutcome {
  const o = m.outcomes.find(x => x.id === id)
  if (!o) throw new Error(`no outcome ${id}`)
  return o
}

function reading(o: LearningOutcome, id: string): ReadingItem {
  const r = o.items.find(i => i.id === id)
  if (!r || r.kind !== 'reading') throw new Error(`no reading ${id}`)
  return r
}

function lab(o: LearningOutcome, id: string): LabItem {
  const l = o.items.find(i => i.id === id)
  if (!l || l.kind !== 'lab') throw new Error(`no lab ${id}`)
  return l
}

/** The first block of a kind in a reading. */
function block<K extends Block['kind']>(r: ReadingItem, kind: K): Extract<Block, { kind: K }> {
  const b = r.blocks.find((x): x is Extract<Block, { kind: K }> => x.kind === kind)
  if (!b) throw new Error(`no ${kind} block in ${r.id}`)
  return b
}

interface Parts { m: Module; lo3: LearningOutcome; r1: ReadingItem; r2: ReadingItem; lab1: LabItem }

function variant(name: string, rules: string[], edit: (p: Parts) => void, diagramIds?: string[]): CourseFixture {
  const m = goodModule()
  const lo3 = outcome(m, 'lo3')
  edit({ m, lo3, r1: reading(lo3, 'r1'), r2: reading(lo3, 'r2'), lab1: lab(lo3, 'lab1') })
  return { name, rules, module: m, ...(diagramIds ? { diagramIds } : {}) }
}

/** A text block of exactly `n` words of filler. */
function filler(n: number): Block {
  return { kind: 'text', md: Array.from({ length: n }, () => 'word').join(' ') }
}

/** Pads a reading with filler until its prose is exactly `target` words. */
function padTo(r: ReadingItem, target: number): void {
  r.blocks.push(filler(target - proseWords(r)))
}

/** A Module 3 bank stem, quoted from the bank itself so the fixture cannot drift from it. */
const BANK_M3_STEM = BANK.find(b => b.id === 'b-m3-c1-a')?.stem ?? ''
if (!BANK_M3_STEM) throw new Error('bank item b-m3-c1-a is missing')

/**
 * Module 1 post-test (form B) keys and a form B stem, quoted from the bank. Phase 2 review: every
 * other bank fixture used a form A item, so a guard that read only the pre-test form passed them all,
 * and the post-test is the measurement a surface must never answer.
 */
function bankKey(id: string): string {
  const b = BANK.find(x => x.id === id)
  const k = b?.options[b.answer]
  if (!b || b.form !== 'B' || !k) throw new Error(`bank item ${id} is missing or not form B`)
  return k
}
const POST_SHORT_KEY = bankKey('b-m1-c2-b')
const POST_LONG_KEY = bankKey('b-m1-c3-b')
const POST_STEM = BANK.find(b => b.id === 'b-m1-c1-b')?.stem ?? ''
if (!POST_STEM) throw new Error('bank item b-m1-c1-b is missing')

const EM = '\u2014'
const EN = '\u2013'

/**
 * Since 6.10 the types have no legacy outcome and no `interactive` block, so
 * the fixtures that put one back go through this loose view of the data: the
 * guard reads the modules as data, and a cast is exactly how such a thing
 * would get past the compiler.
 */
type Loose = Record<string, unknown>

/** An `interactive` block as the legacy shape wrote it, which no reading may hold. */
function interactiveBlock(simId: string, config?: Record<string, unknown>): Block {
  return { kind: 'interactive', simId, ...(config ? { config } : {}) } as unknown as Block
}

/** Module 1's `lo1` first reading: an outcome other than `lo3`, so a rule is shown to walk every outcome. */
function lo1Reading(m: Module): ReadingItem {
  return reading(outcome(m, 'lo1'), 'r1')
}

export const BAD: CourseFixture[] = [
  // Every outcome is in the items shape (6.10): no legacy `lessons` field, and an `items` list.
  variant('an outcome with both lessons and items', ['shape'], ({ lo3 }) => {
    (lo3 as unknown as Loose).lessons = [{ id: 'l1', title: 'Using the multimeter on each component type', blocks: [{ kind: 'text', md: 'Old text.' }] }]
  }),
  variant('an outcome in the legacy lessons shape only', ['shape'], ({ m }) => {
    const lo1 = outcome(m, 'lo1') as unknown as Loose
    delete lo1.items
    lo1.lessons = [{ id: 'l1', title: 'What servicing actually involves', blocks: [{ kind: 'text', md: 'Old text.' }] }]
  }),
  variant('an outcome with neither lessons nor items', ['shape'], ({ lo3 }) => {
    delete (lo3 as unknown as Loose).items
  }),
  variant('an outcome whose items is not a list', ['shape'], ({ lo3 }) => {
    (lo3 as unknown as Loose).items = { r1: 'not a list' }
  }),

  // New-format outcome.
  variant('an outcome with no items at all', ['has-reading', 'example'], ({ lo3 }) => {
    lo3.items = []
  }),
  variant('an outcome with a lab and no reading', ['has-reading', 'lab-after-reading', 'example'], ({ lo3, lab1 }) => {
    lo3.items = [lab1]
  }),
  variant('a lab before the first reading', ['lab-after-reading'], ({ lo3, r1, r2, lab1 }) => {
    lo3.items = [lab1, r1, r2]
  }),
  variant('an outcome with no worked example', ['example'], ({ r1, r2 }) => {
    r1.blocks = r1.blocks.filter(b => b.kind !== 'example')
    r2.blocks = r2.blocks.filter(b => b.kind !== 'example')
  }),
  // Handover note 0.4: the freeze test does not collect an interactive block
  // inside a new reading, so an added lab there passes it. This guard must not.
  variant('an interactive block inside a reading', ['no-interactive'], ({ r2 }) => {
    r2.blocks.push(interactiveBlock('multimeter', { preset: 'identify' }))
  }),
  variant('an interactive block in a reading of another outcome', ['no-interactive'], ({ m }) => {
    lo1Reading(m).blocks.push(interactiveBlock('multimeter', { preset: 'identify' }))
  }),
  variant('an interactive block first in a reading', ['no-interactive'], ({ r1 }) => {
    r1.blocks.unshift(interactiveBlock('psu'))
  }),
  variant('two readings with one id', ['unique-ids'], ({ r2 }) => {
    r2.id = 'r1'
  }),
  variant('a lab sharing a reading id', ['unique-ids'], ({ lab1 }) => {
    lab1.id = 'r2'
  }),
  variant('a lab called quiz', ['reserved-quiz'], ({ lab1 }) => {
    lab1.id = 'quiz'
  }),
  variant('a reading called quiz', ['reserved-quiz'], ({ r2 }) => {
    r2.id = 'quiz'
  }),
  variant('an item id with a slash', ['id-format'], ({ r2 }) => {
    r2.id = 'r/2'
  }),
  variant('an empty item id', ['id-format'], ({ lab1 }) => {
    lab1.id = ''
  }),
  variant('an item id with a capital and a space', ['id-format'], ({ r2 }) => {
    r2.id = 'Reading 2'
  }),

  // Reading.
  variant('a reading title of 61 characters', ['reading-title'], ({ r1 }) => {
    r1.title = 'Asking the meter the right question'.padEnd(61, '.')
  }),
  variant('one learn line', ['learn'], ({ r1 }) => {
    r1.learn = r1.learn.slice(0, 1)
  }),
  variant('five learn lines', ['learn'], ({ r1 }) => {
    r1.learn = [...r1.learn, 'Explain one more thing', 'Explain a fifth thing']
  }),
  variant('two summary lines', ['summary'], ({ r1 }) => {
    r1.summary = r1.summary.slice(0, 2)
  }),
  variant('six summary lines', ['summary'], ({ r2 }) => {
    r2.summary = [...r2.summary, 'One line too many.']
  }),
  variant('501 words of prose', ['prose'], ({ r1 }) => {
    padTo(r1, 501)
  }),
  variant('a steps block of ten', ['steps-cap'], ({ r2 }) => {
    const s = block(r2, 'steps')
    s.items = [...s.items, 'With the supply restored, check the appliance again.']
  }),
  variant('a table of nine rows', ['table-cap'], ({ r1 }) => {
    const t = block(r1, 'table')
    t.rows = Array.from({ length: 9 }, (_, i) => [`Mode ${i}`, 'A question', 'A part'])
  }),
  variant('a reading set to 11 minutes', ['minutes'], ({ r1 }) => {
    r1.minutes = 11
  }),
  variant('a reading set to 1 minute', ['minutes'], ({ r1 }) => {
    r1.minutes = 1
  }),
  variant('a reading whose computed minutes pass 10', ['minutes'], ({ r1 }) => {
    // r1 computes to 4 (309 words, one table); seven more tables make 11.
    for (let i = 0; i < 7; i++) r1.blocks.push({ kind: 'table', headers: ['A', 'B'], rows: [['a', 'b']] })
  }),
  variant('a procedure with no title', ['steps-title'], ({ r2 }) => {
    delete block(r2, 'steps').title
  }),
  variant('a procedure with a blank title', ['steps-title'], ({ r2 }) => {
    block(r2, 'steps').title = '  '
  }),
  variant('a reading with no blocks', ['reading-blocks'], ({ r1 }) => {
    r1.blocks = []
  }),

  // Lab.
  variant('a lab whose simId is not registered', ['sim'], ({ lab1 }) => {
    lab1.simId = 'no-such-sim'
  }),
  variant('a lab whose simId is an Object.prototype name', ['sim'], ({ lab1 }) => {
    lab1.simId = 'constructor'
  }),
  variant('a lab with an empty brief', ['brief'], ({ lab1 }) => {
    lab1.brief = ''
  }),
  variant('a lab with a blank brief', ['brief'], ({ lab1 }) => {
    lab1.brief = ' \n '
  }),
  variant('a lab of 4 minutes', ['lab-minutes'], ({ lab1 }) => {
    lab1.minutes = 4
  }),
  variant('a lab of 21 minutes', ['lab-minutes'], ({ lab1 }) => {
    lab1.minutes = 21
  }),

  // Diagrams.
  variant('a diagram that is not in the registry', ['diagram'], ({ r1 }) => {
    r1.blocks.push({ kind: 'diagram', diagramId: 'no-such-diagram', alt: 'A drawing of a meter.' })
  }, ['probe-hold']),
  variant('a diagram in another outcome that is not in the registry', ['diagram'], ({ m }) => {
    lo1Reading(m).blocks.push({ kind: 'diagram', diagramId: 'no-such-diagram', alt: 'A drawing of a bench.' })
  }),

  // No em dash and no en dash.
  variant('an em dash in a learn line', ['dash'], ({ r1 }) => {
    r1.learn = [`Pick a range ${EM} and read the display`, ...r1.learn.slice(1)]
  }),
  variant('an en dash in a table cell', ['dash'], ({ r1 }) => {
    const t = block(r1, 'table')
    t.rows = [['Ohms', 'How much does this resist current?', `Resistors, 10${EN}100 ohms`], ...t.rows.slice(1)]
  }),
  variant('an em dash in a section name', ['dash'], ({ lo3 }) => {
    lo3.name = `Testing components ${EM} with a multimeter`
  }),
  variant('an en dash in a lab brief', ['dash'], ({ lab1 }) => {
    lab1.brief = `Five parts ${EN} measure each one.`
  }),
  variant('an em dash in a worked example result', ['dash'], ({ r2 }) => {
    const e = block(r2, 'example')
    e.result = `The capacitor is empty ${EM} go on.`
  }),
  variant('an em dash in a procedure title', ['dash'], ({ r2 }) => {
    block(r2, 'steps').title = `Measure a resistor ${EM} inside a mains appliance`
  }),
  variant('an em dash in a diagram caption', ['dash'], ({ r1 }) => {
    r1.blocks.push({ kind: 'diagram', diagramId: 'probe-hold', alt: 'Two probes.', caption: `Probes ${EM} held by the grips` })
  }, ['probe-hold']),
  variant('an en dash in a reading of another outcome', ['dash'], ({ m }) => {
    lo1Reading(m).blocks.push({ kind: 'note', md: `Steps 1${EN}3 come first.` })
  }),

  // Surfaces do not carry answers. Module 1 keys: m1-lo3-q1 "It is within
  // tolerance and is good", m1-lo3-q2 "Continuity" (short: whole words only),
  // bank b-m1-c2-a "270 ohms" (short), b-m1-c3-a "The path through the
  // component is broken".
  variant('a reading title holding a formative key', ['answer-surface'], ({ r1 }) => {
    r1.title = 'Why it is within tolerance and is good'
  }),
  variant('a reading title holding a short key as a whole word', ['answer-surface'], ({ r1 }) => {
    r1.title = 'Checking a fuse with continuity'
  }),
  variant('a reading title holding a short key in capitals', ['answer-surface'], ({ r1 }) => {
    r1.title = 'CONTINUITY, AND WHEN TO USE IT'
  }),
  variant('a reading title opening on a short key', ['answer-surface'], ({ r1 }) => {
    r1.title = 'Continuity: the fuse test'
  }),
  variant('a long key glued to a longer word', ['answer-surface'], ({ r1 }) => {
    r1.title = 'Why it is within tolerance and is goodness'
  }),
  variant('a lab title holding a short bank key with a digit', ['answer-surface'], ({ lab1 }) => {
    lab1.title = 'Multimeter lab: find the 270 ohms part'
  }),
  variant('a learn line holding a formative key', ['answer-surface'], ({ r2 }) => {
    r2.learn = ['Decide when it is within tolerance and is good', ...r2.learn.slice(1)]
  }),
  variant('a lab brief holding a bank key', ['answer-surface'], ({ lab1 }) => {
    lab1.brief = 'Measure each part. An OL reading means the path through the component is broken.'
  }),
  variant('a section name holding a short key', ['answer-surface'], ({ lo3 }) => {
    lo3.name = 'Continuity and the other modes'
  }),
  variant('a diagram caption holding a formative key', ['answer-surface'], ({ r1 }) => {
    r1.blocks.push({ kind: 'diagram', diagramId: 'probe-hold', alt: 'A meter reading.', caption: 'The reading: it is within tolerance and is good' })
  }, ['probe-hold']),
  // 6.11: headings, steps titles and example titles are surfaces too (CLAUDE.md).
  variant('a heading holding a short key', ['answer-surface'], ({ r1 }) => {
    r1.blocks.push({ kind: 'heading', text: 'Continuity for a fuse' })
  }),
  variant('a steps title holding a formative key', ['answer-surface'], ({ r2 }) => {
    block(r2, 'steps').title = 'Show it is within tolerance and is good'
  }),
  variant('an example title holding a formative key', ['answer-surface'], ({ r1 }) => {
    block(r1, 'example').title = 'Why it is within tolerance and is good'
  }),

  // Readings do not reuse bank cases.
  variant('a reading holding a bank stem', ['bank-case'], ({ r1 }) => {
    r1.blocks.push({ kind: 'text', md: 'Try one. A resistor is banded red, violet, brown, gold. What is its value?' })
  }),
  variant('a reading holding a short bank key', ['bank-case'], ({ r2 }) => {
    r2.blocks.push({ kind: 'text', md: 'A part marked 270 ohms reads 268 on the meter.' })
  }),
  variant('a procedure step holding a long bank key', ['bank-case'], ({ r2 }) => {
    const s = block(r2, 'steps')
    s.items = [...s.items.slice(0, 8), 'If the meter shows OL, the path through the component is broken.']
  }),
  variant('a lab title holding a short post-test key', ['answer-surface'], ({ lab1 }) => {
    lab1.title = `Multimeter lab: find the ${POST_SHORT_KEY} part`
  }),
  variant('a learn line holding a long post-test key', ['answer-surface', 'bank-case'], ({ r2 }) => {
    r2.learn = [`Explain that ${POST_LONG_KEY.toLowerCase()}`, ...r2.learn.slice(1)]
  }),
  variant('a reading holding a short post-test key', ['bank-case'], ({ r2 }) => {
    r2.blocks.push({ kind: 'text', md: `A part marked ${POST_SHORT_KEY} reads a little high.` })
  }),
  variant('a reading holding a post-test stem', ['bank-case'], ({ r1 }) => {
    r1.blocks.push({ kind: 'note', md: POST_STEM })
  }),
  variant('a reading holding another module\'s bank stem', ['bank-case'], ({ r1 }) => {
    // b-m3-c1-a, a Module 3 stem: the post-test of any module must not be recall.
    r1.blocks.push({ kind: 'note', md: BANK_M3_STEM })
  }),

  // Each displayed section name is unique within the module.
  variant('two outcomes with one name', ['name-unique'], ({ m, lo3 }) => {
    outcome(m, 'lo2').name = lo3.name ?? ''
  }),
  variant('a name equal to another outcome\'s title', ['name-unique'], ({ m, lo3 }) => {
    // lo1 unnamed, so the outline shows its title (since 6.1 the real lo1 has a name).
    delete outcome(m, 'lo1').name
    lo3.name = outcome(m, 'lo1').title
  }),

  // The competency line the module page prints.
  variant('an outcome title that matches no competency', ['competency-missing'], ({ lo3 }) => {
    lo3.title = 'Demonstrate procedures in testing electronic parts'
  }),
]

/** On a limit: each must pass. */
export const EDGE: CourseFixture[] = [
  variant('a reading title of exactly 60 characters', [], ({ r1 }) => {
    r1.title = 'Asking the meter the right question'.padEnd(60, '.')
  }),
  variant('two learn lines', [], ({ r1 }) => {
    r1.learn = r1.learn.slice(0, 2)
  }),
  variant('four learn lines', [], ({ r1 }) => {
    r1.learn = [...r1.learn, 'Explain a fourth thing']
  }),
  variant('three summary lines', [], ({ r1 }) => {
    r1.summary = r1.summary.slice(0, 3)
  }),
  variant('five summary lines (r2 as written)', [], () => {}),
  variant('exactly 500 words of prose', [], ({ r1 }) => {
    padTo(r1, 500)
  }),
  variant('a steps block of nine (r2 as written)', [], () => {}),
  variant('a table of eight rows', [], ({ r1 }) => {
    const t = block(r1, 'table')
    t.rows = Array.from({ length: 8 }, (_, i) => [`Mode ${i}`, 'A question', 'A part'])
  }),
  variant('a reading set to 10 minutes', [], ({ r1 }) => {
    r1.minutes = 10
  }),
  variant('a reading set to 2 minutes', [], ({ r1 }) => {
    r1.minutes = 2
  }),
  variant('a reading whose computed minutes are exactly 10', [], ({ r1 }) => {
    for (let i = 0; i < 6; i++) r1.blocks.push({ kind: 'table', headers: ['A', 'B'], rows: [['a', 'b']] })
  }),
  variant('a lab of 5 minutes', [], ({ lab1 }) => {
    lab1.minutes = 5
  }),
  variant('a lab of 20 minutes', [], ({ lab1 }) => {
    lab1.minutes = 20
  }),
  variant('a lab after only the first reading', [], ({ lo3, r1, r2, lab1 }) => {
    lo3.items = [r1, lab1, r2]
  }),
  variant('a worked example in only one reading', [], ({ r1 }) => {
    r1.blocks = r1.blocks.filter(b => b.kind !== 'example')
  }),
  variant('a diagram that is in the registry', [], ({ r1 }) => {
    r1.blocks.push({ kind: 'diagram', diagramId: 'probe-hold', alt: 'Two probes on a resistor.', caption: 'Hold the probes by their grips' })
  }, ['probe-hold']),
  variant('a short key inside a longer word', [], ({ r1 }) => {
    r1.title = 'Finding a discontinuity'
  }),
  variant('a short key with a digit inside a longer number', [], ({ lab1 }) => {
    lab1.title = 'Multimeter lab: parts up to 1270 ohms'
  }),
  variant('a short bank key inside a longer number in the text', [], ({ r2 }) => {
    r2.blocks.push({ kind: 'text', md: 'A part marked 2270 ohms reads 2268 on the meter.' })
  }),
  variant('a formative key in the body text, which is what a lesson is for', [], ({ r1 }) => {
    r1.blocks.push({ kind: 'text', md: 'When the reading sits inside the band, it is within tolerance and is good.' })
  }),
]
