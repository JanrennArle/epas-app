import { Link } from 'react-router'
import { CheckCircle, LockSimple } from '@phosphor-icons/react'
import type { OutlineRow } from '../../lib/course'

/**
 * The item rows of one section (design-system.md 7.3 and 7.6): the same list the
 * module page prints and the player's side outline reuses. It draws what
 * `moduleView` / `playerView` / `outlineRows` decided and adds nothing: no order of
 * its own, no state of its own.
 *
 * A locked row is not a link. It is announced as unavailable, with its reason
 * as a third line, so the lock is never only a colour.
 *
 * - `className`: the list's class; the module page's `index` (large rows parted by
 *   hairlines) by default, the outline's `outline-items`.
 * - `currentPrefix`: hidden words before the current row's title. On the module page
 *   the current row is the next thing to do ("Up next. "); in the player it is the item
 *   on screen, which `aria-current` already announces, so the outline passes null.
 * - `landingKey`: the row whose check draws itself, the item just finished.
 * - `onSelect`: called when a row is chosen (the drawer closes).
 */
export function OutlineRows({ rows, className = 'index', currentPrefix = 'Up next. ', landingKey = null, onSelect }: {
  rows: OutlineRow[]
  className?: string
  currentPrefix?: string | null
  landingKey?: string | null
  onSelect?: (row: OutlineRow) => void
}) {
  return (
    <ul className={className}>
      {rows.map(r => (
        <li key={r.key}>
          {r.state === 'locked' ? (
            <div className="outline-item is-locked" aria-disabled="true">
              <span className="st"><LockSimple className="lock" size={18} aria-hidden="true" /></span>
              <span>
                <span className="ti">{r.title}</span>
                <span className="me">{r.meta}</span>
                <span className="me">{r.lockReason}</span>
              </span>
            </div>
          ) : (
            <Link className="outline-item" to={r.to} aria-current={r.current ? 'true' : undefined}
              onClick={onSelect ? () => onSelect(r) : undefined}>
              <span className="st">
                {r.state === 'done'
                  ? <CheckCircle className={r.key === landingKey ? 'done draw' : 'done'} size={20} weight="fill" aria-hidden="true" />
                  : <span className="ring" aria-hidden="true" />}
              </span>
              <span>
                <span className="ti">
                  {r.state === 'done' && <span className="vh">Done. </span>}
                  {r.current && currentPrefix && <span className="vh">{currentPrefix}</span>}
                  {r.title}
                </span>
                <span className="me">{r.meta}</span>
              </span>
            </Link>
          )}
        </li>
      ))}
    </ul>
  )
}
