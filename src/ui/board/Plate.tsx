import { Link } from 'react-router'
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react'

type Variant = 'primary' | 'quiet'

/**
 * The legacy button. It now draws as a capsule (design-system.md 7.7, 7.14):
 * `primary` is the near-black one, and a screen has at most one; everything
 * else is `quiet`, the secondary fill. New screens use ui/kit/Button.
 */
export function PlateLink({ variant = 'quiet', children, className, ...rest }:
  { variant?: Variant; children: ReactNode } & ComponentProps<typeof Link>) {
  return (
    <Link {...rest} className={`plate plate--${variant}${className ? ` ${className}` : ''}`}>
      {children}
    </Link>
  )
}

export function PlateButton({ variant = 'quiet', children, className, type = 'button', ...rest }:
  { variant?: Variant; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} type={type} className={`plate plate--${variant}${className ? ` ${className}` : ''}`}>
      {children}
    </button>
  )
}
