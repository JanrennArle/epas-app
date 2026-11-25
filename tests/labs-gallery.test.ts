import { MODULES } from '../src/content'
import { LABS, type Lab } from '../src/content/labs'
import { groupLabs, kindOfLab, moduleLine, moduleNumbersFor } from '../src/lib/labsGallery'

const lab = (over: Partial<Lab>): Lab => ({ id: 'x', simId: 'multimeter', title: 't', blurb: 'b', ...over })

describe('kindOfLab', () => {
  it('sorts by simulation', () => {
    expect(kindOfLab('troubleshoot')).toBe('fault')
    for (const s of ['match', 'hotspot', 'sequence']) expect(kindOfLab(s)).toBe('activity')
    for (const s of ['multimeter', 'psu', 'workbench', 'pcb']) expect(kindOfLab(s)).toBe('lab')
  })
  it('treats an unknown simulation as a lab, never dropping it', () => {
    expect(kindOfLab('nope')).toBe('lab')
  })
})

describe('groupLabs', () => {
  it('keeps every card exactly once, in registry order within a group', () => {
    const groups = groupLabs(LABS)
    expect(groups.flatMap(g => g.labs.map(l => l.id)).sort()).toEqual(LABS.map(l => l.id).sort())
    for (const g of groups) {
      const order = g.labs.map(l => LABS.indexOf(l))
      expect(order).toEqual([...order].sort((a, b) => a - b))
    }
  })
  it('orders the groups Labs, Fault finding, Activities and drops an empty one', () => {
    expect(groupLabs(LABS).map(g => g.heading)).toEqual(['Labs', 'Fault finding', 'Activities'])
    expect(groupLabs([lab({ simId: 'troubleshoot' })]).map(g => g.kind)).toEqual(['fault'])
    expect(groupLabs([])).toEqual([])
  })
})

describe('moduleNumbersFor', () => {
  it('finds the modules whose lessons run a standalone lab by simId', () => {
    const mm = LABS.find(l => l.id === 'multimeter')!
    expect(moduleNumbersFor(mm, MODULES)).toContain(1)
  })
  it('matches a shell exercise by its own exercise, not by the shell', () => {
    const fan = LABS.find(l => l.id === 'fault-fan')!
    const nums = moduleNumbersFor(fan, MODULES)
    expect(nums).toContain(3)
    expect(nums).not.toContain(1)
    // Another scenario's module must not leak in through the shared shell.
    const other = LABS.find(l => l.simId === 'troubleshoot' && l.id !== 'fault-fan' && !moduleNumbersFor(l, MODULES).includes(3))!
    for (const n of moduleNumbersFor(other, MODULES)) expect(nums, `module ${n}`).not.toContain(n)
  })
  it('returns nothing for a lab no module embeds, and sorts ascending', () => {
    expect(moduleNumbersFor(lab({ simId: 'nope' }), MODULES)).toEqual([])
    for (const l of LABS) {
      const n = moduleNumbersFor(l, MODULES)
      expect(n).toEqual([...new Set(n)].sort((a, b) => a - b))
    }
  })
})

describe('moduleLine', () => {
  it('names the modules in words', () => {
    expect(moduleLine([])).toBe('Extra practice')
    expect(moduleLine([3])).toBe('Module 3')
    expect(moduleLine([3, 4])).toBe('Modules 3 and 4')
    expect(moduleLine([3, 4, 9])).toBe('Modules 3, 4 and 9')
  })
})
