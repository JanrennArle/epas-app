import { Link } from 'react-router'
import { CheckCircle, LockSimple } from '@phosphor-icons/react'
import type { OutlineRow } from '../../lib/course'

/**
 * The item rows of one section (design-system.md 7.3 and 7.6): the same list the
 * module page prints and the player's side outline will reuse. It draws what
 * `moduleView` / `outlineRows` decided and adds nothing: no order of its own,
 * no state of its own.
 *
 * A locked row is not a link. It is announced as unavailable, with its reason
 * as a third line, so the lock is never only a colour.
 */
export function OutlineRows({ rows }: { rows: OutlineRow[] }) {
  return (
    <ul className="index">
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
            <Link className="outline-item" to={r.to} aria-current={r.current ? 'true' : undefined}>
              <span className="st">
                {r.state === 'done'
                  ? <CheckCircle className="done" size={20} weight="fill" aria-hidden="true" />
                  : <span className="ring" aria-hidden="true" />}
              </span>
              <span>
                <span className="ti">
                  {r.state === 'done' && <span className="vh">Done. </span>}
                  {r.current && <span className="vh">Up next. </span>}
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
