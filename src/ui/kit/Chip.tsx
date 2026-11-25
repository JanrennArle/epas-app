import type { ButtonHTMLAttributes, ReactNode } from 'react'

/** A toggle capsule. `pressed` is announced through aria-pressed. */
export function Chip({ pressed, className, type = 'button', children, ...rest }:
  { pressed: boolean; children: ReactNode } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'>) {
  return (
    <button {...rest} type={type} aria-pressed={pressed} className={`chip${className ? ` ${className}` : ''}`}>
      {children}
    </button>
  )
}
