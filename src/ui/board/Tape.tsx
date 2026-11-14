import type { ReactNode } from 'react'

/**
 * The legacy page heading. It renders as a plain heading now (the label tape
 * look is gone, design-system.md 7.14); the text is still a real h1/h2/h3.
 */
export function Tape({ as: Tag = 'h1', size = 'page', id, children }: {
  as?: 'h1' | 'h2' | 'h3'
  size?: 'hero' | 'page' | 'section'
  id?: string
  children: ReactNode
}) {
  return (
    <Tag id={id} className={`tape-heading tape-heading--${size}`}>
      <span className="tape">{children}</span>
    </Tag>
  )
}
