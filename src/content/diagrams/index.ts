import type { ComponentType } from 'react'
import { ResistorBands } from './ResistorBands'
import { ZoneWiring } from './ZoneWiring'

/**
 * The drawings a reading's `diagram` block can name (lessons.md section 3,
 * design-system.md section 9). Each is an inline SVG component drawn with the
 * theme tokens. `tests/course-content.test.ts` reads the keys of this object,
 * so every `diagramId` in a reading must be one of them.
 */
export const DIAGRAMS: Record<string, ComponentType> = {
  'resistor-bands': ResistorBands,
  'zone-wiring': ZoneWiring,
}
