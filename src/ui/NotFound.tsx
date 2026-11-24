import type { Module } from '../lib/types'
import { ButtonLink, Card } from './kit'

/**
 * The one not-found card, for every address that resolves to nothing: the catch-all route, a
 * module, item, test or lab that does not exist. A link back to the module page when the module
 * exists, else home; a caller with a better place to send the student passes `back`.
 */
export function NotFound({ module, message = 'There is nothing at this address.', back }: {
  module?: Module | undefined
  message?: string
  back?: { to: string; label: string }
}) {
  const link = back ?? (module
    ? { to: `/m/${module.id}`, label: 'Back to the module page' }
    : { to: '/', label: 'Back to home' })
  return (
    <div className="page">
      <Card style={{ maxWidth: 560 }}>
        <h1 style={{ margin: 0, fontSize: 'var(--text-xl)', lineHeight: 'var(--text-xl-lh)', fontWeight: 700 }}>Not found</h1>
        <p style={{ margin: 'var(--space-3) 0 var(--space-5)', color: 'var(--ink-2)' }}>{message}</p>
        <ButtonLink to={link.to}>{link.label}</ButtonLink>
      </Card>
    </div>
  )
}
