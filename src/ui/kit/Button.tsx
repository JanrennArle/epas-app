import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'quiet'

/** The class string both Button and ButtonLink use (design-system.md 7.7). */
export function buttonClass(
  variant: ButtonVariant,
  { large, block, icon, className }: { large?: boolean; block?: boolean; icon?: boolean; className?: string } = {},
): string {
  return [
    'btn', `btn--${variant}`,
    large ? 'btn--lg' : '', block ? 'btn--block' : '', icon ? 'btn--icon' : '',
    className ?? '',
  ].filter(Boolean).join(' ')
}

/** A capsule button. A screen has one `primary`; a lab's own primary counts as that screen's. */
export function Button({ variant = 'secondary', large, block, icon, className, type = 'button', children, ...rest }:
  { variant?: ButtonVariant; large?: boolean; block?: boolean; icon?: boolean; children: ReactNode } &
  ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} type={type} className={buttonClass(variant, { large, block, icon, className })}>
      {children}
    </button>
  )
}
