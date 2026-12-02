import { describe, expect, it } from 'vitest'
import { FOOTPRINTS } from '../src/content/pcb/footprints'
import { PART_GROUPS, PART_KINDS } from '../src/content/pcb/library'
import type { PartKindId } from '../src/content/pcb/library'
import {
  BOARD_LIMITS, CANVAS, MAX_PARTS, MAX_VALUE, applyDesignEdit, designCircuit, editDesign, emptyDesign, freeSpot, partSymbol,
  restoreDesign,
} from '../src/lib/design'
import type { Design, DesignEdit } from '../src/lib/design'
import { applyEdit, circuitOf, emptyBoard, restoreBoard, rotPt } from '../src/lib/pcb'
import type { Board, Pt, Rot } from '../src/lib/pcb'
import { checkBoard } from '../src/lib/pcbCheck'
import { FREE_MAX_PAGES, boardPdf, readOhms } from '../src/lib/pcbPdf'
import { fitText } from '../src/lib/pdfText'
import { schematicLayout, SCREEN_LABEL } from '../src/lib/schematic'
import { SYMBOL_PINS, turn } from '../src/lib/symbols'
import { starterBoard } from './fixtures/pcb/starter'

const run = (d: Design, ...edits: DesignEdit[]): Design => edits.reduce(applyDesignEdit, d)
const part = (d: Design, ref: string) => {
  const p = d.parts.find(q => q.ref === ref)
  if (!p) throw new Error(`no ${ref}`)
  return p
}
const pin = (d: Design, ref: string, id: string): Pt => {
  const s = partSymbol(part(d, ref))
  const p = s?.pins[id]
  if (!p) throw new Error(`no pin ${ref}.${id}`)
  return p
}
const netOfPin = (d: Design, member: string): string | null => {
  const c = designCircuit(d)
  return Object.entries(c.nets).find(([, ms]) => ms.includes(member))?.[0] ?? null
}

/** Battery, resistor and LED in a loop: the starter circuit drawn by hand. */
function ledLoop(): Design {
  let d = run(emptyDesign(),
    { kind: 'add', part: 'battery', at: { x: 10, y: 20 } },
    { kind: 'add', part: 'resistor', at: { x: 20, y: 10 } },
    { kind: 'add', part: 'led', at: { x: 30, y: 20 } },
  )
  d = run(d, { kind: 'rotate', ref: 'BT1' }, { kind: 'rotate', ref: 'LED1' })
  d = run(d,
    { kind: 'wire', points: [pin(d, 'BT1', '+'), pin(d, 'R1', '1')] },
    { kind: 'wire', points: [pin(d, 'R1', '2'), pin(d, 'LED1', 'A')] },
    { kind: 'wire', points: [pin(d, 'LED1', 'K'), { x: 30, y: 30 }, { x: 10, y: 30 }, pin(d, 'BT1', '-')] },
  )
  return d
}

describe('the parts library', () => {
  it('every kind has a group, a reference prefix, a value and a plain description', () => {
    const groups = new Set(PART_GROUPS.map(g => g.id))
    expect(new Set(PART_KINDS.map(k => k.id)).size).toBe(PART_KINDS.length)
    for (const k of PART_KINDS) {
      expect(groups.has(k.group), k.id).toBe(true)
      expect(k.prefix, k.id).toMatch(/^[A-Z]{1,3}$/)
      expect(k.value.length, k.id).toBeGreaterThan(0)
      expect(k.value.length, k.id).toBeLessThanOrEqual(MAX_VALUE)
      expect(k.describe.length, k.id).toBeGreaterThan(10)
      for (const s of [k.label, k.value, k.describe, ...k.footprints.map(f => f.label)]) {
        expect(/[–—]/.test(s), `${k.id}: ${s}`).toBe(false)
      }
    }
    // Each of the four groups the teacher picked has parts in it.
    for (const g of PART_GROUPS) expect(PART_KINDS.some(k => k.group === g.id), g.id).toBe(true)
  })

  it('a symbol pin is a footprint pad: the same ids on every footprint a kind offers', () => {
    for (const k of PART_KINDS) {
      expect(k.pins.length, k.id).toBe(SYMBOL_PINS[k.symbol].length)
      expect(new Set(k.pins).size, k.id).toBe(k.pins.length)
      expect(k.footprints.length, k.id).toBeGreaterThan(0)
      for (const f of k.footprints) {
        const fp = FOOTPRINTS[f.id]
        expect(fp, `${k.id} -> ${f.id}`).toBeDefined()
        expect(fp?.pads.map(p => p.id).sort(), `${k.id} -> ${f.id}`).toEqual([...k.pins].sort())
      }
    }
  })

  it('the symbols turn exactly as parts do', () => {
    for (const rot of [0, 90, 180, 270] as Rot[]) {
      for (const p of [{ x: 3, y: -2 }, { x: -1.5, y: 4 }, { x: 0, y: 0 }]) expect(turn(p, rot)).toEqual(rotPt(p, rot))
    }
  })

  it('every symbol pin sits on a whole grid point, apart from the others, at every turn', () => {
    for (const [kind, pins] of Object.entries(SYMBOL_PINS)) {
      for (const rot of [0, 90, 180, 270] as Rot[]) {
        const pts = pins.map(p => rotPt(p, rot))
        for (const p of pts) {
          expect(Number.isInteger(p.x) && Number.isInteger(p.y), `${kind} at ${rot}`).toBe(true)
        }
        expect(new Set(pts.map(p => `${p.x},${p.y}`)).size, kind).toBe(pts.length)
      }
    }
  })

  it('every kind draws, with its pins at the ends of its own leads', () => {
    let d = emptyDesign()
    PART_KINDS.forEach((k, i) => {
      d = run(d, { kind: 'add', part: k.id, at: { x: 8 + (i % 6) * 14, y: 8 + Math.floor(i / 6) * 14 } })
    })
    const sch = schematicLayout(designCircuit(d), { size: SCREEN_LABEL, maxW: 400, maxH: 300, spill: true })
    expect(sch.symbols).toHaveLength(PART_KINDS.length)
    for (const s of sch.symbols) {
      expect(s.strokes.length, s.ref).toBeGreaterThan(0)
      // Every pin is the end of some stroke of its symbol, so a wire there visibly meets it.
      const c = designCircuit(d)
      const sym = c.schematic.symbols.find(x => x.ref === s.ref)
      for (const [id, p] of Object.entries(sym?.pins ?? {})) {
        const mm = { x: (p.x - c.schematic.bounds.x) * sch.unit, y: (p.y - c.schematic.bounds.y) * sch.unit }
        const touches = s.strokes.some(st => st.pts.some(q => Math.hypot(q.x - mm.x, q.y - mm.y) < 1e-6))
        expect(touches, `${s.ref} pin ${id}`).toBe(true)
      }
    }
    // Chips show their pin numbers, the relay its contacts.
    const u = sch.symbols.find(s => s.kind === 'dip8')
    expect(u?.pinText.map(t => t.text).sort((a, b) => Number(a) - Number(b))).toEqual(['1', '2', '3', '4', '5', '6', '7', '8'])
    expect(sch.symbols.find(s => s.kind === 'relay')?.pinText.map(t => t.text).sort()).toEqual(['COM', 'NC', 'NO'])
  })
})

describe('editing a design', () => {
  it('adds parts with the next free reference, and reuses a gap', () => {
    let d = run(emptyDesign(), { kind: 'add', part: 'resistor', at: { x: 5, y: 5 } }, { kind: 'add', part: 'resistor', at: { x: 15, y: 5 } })
    expect(d.parts.map(p => p.ref)).toEqual(['R1', 'R2'])
    d = run(d, { kind: 'delete', ref: 'R1' }, { kind: 'add', part: 'resistor', at: { x: 25, y: 5 } })
    expect(d.parts.map(p => p.ref)).toEqual(['R2', 'R1'])
    expect(part(d, 'R2').value).toBe('1 kΩ')
    expect(part(d, 'R2').footprint).toBe('axial-400')
  })

  it('every value is editable, kept to the field length and free of control characters', () => {
    let d = run(emptyDesign(), { kind: 'add', part: 'resistor', at: { x: 5, y: 5 } })
    d = run(d, { kind: 'value', ref: 'R1', value: '4.7 kΩ\n' })
    expect(part(d, 'R1').value).toBe('4.7 kΩ')
    d = run(d, { kind: 'value', ref: 'R1', value: 'x'.repeat(100) })
    expect(part(d, 'R1').value).toHaveLength(MAX_VALUE)
    const same = run(d, { kind: 'value', ref: 'R1', value: part(d, 'R1').value })
    expect(same).toBe(d)
  })

  it('a footprint changes only to one the kind offers', () => {
    let d = run(emptyDesign(), { kind: 'add', part: 'resistor', at: { x: 5, y: 5 } })
    d = run(d, { kind: 'footprint', ref: 'R1', footprint: 'axial-600' })
    expect(part(d, 'R1').footprint).toBe('axial-600')
    expect(run(d, { kind: 'footprint', ref: 'R1', footprint: 'dip-8' })).toBe(d)
  })

  it('keeps every part and wire point inside the canvas, on whole grid points', () => {
    let d = run(emptyDesign(), { kind: 'add', part: 'led', at: { x: -40.6, y: 999 } })
    expect(part(d, 'LED1').at).toEqual({ x: 0, y: CANVAS.h })
    d = run(d, { kind: 'move', ref: 'LED1', at: { x: 12.4, y: 7.6 } })
    expect(part(d, 'LED1').at).toEqual({ x: 12, y: 8 })
  })

  it('clamps the board size to what the print file fits', () => {
    const d = run(emptyDesign(), { kind: 'board', w: 5, h: 9999 })
    expect(d.board).toEqual({ w: BOARD_LIMITS.minW, h: BOARD_LIMITS.maxH })
    expect(run(d, { kind: 'board', w: Number.NaN, h: 30 })).toBe(d)
  })

  it('a new part lands where its pins touch nothing', () => {
    const d = ledLoop()
    for (const k of PART_KINDS) {
      const at = freeSpot(d, k.id as PartKindId, { x: 20, y: 20 })
      const next = run(d, { kind: 'add', part: k.id, at })
      const added = next.parts[next.parts.length - 1]
      if (!added) throw new Error('not added')
      const c = designCircuit(next)
      // Not one of its pins is on a net: it joined nothing by landing.
      for (const id of k.pins) expect(netOfPin(next, `${added.ref}.${id}`), `${k.id} ${id}`).toBeNull()
      expect(Object.keys(c.nets)).toHaveLength(3)
    }
  })
})

describe('the nets come from the wires', () => {
  it('a drawn loop gives exactly its three nets, and the supply nets are wide', () => {
    const d = ledLoop()
    const c = designCircuit(d)
    expect(Object.values(c.nets).map(m => [...m].sort())).toEqual([
      ['BT1.+', 'R1.1'],
      ['BT1.-', 'LED1.K'],
      ['LED1.A', 'R1.2'],
    ])
    expect(c.powerNets.map(n => c.nets[n]?.some(m => m.startsWith('BT1.')))).toEqual([true, true])
    expect(c.id).toBe('free')
    expect(c.title).toBe('Free design')
  })

  it('a pin wired to nothing is on no net', () => {
    const d = run(ledLoop(), { kind: 'add', part: 'cap-ceramic', at: { x: 60, y: 40 } })
    expect(netOfPin(d, 'C1.1')).toBeNull()
  })

  it('two wires that only cross are not joined; one that ends on another is', () => {
    let d = run(emptyDesign(),
      { kind: 'add', part: 'resistor', at: { x: 10, y: 10 } },
      { kind: 'add', part: 'resistor', at: { x: 30, y: 20 } },
      { kind: 'add', part: 'resistor', at: { x: 30, y: 40 } },
    )
    // R1.2 runs down past y 20 to R3.1; R2's wire crosses it.
    d = run(d, { kind: 'wire', points: [pin(d, 'R1', '2'), { x: 12, y: 40 }, pin(d, 'R3', '1')] })
    d = run(d, { kind: 'wire', points: [{ x: 5, y: 25 }, { x: 20, y: 25 }] })
    expect(netOfPin(d, 'R1.2')).toBe(netOfPin(d, 'R3.1'))
    expect(netOfPin(d, 'R2.1')).toBeNull()
    // R2.1 wired to the middle of the R1 to R3 wire: a T, so it joins.
    d = run(d, { kind: 'wire', points: [pin(d, 'R2', '1'), { x: 12, y: 20 }] })
    expect(netOfPin(d, 'R2.1')).toBe(netOfPin(d, 'R1.2'))
  })

  it('wires follow a part that moves or turns, so its connections stay', () => {
    let d = ledLoop()
    const before = designCircuit(d).nets
    d = run(d, { kind: 'move', ref: 'R1', at: { x: 22, y: 4 } })
    expect(designCircuit(d).nets).toEqual(before)
    d = run(d, { kind: 'rotate', ref: 'R1' }, { kind: 'rotate', ref: 'LED1' })
    expect(Object.values(designCircuit(d).nets).map(m => [...m].sort())).toEqual(Object.values(before).map(m => [...m].sort()))
    for (const w of d.wires) {
      for (let i = 1; i < w.points.length; i++) {
        const a = w.points[i - 1]
        const b = w.points[i]
        expect(a && b && (a.x === b.x || a.y === b.y), `${w.id} step ${i}`).toBe(true)
      }
    }
  })

  it('deleting a wire breaks its net', () => {
    const d = ledLoop()
    const w = d.wires[0]
    if (!w) throw new Error('no wire')
    expect(netOfPin(run(d, { kind: 'deleteWire', id: w.id }), 'BT1.+')).toBeNull()
  })
})

describe('a free board', () => {
  /** The starter fixture's copper, laid for the same circuit drawn by hand. */
  function routedFree(): Board {
    let b: Board = { ...emptyBoard('free'), design: ledLoop() }
    const rename: Record<string, string> = { J1: 'BT1', R1: 'R1', LED1: 'LED1' }
    for (const pl of starterBoard.placements) {
      const ref = rename[pl.ref] ?? pl.ref
      b = applyEdit(b, { kind: 'place', ref, at: pl.at })
      for (let r = 0; r < pl.rot / 90; r++) b = applyEdit(b, { kind: 'rotate', ref })
    }
    for (const t of starterBoard.traces) b = applyEdit(b, { kind: 'addTrace', trace: t })
    return b
  }

  it('is checked against its own schematic and passes when the copper matches', () => {
    const b = routedFree()
    expect(circuitOf(b)?.parts.map(p => p.ref)).toEqual(['BT1', 'R1', 'LED1'])
    const r = checkBoard(b)
    expect(r.errors).toEqual([])
    expect(r.passed).toBe(true)
  })

  it('fails once the schematic asks for a connection the copper does not make', () => {
    let b = routedFree()
    b = editDesign(b, { kind: 'add', part: 'cap-ceramic', at: { x: 50, y: 40 } })
    const d = b.design
    if (!d) throw new Error('no design')
    b = editDesign(b, { kind: 'wire', points: [pin(d, 'C1', '1'), { x: 50, y: 30 }] })
    expect(checkBoard(b).passed).toBe(false)
  })

  it('takes a deleted part off the board, keeps the copper, and clears the pass', () => {
    const b = { ...routedFree(), passed: true }
    const next = editDesign(b, { kind: 'delete', ref: 'LED1' })
    expect(next.placements.map(p => p.ref)).toEqual(['BT1', 'R1'])
    expect(next.traces).toEqual(b.traces)
    expect(next.passed).toBe(false)
    // Not a free board: nothing to edit.
    const fixed = emptyBoard('starter')
    expect(editDesign(fixed, { kind: 'add', part: 'resistor', at: { x: 1, y: 1 } })).toBe(fixed)
  })

  it('prints, with typed text made safe, long values cut to their column, and bands read from a typed value', () => {
    let b = routedFree()
    b = editDesign(b, { kind: 'value', ref: 'R1', value: '4k7 1/4 W' })
    b = editDesign(b, { kind: 'value', ref: 'LED1', value: 'Red ± 5% — bright' })
    b = editDesign(b, { kind: 'value', ref: 'BT1', value: 'A very long battery description here' })
    b = editDesign(b, { kind: 'title', title: 'Ana’s blinker' })
    b = { ...b, passed: checkBoard(b).passed }
    const pdf = boardPdf(b, { code: 'EPAS-ABC234', date: '2026-11-28' })
    expect([...pdf].every(ch => ch.charCodeAt(0) <= 127)).toBe(true)
    expect(pdf).toContain('Ana?s blinker')
    expect(pdf).toContain('Red +/- 5% - bright')
    // Kept to the 32 character field, then cut to the 36 mm value column with "...".
    const cut = fitText('A very long battery description here'.slice(0, MAX_VALUE), 8, 36)
    expect(cut.endsWith('...')).toBe(true)
    expect(cut.length).toBeLessThan(MAX_VALUE)
    expect(pdf).toContain(`(${cut})`)
    expect(pdf).toContain('yellow, violet, red, gold')
  })

  it('reads a resistance typed the usual ways, and nothing else', () => {
    const cases: Array<[string, number | null]> = [
      ['470', 470], ['470R', 470], ['470 ohm', 470], ['470 Ω', 470], ['4.7k', 4700], ['4k7', 4700], ['4.7 kΩ', 4700],
      ['2M2', 2200000], ['1 MΩ', 1000000], ['10 Ω 1 W', 10], ['1 kΩ ¼ W', 1000], ['4k7 1/4 W', 4700],
      ['', null], ['red', null], ['4.7uF', null], ['1N4007', null],
    ]
    for (const [v, ohms] of cases) expect(readOhms(v), v).toBe(ohms)
  })

  it('the most parts allowed, on the biggest board, still print', () => {
    let d = run(emptyDesign(), { kind: 'board', w: BOARD_LIMITS.maxW, h: BOARD_LIMITS.maxH })
    for (let i = 0; i < MAX_PARTS + 5; i++) d = run(d, { kind: 'add', part: 'resistor', at: { x: (i % 15) * 6 + 3, y: Math.floor(i / 15) * 4 + 2 } })
    expect(d.parts).toHaveLength(MAX_PARTS)
    d = d.parts.reduce((acc, p) => run(acc, { kind: 'value', ref: p.ref, value: 'W'.repeat(MAX_VALUE) }), d)
    let b: Board = { ...emptyBoard('free'), design: d }
    d.parts.forEach((p, i) => {
      b = applyEdit(b, { kind: 'place', ref: p.ref, at: { x: 2.54 + (i % 10) * 15.24, y: 5.08 + Math.floor(i / 10) * 7.62 } })
    })
    expect(checkBoard(b).errors.filter(e => !e.warning)).toEqual([])
    const pdf = boardPdf({ ...b, passed: true }, { code: 'EPAS-ABC234', date: '2026-11-28' })
    expect((pdf.match(/\/Type \/Page/g) ?? []).length).toBeLessThanOrEqual(FREE_MAX_PAGES)
  })

  it('every kind on the biggest board prints within the page limit', () => {
    // Shelf-pack every kind's footprint onto the biggest board allowed.
    let d = run(emptyDesign(), { kind: 'board', w: BOARD_LIMITS.maxW, h: BOARD_LIMITS.maxH })
    PART_KINDS.forEach((k, i) => {
      d = run(d, { kind: 'add', part: k.id, at: { x: 4 + (i % 8) * 12, y: 4 + Math.floor(i / 8) * 12 } })
      const big = k.footprints[k.footprints.length - 1]
      const p = d.parts[d.parts.length - 1]
      if (big && p) d = run(d, { kind: 'footprint', ref: p.ref, footprint: big.id })
    })
    let b: Board = { ...emptyBoard('free'), design: d }
    let x = 4
    let y = 6
    let rowH = 0
    for (const p of d.parts) {
      const fp = FOOTPRINTS[p.footprint]
      if (!fp) throw new Error(p.footprint)
      const c = fp.courtyard
      if (x + c.w + 2 > BOARD_LIMITS.maxW) {
        x = 4
        y += rowH + 2
        rowH = 0
      }
      const at = { x: Math.ceil((x - c.x) / 2.54) * 2.54, y: Math.ceil((y - c.y) / 2.54) * 2.54 }
      b = applyEdit(b, { kind: 'place', ref: p.ref, at })
      x = at.x + c.x + c.w + 2
      rowH = Math.max(rowH, c.h)
    }
    const r = checkBoard(b)
    expect(r.errors.filter(e => !e.warning)).toEqual([])
    const pdf = boardPdf({ ...b, passed: true }, { code: 'EPAS-ABC234', date: '2026-11-28' })
    expect((pdf.match(/\/Type \/Page\b/g) ?? []).length).toBeLessThanOrEqual(FREE_MAX_PAGES)
    // The legend beside a wide board is narrow, so the note wraps: read the drawn words in order.
    const words = [...pdf.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map(m => m[1]).join(' ')
    expect(words).toContain('The dot marks pin 1 of a chip.')
  })
})

describe('loading a free board', () => {
  it('round-trips a saved board, design and all, never passed', () => {
    const b: Board = { ...emptyBoard('free'), design: ledLoop(), passed: true }
    const back = restoreBoard(JSON.parse(JSON.stringify(b)), 'free')
    expect(back.design).toEqual(b.design)
    expect(back.passed).toBe(false)
  })

  it('makes anything stored safe: junk, unknown kinds, repeated refs and broken wires are dropped', () => {
    expect(restoreDesign(null)).toEqual(emptyDesign())
    expect(restoreDesign('x')).toEqual(emptyDesign())
    const d = restoreDesign({
      title: 'T'.repeat(200),
      board: { w: 9999, h: 1 },
      parts: [
        { ref: 'R1', kind: 'resistor', value: '1k', footprint: 'dip-8', at: { x: 3, y: 4 }, rot: 90 },
        { ref: 'R1', kind: 'resistor', value: 'again', footprint: 'axial-400', at: { x: 9, y: 4 }, rot: 0 },
        { ref: 'Z1', kind: 'flux-capacitor', value: '1.21 GW', at: { x: 9, y: 9 }, rot: 0 },
        { ref: 'bad ref', kind: 'led', at: { x: 1, y: 1 }, rot: 0 },
        { ref: 'C1', kind: 'cap-ceramic', value: 7, at: { x: Number.NaN, y: 1 }, rot: 0 },
        { ref: 'C2', kind: 'cap-ceramic', at: { x: 1, y: 1 }, rot: 45 },
      ],
      wires: [
        { id: 'w1', points: [{ x: 1, y: 1 }, { x: 4, y: 5 }] },
        { id: 'w1', points: [{ x: 1, y: 1 }, { x: 2, y: 1 }] },
        { id: 'w2', points: [{ x: 1, y: 1 }] },
        { id: 'w3', points: [{ x: 1, y: 1 }, 'x'] },
      ],
    })
    expect(d.title).toHaveLength(40)
    expect(d.board).toEqual({ w: BOARD_LIMITS.maxW, h: BOARD_LIMITS.minH })
    expect(d.parts).toEqual([{ ref: 'R1', kind: 'resistor', value: '1k', footprint: 'axial-400', at: { x: 3, y: 4 }, rot: 90 }])
    // The diagonal is squared off into a corner.
    expect(d.wires).toEqual([{ id: 'w1', points: [{ x: 1, y: 1 }, { x: 4, y: 1 }, { x: 4, y: 5 }] }])
  })

  it('keeps only placements of parts the design still has', () => {
    const b: Board = { ...emptyBoard('free'), design: ledLoop() }
    const raw = JSON.parse(JSON.stringify({ ...b, placements: [{ ref: 'R1', at: { x: 5.08, y: 5.08 }, rot: 0 }, { ref: 'Q9', at: { x: 1, y: 1 }, rot: 0 }] }))
    expect(restoreBoard(raw, 'free').placements.map(p => p.ref)).toEqual(['R1'])
  })
})
