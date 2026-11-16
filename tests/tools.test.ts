import { allModules } from '../src/content'
import { MODULE_TOOLS, toolFor } from '../src/ui/board/tools'
import { Wrench } from '@phosphor-icons/react'

// Moved from tests/board.test.ts when task 3.5 deleted the board (src/lib/board.ts and
// its tests). The module-to-icon map outlived it: the lesson reader still draws it.
describe('module tools', () => {
  // A module added without a tool would get an anonymous wrench and nobody would notice
  // until a student asked which one it was.
  it('gives every module its own tool', () => {
    const ids = allModules().map(m => m.id)
    for (const id of ids) expect(MODULE_TOOLS[id], id).toBeDefined()
    const icons = ids.map(id => MODULE_TOOLS[id])
    expect(new Set(icons).size).toBe(ids.length)
  })

  it('falls back to a wrench for an unknown id', () => {
    expect(toolFor('nope')).toBe(Wrench)
  })
})
