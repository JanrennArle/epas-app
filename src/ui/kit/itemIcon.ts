import { BookOpen, ClipboardText, Flask, ListChecks, Wrench, type Icon } from '@phosphor-icons/react'

/** The kinds of item a module holds (data.md section 2). */
export type ItemIconKind = 'pretest' | 'reading' | 'lab' | 'quiz' | 'task' | 'posttest'

const ICONS: Record<ItemIconKind, Icon> = {
  pretest: ClipboardText,
  reading: BookOpen,
  lab: Flask,
  quiz: ListChecks,
  task: Wrench,
  posttest: ClipboardText,
}

/**
 * The icon for an item kind. Rows do not draw it (design-system.md 7.6: item
 * types are named in words on the meta line); it is for places that need one,
 * such as a lock card or a hand-off screen.
 */
export function itemIcon(kind: ItemIconKind): Icon {
  return ICONS[kind]
}
