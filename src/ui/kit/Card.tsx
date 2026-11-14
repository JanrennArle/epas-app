import type { HTMLAttributes, ReactNode } from 'react'

/** A white surface on the paper: radius 18, a whisper of shadow, no border. `lead` is the next-step card. */
export function Card({ lead, className, children, ...rest }:
  { lead?: boolean; children: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={`card${lead ? ' lead' : ''}${className ? ` ${className}` : ''}`}>
      {children}
    </div>
  )
}
