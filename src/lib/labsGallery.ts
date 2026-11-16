import type { Lab } from '../content/labs'
import type { Module } from './types'
import { outcomeItems } from './course'

export type LabKind = 'lab' | 'fault' | 'activity'

export interface LabGroup {
  kind: LabKind
  heading: string
  labs: Lab[]
}

const ORDER: { kind: LabKind; heading: string }[] = [
  { kind: 'lab', heading: 'Labs' },
  { kind: 'fault', heading: 'Fault finding' },
  { kind: 'activity', heading: 'Activities' },
]

/** Which index a simulation's cards sit under. An unknown one is a lab, so no card is dropped. */
export function kindOfLab(simId: string): LabKind {
  if (simId === 'troubleshoot') return 'fault'
  if (simId === 'match' || simId === 'hotspot' || simId === 'sequence') return 'activity'
  return 'lab'
}

/** The gallery's indexes: registry order inside each, and a kind with no cards is left out. */
export function groupLabs(labs: Lab[]): LabGroup[] {
  return ORDER
    .map(({ kind, heading }) => ({ kind, heading, labs: labs.filter(l => kindOfLab(l.simId) === kind) }))
    .filter(g => g.labs.length > 0)
}

/** The exercise a shell is told to run, or nothing for a simulation that carries its own. */
function exerciseOf(config: Record<string, unknown> | undefined): unknown {
  return config?.activity ?? config?.scenario
}

/** Numbers of the modules whose outcomes run this lab, ascending. */
export function moduleNumbersFor(lab: Lab, modules: Module[]): number[] {
  const wanted = exerciseOf(lab.config)
  const out = new Set<number>()
  for (const m of modules) {
    const n = Number(m.id.replace(/^m/, ''))
    if (!Number.isFinite(n)) continue
    for (const o of m.outcomes) {
      for (const item of outcomeItems(o)) {
        if (item.kind !== 'lab' || item.simId !== lab.simId) continue
        if (wanted === undefined || exerciseOf(item.config) === wanted) out.add(n)
      }
    }
  }
  return [...out].sort((a, b) => a - b)
}

export function moduleLine(nums: number[]): string {
  if (nums.length === 0) return 'Extra practice'
  if (nums.length === 1) return `Module ${nums[0]}`
  return `Modules ${nums.slice(0, -1).join(', ')} and ${nums[nums.length - 1]}`
}
