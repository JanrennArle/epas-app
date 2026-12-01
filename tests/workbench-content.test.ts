import { APPLIANCES, APPLIANCE_ORDER } from '../src/content/workbench'
import { ACTIVITIES } from '../src/content/activities'
import {
  TEST_SETTINGS, applyReassemblyTap, currentReassemblyStep, findNumbering, hoverLabel, partsListOrder, reassemblyOrder,
  rebuildListOrder, scoreReassembly,
} from '../src/lib/workbench'
import type { Appliance, ReassemblyState } from '../src/lib/workbench'
import { buildGeometry, triangleCount } from '../src/interactives/workbench/shapes'

const all = APPLIANCE_ORDER.map(id => APPLIANCES[id]).filter((a): a is Appliance => a !== undefined)

/** Every student-facing string an appliance carries. */
function strings(a: Appliance): string[] {
  const out = [a.name, a.reassemblyFinish]
  for (const p of a.parts) {
    out.push(p.name, p.what, p.does)
    if (p.danger) out.push(p.danger)
    if (p.test) out.push(p.test.setting, p.test.probes, p.test.healthy)
  }
  for (const s of a.takeApart) out.push(s.text, s.why)
  for (const q of a.questions) out.push(q.prompt, q.reason)
  return out
}

/**
 * A student who knows nothing and sweeps `order` again and again, tapping
 * every chip, until the appliance is back together. The score is the one
 * the screen records.
 */
function blindRebuild(a: Appliance, order: string[]): number {
  let st: ReassemblyState = { placed: [], wrongSteps: [] }
  for (let pass = 0; pass <= order.length && currentReassemblyStep(a, st.placed); pass++) {
    for (const id of order) {
      if (!currentReassemblyStep(a, st.placed)) break
      st = applyReassemblyTap(a, st, id).state
    }
  }
  expect(currentReassemblyStep(a, st.placed), `${a.id} blind run finishes`).toBeNull()
  return scoreReassembly(reassemblyOrder(a), st.wrongSteps).score
}

/** Appliances that must carry at least one danger part. Pinned by id. */
const MUST_HAVE_DANGER = ['lamp', 'fan', 'tv', 'control-board']

describe('workbench appliances', () => {
  it('registers every appliance in the switcher, and only those', () => {
    expect([...APPLIANCE_ORDER].sort()).toEqual(Object.keys(APPLIANCES).sort())
    for (const a of all) expect(APPLIANCES[a.id], a.id).toBe(a)
  })

  it('gives every part a unique id and resolves every reference', () => {
    for (const a of all) {
      const ids = a.parts.map(p => p.id)
      expect(new Set(ids).size, a.id).toBe(ids.length)
      for (const s of a.takeApart) for (const id of s.remove) expect(ids, `${a.id} ${s.id}`).toContain(id)
      for (const q of a.questions) expect(ids, `${a.id} ${q.id}`).toContain(q.answer)
      if (a.fallbackActivity) expect(ACTIVITIES[a.fallbackActivity], a.id).toBeDefined()
    }
  })

  it('removes every non-base part in exactly one step, and never a base part', () => {
    for (const a of all) {
      expect(a.parts.some(p => p.base), `${a.id} has a base`).toBe(true)
      const removed = a.takeApart.flatMap(s => s.remove)
      for (const p of a.parts) {
        const n = removed.filter(id => id === p.id).length
        expect(n, `${a.id} ${p.id}`).toBe(p.base ? 0 : 1)
      }
    }
  })

  it('gives every removable part somewhere to move', () => {
    for (const a of all) {
      for (const p of a.parts) {
        if (p.base) continue
        expect(Math.hypot(...p.explode), `${a.id} ${p.id}`).toBeGreaterThan(0)
      }
    }
  })

  it('starts with an unplug step that removes nothing, and ends by restoring the supply', () => {
    for (const a of all) {
      const first = a.takeApart[0]
      expect(first?.remove, a.id).toEqual([])
      expect(first?.text.startsWith('Unplug'), a.id).toBe(true)
      expect(a.reassemblyFinish.startsWith('Restore the supply'), a.id).toBe(true)
      expect(a.takeApart.slice(1).every(s => s.remove.length > 0), a.id).toBe(true)
      expect(reassemblyOrder(a).length, a.id).toBe(a.takeApart.length - 1)
    }
  })

  // A charge-holding part cannot be discharged before the case is open, so
  // the discharge instruction lives in the step that reaches it, or earlier.
  it('says to discharge before any danger part comes out', () => {
    for (const a of all) {
      for (const p of a.parts.filter(q => q.danger)) {
        const at = a.takeApart.findIndex(s => s.remove.includes(p.id))
        const upTo = a.takeApart.slice(0, at + 1).map(s => s.text).join(' ')
        expect(/discharge/i.test(upTo), `${a.id} ${p.id}`).toBe(true)
      }
    }
  })

  it('marks at least one danger part where the appliance holds a charge', () => {
    for (const id of MUST_HAVE_DANGER) {
      const a = APPLIANCES[id]
      if (!a) continue
      expect(a.parts.some(p => p.danger), id).toBe(true)
    }
  })

  it('never gives away an answer in its own question', () => {
    for (const a of all) {
      const answers = a.questions.map(q => q.answer)
      expect(new Set(answers).size, a.id).toBe(answers.length)
      for (const q of a.questions) {
        const part = a.parts.find(p => p.id === q.answer)!
        expect(q.prompt.toLowerCase(), `${a.id} ${q.id}`).not.toContain(part.name.toLowerCase())
        expect(new RegExp(`\\b${q.answer}\\b`, 'i').test(q.prompt), `${a.id} ${q.id}`).toBe(false)
      }
    }
  })

  it('does not ask its questions in the order the parts are listed', () => {
    for (const a of all) {
      const answers = a.questions.map(q => q.answer)
      const listed = a.parts.map(p => p.id).filter(id => answers.includes(id))
      expect(answers.join(), `${a.id} forwards`).not.toBe(listed.join())
      expect(answers.join(), `${a.id} backwards`).not.toBe([...listed].reverse().join())
    }
  })

  // Explore lists the parts by name in authoring order. If Find listed its
  // numbered chips in that order too, the N-th chip would be the N-th part
  // whatever its label says, and every question could be answered from
  // remembered positions. Find lists Part 1 to Part N top to bottom instead,
  // and that numbering is never the authoring order or its reverse.
  it('lists Find the part chips in numbering order, never in authoring order', () => {
    for (const a of all) {
      const authored = a.parts.map(p => p.id)
      for (let seed = 0; seed < 500; seed++) {
        const numbering = findNumbering(a, seed)
        const listed = partsListOrder(a, numbering).map(p => p.id)
        expect(listed, `${a.id} seed ${seed} reads Part 1 to Part N`).toEqual(numbering)
        expect(listed.join(), `${a.id} seed ${seed} forwards`).not.toBe(authored.join())
        expect(listed.join(), `${a.id} seed ${seed} backwards`).not.toBe([...authored].reverse().join())
      }
    }
  })

  // The tenth exploit. Put it back listed the parts in authoring order, which
  // follows the take-apart order, and reassembly is that order reversed: a
  // student tapping the list bottom-up rebuilt the fan 10 of 10 without
  // knowing a thing. This plays a blind tapper who sweeps the listed chips
  // top-down (or bottom-up), pass after pass until everything is back,
  // through applyReassemblyTap, the same function the screen scores with, so
  // only a real ordering mistake costs a step.
  it('gives a blind tapper of the Put it back list no better than chance', () => {
    const SEEDS = 500
    for (const a of all) {
      let total = 0
      for (let seed = 0; seed < SEEDS; seed++) {
        const listed = rebuildListOrder(a, seed).map(p => p.id)
        expect([...listed].sort(), `${a.id} seed ${seed} lists every part`).toEqual(a.parts.map(p => p.id).sort())
        for (const [dir, order] of [['top-down', listed], ['bottom-up', [...listed].reverse()]] as const) {
          const score = blindRebuild(a, order)
          expect(score, `${a.id} seed ${seed} ${dir}`).toBeLessThan(1)
          total += score
        }
      }
      // Measured over these seeds: a mean of 0.29 to 0.31 on every appliance, the
      // best single run 8 of 9. The defect gave 10 of 10 (fan), 8 of 9 (TV) and
      // 6 of 7 (lamp) bottom-up on every run. A sweep gets a step right whenever
      // the part it needs happens to come up first, so chance is not zero; 0.4
      // sits clear of chance and far below the defect.
      expect(total / (SEEDS * 2), `${a.id} mean`).toBeLessThan(0.4)
    }
  })

  // Descriptions say what a part is, what it does and how to test a healthy
  // one. Failure talk would turn the Workbench into a lookup table for the
  // fault labs, which ask the student to reason from readings.
  it('carries no failure or symptom language', () => {
    for (const a of all) {
      for (const s of strings(a)) {
        expect(/\b(fail|fails|failed|failing|faulty|symptom|symptoms)\b/i.test(s), `${a.id}: ${s}`).toBe(false)
      }
    }
  })

  it('uses only the meter settings the modules teach', () => {
    for (const a of all) {
      for (const p of a.parts) if (p.test) expect(TEST_SETTINGS, `${a.id} ${p.id}`).toContain(p.test.setting)
    }
  })

  it('has no em or en dash in any string', () => {
    for (const a of all) for (const s of strings(a)) expect(new RegExp('[\\u2013\\u2014]').test(s), `${a.id}: ${s}`).toBe(false)
  })

  it('stays within the triangle budget', () => {
    for (const a of all) {
      let n = 0
      for (const p of a.parts) {
        for (const inst of p.shapes) {
          const g = buildGeometry(inst.shape)
          n += triangleCount(g)
          g.dispose()
        }
      }
      expect(n, a.id).toBeLessThanOrEqual(40_000)
      expect(n, a.id).toBeGreaterThan(0)
    }
  })
})

describe('the hovered part', () => {
  // The strip over the view names the part under the mouse. In Find the part every
  // name is the answer to a question and the parts go by number, so it must name
  // nothing there, for every part of every appliance.
  it('is never named in Find the part', () => {
    for (const a of all) for (const p of a.parts) expect(hoverLabel(a, 'find', p.id), `${a.id} ${p.id}`).toBeNull()
  })

  it('is named in the modes that list parts by name', () => {
    for (const a of all) {
      for (const p of a.parts) {
        for (const mode of ['explore', 'apart', 'rebuild'] as const) expect(hoverLabel(a, mode, p.id)).toBe(p.name)
      }
      expect(hoverLabel(a, 'explore', null)).toBeNull()
    }
  })
})
