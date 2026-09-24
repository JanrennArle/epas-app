import type { Appliance } from '../../lib/workbench'
import { iron } from './iron'
import { lamp } from './lamp'

/** Switcher order. Adding an appliance is one file plus one line here. */
export const APPLIANCE_ORDER: string[] = ['iron', 'lamp']

export const APPLIANCES: Record<string, Appliance> = {
  iron,
  lamp,
}

export function getAppliance(id: string): Appliance | undefined {
  return APPLIANCES[id]
}
