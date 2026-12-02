import type { ComponentType } from 'react'
import type { InteractiveProps } from './types'
import { HotspotActivity } from './HotspotActivity'
import { MatchActivity } from './MatchActivity'
import { PowerSupplySim } from './PowerSupplySim'
import { SequenceActivity } from './SequenceActivity'
import { SystemTroubleshooter } from './SystemTroubleshooter'
import { MeterLab } from './meter/MeterLab'
import { PcbLab } from './pcb/PcbLab'
import { ResistorLab } from './resistor/ResistorLab'
import { Workbench } from './workbench/Workbench'

/**
 * Every simulation in the app. Adding one is a single entry here plus the
 * component file; nothing else in the app needs to know it exists.
 */
export const SIMS: Record<string, ComponentType<InteractiveProps>> = {
  hotspot: HotspotActivity,
  match: MatchActivity,
  multimeter: MeterLab,
  pcb: PcbLab,
  psu: PowerSupplySim,
  resistor: ResistorLab,
  sequence: SequenceActivity,
  troubleshoot: SystemTroubleshooter,
  workbench: Workbench,
}

export function getSim(id: string): ComponentType<InteractiveProps> | undefined {
  return SIMS[id]
}
