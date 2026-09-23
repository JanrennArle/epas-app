import type { Appliance } from '../../lib/workbench'
import { iron } from './iron'

/** Switcher order. Adding an appliance is one file plus one line here. */
export const APPLIANCE_ORDER: string[] = ['iron']

export const APPLIANCES: Record<string, Appliance> = {
  iron,
}

export function getAppliance(id: string): Appliance | undefined {
  return APPLIANCES[id]
}
