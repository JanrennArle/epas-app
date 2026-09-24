import type { Appliance } from '../../lib/workbench'
import { iron } from './iron'
import { lamp } from './lamp'
import { fan } from './fan'
import { tv } from './tv'
import { controlBoard } from './control-board'

/** Switcher order. Adding an appliance is one file plus one line here. */
export const APPLIANCE_ORDER: string[] = ['iron', 'lamp', 'fan', 'tv', 'control-board']

export const APPLIANCES: Record<string, Appliance> = {
  iron,
  lamp,
  fan,
  tv,
  'control-board': controlBoard,
}

export function getAppliance(id: string): Appliance | undefined {
  return APPLIANCES[id]
}
