import { ArrowLeft, ArrowRight } from '@phosphor-icons/react'
import type { MouseEvent, RefObject } from 'react'
import { Link } from 'react-router'
import type { PlayerAction } from '../../lib/course'

/**
 * The next-item bar (design-system.md 7.5): Previous, and the one way forward that
 * `playerView` decided. Below 1024 px it is fixed to the bottom; from 1024 px it sits at
 * the foot of the item column. It decides no label and no destination of its own.
 *
 * `onAction` runs before the navigation of a `mark-and-go` action and is the whole of a
 * `mark` one. It gets the click, so the caller can tell a pointer press from a keyboard
 * one (the landing tick plays only for a pointer).
 *
 * `primaryRef` is set to the primary, so the caller can put the keyboard on it when a press
 * has swapped one primary for another ("Mark lab as done" for "Go to next item").
 */
export function NextBar({ prev, primary, quiet, wide, onAction, primaryRef }: {
  prev: string | null
  primary: PlayerAction | null
  quiet: PlayerAction | null
  wide: boolean
  onAction: (action: PlayerAction, e: MouseEvent) => void
  primaryRef?: RefObject<HTMLElement | null>
}) {
  return (
    <div className={`nextbar${wide ? ' nextbar--wide' : ''}`}>
      <div className="nextbar-inner">
        {prev
          ? (
            <Link className="btn btn--secondary btn--icon prev" to={prev} aria-label="Previous item">
              <ArrowLeft className="bwd" aria-hidden="true" /><span>Previous</span>
            </Link>
          )
          : <span className="prev-none" aria-hidden="true" />}
        {quiet && <Action action={quiet} onAction={onAction} />}
        {primary && <Action action={primary} onAction={onAction} actionRef={primaryRef} />}
      </div>
    </div>
  )
}

function Action({ action, onAction, actionRef }: {
  action: PlayerAction
  onAction: (a: PlayerAction, e: MouseEvent) => void
  actionRef?: RefObject<HTMLElement | null>
}) {
  const cls = action.variant === 'quiet'
    ? 'btn btn--quiet grow'
    : `btn btn--${action.variant} btn--lg grow`
  if (action.effect === 'mark') {
    return (
      <button ref={actionRef as RefObject<HTMLButtonElement | null> | undefined} type="button" className={cls}
        onClick={e => onAction(action, e)}>{action.label}</button>
    )
  }
  return (
    <Link ref={actionRef as RefObject<HTMLAnchorElement | null> | undefined} className={cls} to={action.to}
      onClick={e => onAction(action, e)}>
      {action.label}
      {action.label === 'Go to next item' && <ArrowRight className="fwd" aria-hidden="true" />}
    </Link>
  )
}
