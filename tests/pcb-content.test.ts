import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FOOTPRINTS } from '../src/content/pcb/footprints'
import { CIRCUITS, CIRCUIT_ORDER } from '../src/content/pcb/circuits'
import { netOf, padWorld } from '../src/lib/pcb'
import type { Circuit, Footprint, PadDef } from '../src/lib/pcb'

const circuits: Circuit[] = CIRCUIT_ORDER.map(id => CIRCUITS[id])

function fp(id: string): Footprint {
  const f = FOOTPRINTS[id]
  if (!f) throw new Error(`no footprint ${id}`)
  return f
}

function pad(f: Footprint, id: string): PadDef {
  const p = f.pads.find(q => q.id === id)
  if (!p) throw new Error(`no pad ${id} on ${f.id}`)
  return p
}

/** Split "R1.1" at the first dot into part ref and pad id. */
function splitMember(m: string): [string, string] {
  const i = m.indexOf('.')
  return [m.slice(0, i), m.slice(i + 1)]
}

describe('circuit registry', () => {
  it('lists the four circuits in order, each under its own id', () => {
    expect(CIRCUIT_ORDER).toEqual(['starter', 'psu', 'psu12', 'flasher'])
    for (const id of CIRCUIT_ORDER) expect(CIRCUITS[id].id).toBe(id)
  })

  it('has unique part refs within a circuit', () => {
    for (const c of circuits) {
      const refs = c.parts.map(p => p.ref)
      expect(new Set(refs).size).toBe(refs.length)
    }
  })
})

describe('netlists', () => {
  it('every part names a footprint that exists', () => {
    for (const c of circuits) {
      for (const p of c.parts) {
        expect(FOOTPRINTS[p.footprint], `${c.id} ${p.ref} -> ${p.footprint}`).toBeDefined()
      }
    }
  })

  it('every net member names a real part and one of its pads', () => {
    for (const c of circuits) {
      for (const [net, members] of Object.entries(c.nets)) {
        for (const m of members) {
          const [ref, padId] = splitMember(m)
          const part = c.parts.find(p => p.ref === ref)
          expect(part, `${c.id} ${net}: no part ${ref}`).toBeDefined()
          if (!part) continue
          const pads = fp(part.footprint).pads.map(q => q.id)
          expect(pads, `${c.id} ${net}: ${m}`).toContain(padId)
        }
      }
    }
  })

  it('every pad of every placed part is on exactly one net', () => {
    for (const c of circuits) {
      const seen = new Map<string, number>()
      for (const members of Object.values(c.nets)) {
        for (const m of members) seen.set(m, (seen.get(m) ?? 0) + 1)
      }
      for (const p of c.parts) {
        for (const q of fp(p.footprint).pads) {
          expect(seen.get(`${p.ref}.${q.id}`), `${c.id} ${p.ref}.${q.id}`).toBe(1)
        }
      }
      // And no net lists a pad that is not on a part (counted above), nor twice.
      const total = [...seen.values()].reduce((a, b) => a + b, 0)
      const padCount = c.parts.reduce((n, p) => n + fp(p.footprint).pads.length, 0)
      expect(total).toBe(padCount)
    }
  })

  it('no net has fewer than two members', () => {
    for (const c of circuits) {
      for (const [net, members] of Object.entries(c.nets)) {
        expect(members.length, `${c.id} ${net}`).toBeGreaterThanOrEqual(2)
      }
    }
  })

  it('power nets are real nets, the psu names VRAW, V5 and GND, and the psu12 adds VIN and V12', () => {
    for (const c of circuits) {
      for (const n of c.powerNets) expect(Object.keys(c.nets)).toContain(n)
    }
    expect([...CIRCUITS.psu.powerNets].sort()).toEqual(['GND', 'V5', 'VRAW'])
    expect([...CIRCUITS.psu12.powerNets].sort()).toEqual(['GND', 'V12', 'V5', 'VIN', 'VRAW'])
    expect(CIRCUITS.starter.powerNets).toEqual([])
    expect(CIRCUITS.flasher.powerNets).toEqual([])
  })

  it('board sizes are 35x25, 60x40, 85x55 and 50x35', () => {
    expect(CIRCUITS.starter.board).toEqual({ w: 35, h: 25 })
    expect(CIRCUITS.psu.board).toEqual({ w: 60, h: 40 })
    expect(CIRCUITS.psu12.board).toEqual({ w: 85, h: 55 })
    expect(CIRCUITS.flasher.board).toEqual({ w: 50, h: 35 })
  })

  it('netOf finds the net of a pad and null for an unknown pad', () => {
    expect(netOf(CIRCUITS.psu, 'D3', 'A')).toBe('GND')
    expect(netOf(CIRCUITS.psu, 'U1', 'OUT')).toBe('V5')
    expect(netOf(CIRCUITS.flasher, 'Q2', 'B')).toBe('Q2B')
    expect(netOf(CIRCUITS.starter, 'R9', '1')).toBeNull()
    expect(netOf(CIRCUITS.starter, 'R1', 'X')).toBeNull()
  })

  it('values match the parts lists', () => {
    const v = (c: Circuit, ref: string) => c.parts.find(p => p.ref === ref)?.value
    expect(v(CIRCUITS.flasher, 'R1')).toBe('470 Ω')
    expect(v(CIRCUITS.flasher, 'R4')).toBe('470 Ω')
    expect(v(CIRCUITS.flasher, 'R2')).toBe('47 kΩ')
    expect(v(CIRCUITS.flasher, 'R3')).toBe('47 kΩ')
    expect(v(CIRCUITS.flasher, 'C1')).toBe('10 µF 16 V')
    expect(v(CIRCUITS.flasher, 'C2')).toBe('10 µF 16 V')
    expect(v(CIRCUITS.psu, 'C1')).toBe('1000 µF 25 V')
    expect(v(CIRCUITS.psu, 'C2')).toBe('0.33 µF')
    expect(v(CIRCUITS.psu, 'C3')).toBe('0.1 µF')
    expect(v(CIRCUITS.psu, 'C4')).toBe('100 µF 16 V')
    expect(v(CIRCUITS.psu, 'R1')).toBe('1 kΩ')
    expect(v(CIRCUITS.starter, 'R1')).toBe('470 Ω')
    // The teacher's 12 V and 5 V supply drawing.
    for (const d of ['D1', 'D2', 'D3', 'D4']) expect(v(CIRCUITS.psu12, d)).toBe('1N4001')
    expect(v(CIRCUITS.psu12, 'C1')).toBe('1000 µF 25 V')
    expect(v(CIRCUITS.psu12, 'R1')).toBe('10 Ω 1 W')
    expect(v(CIRCUITS.psu12, 'IC1')).toBe('7812')
    expect(v(CIRCUITS.psu12, 'IC2')).toBe('7805')
    expect(v(CIRCUITS.psu12, 'C3')).toBe('0.1 µF 25 V')
    expect(v(CIRCUITS.psu12, 'C2')).toBe('0.1 µF 25 V')
    expect(v(CIRCUITS.psu12, 'R2')).toBe('1 kΩ ¼ W')
  })

  it('the psu parts sit on the footprints the plan names', () => {
    const f = (ref: string) => CIRCUITS.psu.parts.find(p => p.ref === ref)?.footprint
    for (const d of ['D1', 'D2', 'D3', 'D4']) expect(f(d)).toBe('diode-400')
    expect(f('C1')).toBe('radial-5.0')
    expect(f('C4')).toBe('radial-2.54')
    expect(f('C2')).toBe('disc-5.08')
    expect(f('C3')).toBe('disc-5.08')
    expect(f('U1')).toBe('to220-igo')
    expect(f('J1')).toBe('terminal-2')
    expect(f('J2')).toBe('terminal-2')
  })

  it('the psu12 parts sit on footprints sized for them, the 1 W resistor on the long one', () => {
    const f = (ref: string) => CIRCUITS.psu12.parts.find(p => p.ref === ref)?.footprint
    for (const d of ['D1', 'D2', 'D3', 'D4']) expect(f(d)).toBe('diode-400')
    expect(f('C1')).toBe('radial-5.0')
    expect(f('R1')).toBe('axial-600')
    expect(f('R2')).toBe('axial-400')
    expect(f('IC1')).toBe('to220-igo')
    expect(f('IC2')).toBe('to220-igo')
    for (const j of ['J1', 'J2', 'J3']) expect(f(j)).toBe('terminal-2')
  })
})

describe('footprints', () => {
  it('pitches and drills match the table', () => {
    // [footprint, pad ids, pitch, shape, w, h, drill]
    const rows: Array<[string, string[], number, 'round' | 'oval', number, number, number]> = [
      ['axial-400', ['1', '2'], 10.16, 'round', 2.2, 2.2, 1.0],
      ['axial-600', ['1', '2'], 15.24, 'round', 2.2, 2.2, 1.0],
      ['diode-400', ['A', 'K'], 10.16, 'round', 2.2, 2.2, 1.0],
      ['radial-5.0', ['+', '-'], 5.0, 'round', 2.2, 2.2, 1.0],
      ['radial-2.54', ['+', '-'], 2.54, 'oval', 1.7, 2.4, 0.8],
      ['disc-5.08', ['1', '2'], 5.08, 'round', 2.2, 2.2, 1.0],
      ['led-5mm', ['A', 'K'], 2.54, 'oval', 1.7, 2.4, 0.8],
      ['to92-ebc', ['E', 'B', 'C'], 2.54, 'oval', 1.7, 2.4, 0.8],
      ['to220-igo', ['IN', 'GND', 'OUT'], 2.54, 'oval', 1.8, 2.8, 1.0],
      ['terminal-2', ['1', '2'], 5.08, 'round', 2.2, 2.2, 1.2],
      ['wire-pads-2', ['+', '-'], 5.08, 'round', 2.2, 2.2, 1.0],
      // The free design library.
      ['jumper-400', ['1', '2'], 10.16, 'round', 2.2, 2.2, 0.8],
      ['jumper-600', ['1', '2'], 15.24, 'round', 2.2, 2.2, 0.8],
      ['jumper-800', ['1', '2'], 20.32, 'round', 2.2, 2.2, 0.8],
      ['terminal-3', ['1', '2', '3'], 5.08, 'round', 2.2, 2.2, 1.2],
      ['to220-gio', ['GND', 'IN', 'OUT'], 2.54, 'oval', 1.8, 2.8, 1.0],
      ['tact-2', ['1', '2'], 6.5, 'round', 2.0, 2.0, 1.0],
      ['spdt-3', ['1', 'C', '2'], 2.54, 'oval', 1.7, 2.4, 0.8],
      ['pot-3', ['1', 'W', '3'], 5.08, 'round', 2.2, 2.2, 1.2],
      ['buzzer-12', ['+', '-'], 7.62, 'round', 2.0, 2.0, 0.8],
      ['fuse-5x20', ['1', '2'], 22.86, 'round', 2.8, 2.8, 1.4],
      ['bridge-4', ['+', '~1', '~2', '-'], 5.08, 'round', 2.2, 2.2, 1.0],
    ]
    // Parts whose pads are not one row, checked pad by pad below.
    const shaped = ['dip-8', 'dip-14', 'relay-5']
    expect(Object.keys(FOOTPRINTS).sort()).toEqual([...rows.map(r => r[0]), ...shaped].sort())
    for (const [id, ids, pitch, shape, w, h, drill] of rows) {
      const f = fp(id)
      expect(f.pads.map(p => p.id), id).toEqual(ids)
      f.pads.forEach((p, i) => {
        expect(p.x, `${id} ${p.id} x`).toBeCloseTo(i * pitch, 6)
        expect(p.y, `${id} ${p.id} y`).toBe(0)
        expect(p.shape, id).toBe(shape)
        expect(p.w, id).toBe(w)
        expect(p.h, id).toBe(h)
        expect(p.drill, id).toBe(drill)
      })
    }
  })

  it('a DIP chip has two rows 7.62 mm apart, pin 1 at the origin, counting round the chip', () => {
    for (const [id, n] of [['dip-8', 8], ['dip-14', 14]] as const) {
      const f = fp(id)
      expect(f.pads.map(p => p.id).sort((a, b) => Number(a) - Number(b))).toEqual(Array.from({ length: n }, (_, i) => String(i + 1)))
      for (let i = 1; i <= n; i++) {
        const p = pad(f, String(i))
        const near = i <= n / 2
        expect(p.x, `${id} pin ${i}`).toBeCloseTo(near ? (i - 1) * 2.54 : (n - i) * 2.54, 6)
        expect(p.y, `${id} pin ${i}`).toBeCloseTo(near ? 0 : -7.62, 6)
        expect([p.shape, p.w, p.h, p.drill]).toEqual(['oval', 1.7, 2.4, 0.8])
      }
      // The dot sits nearer pin 1 than any other pin.
      const dot = f.polarity?.at
      if (!dot) throw new Error('no dot')
      const d = (q: PadDef) => Math.hypot(q.x - dot.x, q.y - dot.y)
      expect(f.pads.every(q => q.id === '1' || d(q) > d(pad(f, '1')))).toBe(true)
    }
  })

  it('the relay has its coil beside the common and its contacts at the far end', () => {
    const f = fp('relay-5')
    expect(f.pads.map(p => p.id)).toEqual(['COM', 'C1', 'C2', 'NC', 'NO'])
    expect(pad(f, 'C1').x).toBeLessThan(5)
    expect(pad(f, 'C2').x).toBeLessThan(5)
    expect(pad(f, 'NC').x).toBeGreaterThan(12)
    expect(pad(f, 'NO').x).toBeGreaterThan(12)
  })

  it('pad 1 is the origin of every footprint', () => {
    for (const f of Object.values(FOOTPRINTS)) {
      const first = f.pads[0]
      expect(first?.x, f.id).toBe(0)
      expect(first?.y, f.id).toBe(0)
    }
  })

  it('neighbouring pads on 2.54 mm parts keep 0.84 mm apart, 0.74 mm on the 7805', () => {
    const gaps: Array<[string, number]> = [
      ['radial-2.54', 0.84],
      ['led-5mm', 0.84],
      ['to92-ebc', 0.84],
      ['to220-igo', 0.74],
    ]
    for (const [id, gap] of gaps) {
      const f = fp(id)
      for (let i = 1; i < f.pads.length; i++) {
        const a = f.pads[i - 1]
        const b = f.pads[i]
        if (!a || !b) throw new Error('missing pad')
        // Ovals run their w along the pin row, so the gap is the pitch less one w.
        expect(b.x - a.x - (a.w / 2 + b.w / 2), `${id} pads ${i}`).toBeCloseTo(gap, 6)
      }
    }
  })

  it('every pad keeps a ring of at least 0.4 mm', () => {
    for (const f of Object.values(FOOTPRINTS)) {
      for (const p of f.pads) {
        const ring = (Math.min(p.w, p.h) - p.drill) / 2
        expect(ring, `${f.id} ${p.id}`).toBeGreaterThanOrEqual(0.4 - 1e-9)
      }
    }
  })

  it('pad ids are unique within a footprint', () => {
    for (const f of Object.values(FOOTPRINTS)) {
      const ids = f.pads.map(p => p.id)
      expect(new Set(ids).size, f.id).toBe(ids.length)
    }
  })

  it('every courtyard encloses its pads and its outline', () => {
    for (const f of Object.values(FOOTPRINTS)) {
      const c = f.courtyard
      const inside = (x: number, y: number) =>
        x >= c.x - 1e-9 && x <= c.x + c.w + 1e-9 && y >= c.y - 1e-9 && y <= c.y + c.h + 1e-9
      for (const p of f.pads) {
        expect(inside(p.x - p.w / 2, p.y - p.h / 2), `${f.id} ${p.id} top left`).toBe(true)
        expect(inside(p.x + p.w / 2, p.y + p.h / 2), `${f.id} ${p.id} bottom right`).toBe(true)
      }
      for (const line of f.outline) {
        for (const q of line) expect(inside(q.x, q.y), `${f.id} outline (${q.x}, ${q.y})`).toBe(true)
      }
      if (f.polarity) expect(inside(f.polarity.at.x, f.polarity.at.y), `${f.id} polarity`).toBe(true)
    }
  })

  it('the 7805 courtyard reaches well past the tab for the heatsink', () => {
    const f = fp('to220-igo')
    // The body is 4.5 mm deep; the keep-out must add real clearance behind the tab.
    expect(f.courtyard.y).toBeLessThanOrEqual(-7)
  })

  it('every part with a direction carries a polarity mark, and no other part does', () => {
    const directional = new Set([
      'diode-400', 'radial-5.0', 'radial-2.54', 'led-5mm', 'to92-ebc', 'to220-igo', 'wire-pads-2',
      'to220-gio', 'dip-8', 'dip-14', 'buzzer-12', 'bridge-4',
    ])
    for (const f of Object.values(FOOTPRINTS)) {
      expect(f.polarity !== undefined, f.id).toBe(directional.has(f.id))
    }
    expect(fp('diode-400').polarity?.kind).toBe('band')
    expect(fp('led-5mm').polarity?.kind).toBe('flat')
    expect(fp('to92-ebc').polarity?.kind).toBe('flat')
    expect(fp('to220-igo').polarity?.kind).toBe('tab')
    expect(fp('radial-5.0').polarity?.kind).toBe('plus')
    expect(fp('dip-8').polarity?.kind).toBe('dot')
    expect(fp('dip-14').polarity?.kind).toBe('dot')
    expect(fp('to220-gio').polarity?.kind).toBe('tab')
  })

  it('the diode band sits at the cathode end', () => {
    const f = fp('diode-400')
    const k = pad(f, 'K')
    const a = pad(f, 'A')
    const band = f.polarity?.at.x ?? 0
    expect(Math.abs(band - k.x)).toBeLessThan(Math.abs(band - a.x))
  })

  it('the LED flat side is at the cathode end', () => {
    const f = fp('led-5mm')
    const flat = f.polarity?.at.x ?? 0
    expect(Math.abs(flat - pad(f, 'K').x)).toBeLessThan(Math.abs(flat - pad(f, 'A').x))
  })
})

describe('padWorld', () => {
  const axial = fp('axial-400')
  const origin = { x: 0, y: 0 }

  it('rotates a pad about the part origin', () => {
    const p2 = pad(axial, '2')
    expect(padWorld(axial, p2, origin, 0).center).toEqual({ x: 10.16, y: 0 })
    expect(padWorld(axial, p2, origin, 90).center).toEqual({ x: 0, y: 10.16 })
    expect(padWorld(axial, p2, origin, 180).center).toEqual({ x: -10.16, y: 0 })
    expect(padWorld(axial, p2, origin, 270).center).toEqual({ x: 0, y: -10.16 })
  })

  it('leaves pad 1 on the part origin whatever the rotation', () => {
    const p1 = pad(axial, '1')
    for (const rot of [0, 90, 180, 270] as const) {
      expect(padWorld(axial, p1, { x: 5.08, y: 7.62 }, rot).center).toEqual({ x: 5.08, y: 7.62 })
    }
  })

  it('adds the part position', () => {
    const p2 = pad(axial, '2')
    expect(padWorld(axial, p2, { x: 2.54, y: 5.08 }, 90).center).toEqual({ x: 2.54, y: 15.24 })
  })

  it('swaps an oval pad width and height at a quarter turn only', () => {
    const led = fp('led-5mm')
    const a = pad(led, 'A')
    const sizes = ([0, 90, 180, 270] as const).map(rot => {
      const w = padWorld(led, a, origin, rot)
      return [w.w, w.h]
    })
    expect(sizes).toEqual([[1.7, 2.4], [2.4, 1.7], [1.7, 2.4], [2.4, 1.7]])
  })

  it('swaps the 7805 oval at a quarter turn and moves the row onto the y axis', () => {
    const u = fp('to220-igo')
    const out = padWorld(u, pad(u, 'OUT'), origin, 270)
    expect(out.w).toBe(2.8)
    expect(out.h).toBe(1.8)
    expect(out.center.x).toBeCloseTo(0, 9)
    expect(out.center.y).toBeCloseTo(-5.08, 9)
  })

  it('never returns a negative zero', () => {
    const p1 = pad(axial, '1')
    for (const rot of [0, 90, 180, 270] as const) {
      const c = padWorld(axial, p1, origin, rot).center
      expect(Object.is(c.x, -0)).toBe(false)
      expect(Object.is(c.y, -0)).toBe(false)
    }
  })
})

describe('schematics', () => {
  /** Key a point so equal coordinates compare equal. */
  const key = (p: { x: number; y: number }) => `${p.x},${p.y}`

  it('draws exactly the circuit parts, each with exactly its footprint pads', () => {
    for (const c of circuits) {
      expect(c.schematic.symbols.map(s => s.ref).sort(), c.id).toEqual(c.parts.map(p => p.ref).sort())
      for (const s of c.schematic.symbols) {
        const part = c.parts.find(p => p.ref === s.ref)
        if (!part) throw new Error(`no part ${s.ref}`)
        expect(Object.keys(s.pins).sort(), `${c.id} ${s.ref}`).toEqual(fp(part.footprint).pads.map(p => p.id).sort())
      }
    }
  })

  it('every wire belongs to a real net and runs at right angles', () => {
    for (const c of circuits) {
      for (const w of c.schematic.wires) {
        expect(Object.keys(c.nets), `${c.id} wire net ${w.net}`).toContain(w.net)
        expect(w.points.length).toBeGreaterThanOrEqual(2)
        for (let i = 1; i < w.points.length; i++) {
          const a = w.points[i - 1]
          const b = w.points[i]
          if (!a || !b) throw new Error('missing point')
          expect(a.x === b.x || a.y === b.y, `${c.id} ${w.net} segment ${i}`).toBe(true)
          expect(key(a) === key(b), `${c.id} ${w.net} zero length segment`).toBe(false)
        }
      }
    }
  })

  it('wires join each net exactly: all its pins connected, nothing else touched', () => {
    for (const c of circuits) {
      // Which net owns the pin at each point.
      const pinNet = new Map<string, string>()
      for (const s of c.schematic.symbols) {
        for (const [padId, p] of Object.entries(s.pins)) {
          const net = netOf(c, s.ref, padId)
          if (net === null) throw new Error(`${c.id} ${s.ref}.${padId} is on no net`)
          expect(pinNet.has(key(p)), `${c.id} two pins at ${key(p)}`).toBe(false)
          pinNet.set(key(p), net)
        }
      }
      // Union the vertices of each net's wires.
      const parent = new Map<string, string>()
      const find = (k: string): string => {
        let r = k
        while ((parent.get(r) ?? r) !== r) r = parent.get(r) ?? r
        parent.set(k, r)
        return r
      }
      const union = (a: string, b: string) => parent.set(find(a), find(b))
      const vertexNet = new Map<string, string>()
      for (const w of c.schematic.wires) {
        w.points.forEach((p, i) => {
          const k = key(p)
          const owner = vertexNet.get(k)
          expect(owner === undefined || owner === w.net, `${c.id} ${w.net} and ${owner} share ${k}`).toBe(true)
          vertexNet.set(k, w.net)
          if (!parent.has(k)) parent.set(k, k)
          const prev = w.points[i - 1]
          if (prev) union(key(prev), k)
        })
      }
      // A wire vertex that sits on a pin must be on that pin's net.
      for (const [k, net] of vertexNet) {
        const onPin = pinNet.get(k)
        expect(onPin === undefined || onPin === net, `${c.id} ${net} wire touches a ${onPin} pin at ${k}`).toBe(true)
      }
      // Every pin of a net sits on that net's wiring, all in one piece.
      for (const [net, members] of Object.entries(c.nets)) {
        const roots = new Set<string>()
        for (const m of members) {
          const [ref, padId] = splitMember(m)
          const sym = c.schematic.symbols.find(s => s.ref === ref)
          const p = sym?.pins[padId]
          if (!p) throw new Error(`${c.id} ${m} has no schematic pin`)
          expect(vertexNet.get(key(p)), `${c.id} ${m} is not on a ${net} wire`).toBe(net)
          roots.add(find(key(p)))
        }
        expect(roots.size, `${c.id} ${net} is drawn in ${roots.size} pieces`).toBe(1)
      }
    }
  })

  it('bounds enclose every pin and wire vertex', () => {
    for (const c of circuits) {
      const b = c.schematic.bounds
      const pts = [
        ...c.schematic.symbols.flatMap(s => Object.values(s.pins)),
        ...c.schematic.wires.flatMap(w => w.points),
      ]
      for (const p of pts) {
        expect(p.x).toBeGreaterThan(b.x)
        expect(p.x).toBeLessThan(b.x + b.w)
        expect(p.y).toBeGreaterThan(b.y)
        expect(p.y).toBeLessThan(b.y + b.h)
      }
    }
  })
})

describe('student-facing text', () => {
  const dashes = new RegExp('[\\u2013\\u2014]')

  it('no student-facing string has an em or en dash', () => {
    const strings: string[] = []
    for (const c of circuits) {
      strings.push(c.title)
      if (c.offBoard) strings.push(c.offBoard)
      for (const p of c.parts) strings.push(p.ref, p.value, p.describe)
      for (const [net, members] of Object.entries(c.nets)) strings.push(net, ...members)
    }
    expect(strings.length).toBeGreaterThan(50)
    for (const s of strings) expect(dashes.test(s), s).toBe(false)
  })

  it('the dash guard itself catches both dashes', () => {
    expect(dashes.test('a — b')).toBe(true)
    expect(dashes.test('a – b')).toBe(true)
    expect(dashes.test('a - b')).toBe(false)
  })

  it('every part has a value and a plain sentence of description', () => {
    for (const c of circuits) {
      for (const p of c.parts) {
        expect(p.value.trim().length, `${c.id} ${p.ref} value`).toBeGreaterThan(0)
        expect(p.describe.trim().length, `${c.id} ${p.ref} describe`).toBeGreaterThan(10)
      }
    }
  })

  it('only the two supplies have an off-board note, and it names the mains parts', () => {
    expect(CIRCUITS.starter.offBoard).toBeUndefined()
    expect(CIRCUITS.flasher.offBoard).toBeUndefined()
    expect(CIRCUITS.psu.offBoard).toContain('mains lead')
    // Spec 9: the note carries its own mains warning, not only a pointer elsewhere.
    expect(CIRCUITS.psu.offBoard).toContain('carry mains voltage')
    expect(CIRCUITS.psu.offBoard).toContain('never work on them while the supply is plugged in')
    expect(CIRCUITS.psu.offBoard).not.toMatch(/Task 1/)
    // The 12 V and 5 V supply: its fuse, switch and transformer stay off the board too.
    for (const words of ['fuse', 'switch', 'transformer', 'mains lead', 'carry mains voltage', 'never work on them while the supply is plugged in']) {
      expect(CIRCUITS.psu12.offBoard).toContain(words)
    }
  })
})

describe('the netlists carry the electronics', () => {
  /** Every pin must sit on the named net, and the named nets must be distinct. */
  function expectOn(c: Circuit, net: string, members: string[]): void {
    for (const m of members) {
      const [ref, padId] = splitMember(m)
      expect(netOf(c, ref, padId), `${c.id} ${m}`).toBe(net)
    }
  }

  it('pins the bridge, the 7805, the 7812 and the flasher cross-coupling', () => {
    // Bridge rectifier: each diode's anode and cathode go the right way round.
    const psu = CIRCUITS.psu
    expectOn(psu, 'AC1', ['D1.A', 'D3.K'])
    expectOn(psu, 'AC2', ['D2.A', 'D4.K'])
    expectOn(psu, 'VRAW', ['D1.K', 'D2.K'])
    expectOn(psu, 'GND', ['D3.A', 'D4.A'])
    // Regulator: IN on the raw supply, GND on ground, OUT on 5 V.
    expectOn(psu, 'VRAW', ['U1.IN'])
    expectOn(psu, 'GND', ['U1.GND'])
    expectOn(psu, 'V5', ['U1.OUT'])

    // The 12 V and 5 V supply, as the teacher's drawing wires it: the same
    // bridge, R1 in series after C1, and both regulators fed from after R1.
    const p12 = CIRCUITS.psu12
    expectOn(p12, 'AC1', ['J1.1', 'D1.K', 'D4.A'])
    expectOn(p12, 'AC2', ['J1.2', 'D2.K', 'D3.A'])
    expectOn(p12, 'VRAW', ['D3.K', 'D4.K', 'C1.+', 'R1.1'])
    expectOn(p12, 'GND', ['D1.A', 'D2.A', 'C1.-'])
    expectOn(p12, 'VIN', ['R1.2', 'IC1.IN', 'IC2.IN'])
    expectOn(p12, 'GND', ['IC1.GND', 'IC2.GND', 'C3.-', 'C2.-', 'LED1.K', 'J2.2', 'J3.2'])
    expectOn(p12, 'V12', ['IC1.OUT', 'C3.+', 'R2.1', 'J2.1'])
    expectOn(p12, 'V5', ['IC2.OUT', 'C2.+', 'J3.1'])
    expectOn(p12, 'NLED', ['R2.2', 'LED1.A'])

    // Astable flasher: each capacitor couples one collector to the other
    // transistor's base, + on the collector side.
    const fl = CIRCUITS.flasher
    const q1c = netOf(fl, 'Q1', 'C')
    const q1b = netOf(fl, 'Q1', 'B')
    const q2c = netOf(fl, 'Q2', 'C')
    const q2b = netOf(fl, 'Q2', 'B')
    expect(new Set([q1c, q1b, q2c, q2b]).size).toBe(4)
    expect(netOf(fl, 'C1', '+')).toBe(q1c)
    expect(netOf(fl, 'C1', '-')).toBe(q2b)
    expect(netOf(fl, 'C2', '+')).toBe(q2c)
    expect(netOf(fl, 'C2', '-')).toBe(q1b)
  })
})

describe('the schematic never lays out or routes a board', () => {
  // Exploit family: a surface outside the exercise that carries its answer.
  // The schematic's drawing positions are a circuit diagram. If its engine or
  // its view could read a board's placements or traces, or write a board at
  // all, the diagram could become a layout the student copies or a button
  // that places parts for them. Tapping a part only marks it.
  const src = (f: string): string => readFileSync(f, 'utf8')
  // Whole words, so `circuit.offBoard` (the mains note) is not taken for the Board type.
  const has = (text: string, word: string): boolean => new RegExp(`\\b${word}\\b`).test(text)
  it('the guard itself sees a whole word and skips one inside another', () => {
    expect(has('const b: Board = x', 'Board')).toBe(true)
    expect(has('circuit.offBoard', 'Board')).toBe(false)
  })
  it('the layout engine reads no placement, trace or board', () => {
    const engine = src('src/lib/schematic.ts')
    for (const word of ['placements', 'traces', 'Board', 'applyEdit']) expect(has(engine, word), word).toBe(false)
  })
  it('the view changes nothing on the board and reads no position from it', () => {
    const view = src('src/interactives/pcb/SchematicView.tsx')
    for (const word of ['applyEdit', 'placeCentred', 'rotateInPlace', 'commit', 'traces', 'placements', 'Board']) {
      expect(has(view, word), word).toBe(false)
    }
    // The lab's handler for a tap on the schematic only sets the mark.
    const lab = src('src/interactives/pcb/PcbLab.tsx')
    expect(lab).toMatch(/onPick=\{ref => set\(\{ highlight: s\.highlight === ref \? null : ref \}\)\}/)
  })
})
