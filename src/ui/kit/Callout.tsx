import type { ReactNode } from 'react'
import { Info, Warning } from '@phosphor-icons/react'

export type CalloutTone = 'note' | 'caution' | 'safety'

const WORD: Record<CalloutTone, string> = { note: 'Note', caution: 'Caution', safety: 'Safety' }

/**
 * A fill, no border, no stripe. The safety tone is the only red object on any
 * screen (design-system.md 7.9) and is announced as a note named "Safety".
 */
export function Callout({ tone = 'note', children }: { tone?: CalloutTone; children: ReactNode }) {
  return (
    <div role="note" aria-label={tone === 'safety' ? 'Safety' : undefined} className={`callout callout--${tone}`}>
      <strong className="lede">
        {tone === 'note' ? <Info aria-hidden /> : <Warning weight="fill" aria-hidden />}
        {WORD[tone]}
      </strong>
      {children}
    </div>
  )
}
