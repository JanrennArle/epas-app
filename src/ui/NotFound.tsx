import type { Module } from '../lib/types'
import { ButtonLink, Card } from './kit'

/**
 * The not-found card for a route whose module, item or test does not exist. A link back to
 * the module page when the module exists, else home. Used by the player and the test route.
 */
export function NotFound({ module }: { module: Module | undefined }) {
  return (
    <div className="page">
      <Card style={{ maxWidth: 560 }}>
        <h1 style={{ margin: 0, fontSize: 'var(--text-xl)', lineHeight: 'var(--text-xl-lh)', fontWeight: 700 }}>Not found</h1>
        <p style={{ margin: 'var(--space-3) 0 var(--space-5)', color: 'var(--ink-2)' }}>
          There is nothing at this address.
        </p>
        {module
          ? <ButtonLink to={`/m/${module.id}`}>Back to the module page</ButtonLink>
          : <ButtonLink to="/">Back to home</ButtonLink>}
      </Card>
    </div>
  )
}
