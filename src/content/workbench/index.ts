import type { Appliance } from '../../lib/workbench'
import { iron } from './iron'
import { lamp } from './lamp'
import { fan } from './fan'

/** Switcher order. Adding an appliance is one file plus one line here. */
export const APPLIANCE_ORDER: string[] = ['iron', 'lamp', 'fan']

export const APPLIANCES: Record<string, Appliance> = {
  iron,
  lamp,
  fan,
}

export function getAppliance(id: string): Appliance | undefined {
  return APPLIANCES[id]
}
