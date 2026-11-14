import { Link } from 'react-router'
import type { ComponentProps, ReactNode } from 'react'
import { buttonClass, type ButtonVariant } from './Button'

/** A router link drawn as a capsule button. */
export function ButtonLink({ variant = 'secondary', large, block, icon, className, children, ...rest }:
  { variant?: ButtonVariant; large?: boolean; block?: boolean; icon?: boolean; children: ReactNode } &
  ComponentProps<typeof Link>) {
  return (
    <Link {...rest} className={buttonClass(variant, { large, block, icon, className })}>
      {children}
    </Link>
  )
}
