import { Fragment, type ReactNode } from 'react'
import { Info, Warning } from '@phosphor-icons/react'
import type { Block } from '../../lib/types'
import { DIAGRAMS } from '../../content/diagrams'

function Callout({ tone, children }: { tone: 'safety' | 'note'; children: ReactNode }) {
  return (
    <div role="note" aria-label={tone === 'safety' ? 'Safety' : undefined} className={`callout callout--${tone}`}>
      <strong>
        {tone === 'safety' ? <Warning weight="fill" aria-hidden /> : <Info weight="bold" aria-hidden />}
        {tone === 'safety' ? 'Safety' : 'Note'}
      </strong>
      <p>{children}</p>
    </div>
  )
}

/**
 * A reading's blocks, styled by `.reading` in index.css. A lab is never a block: it is a
 * lab item, rendered by `LabBody` (src/ui/player/LabBody.tsx).
 */
export function BlockRenderer({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'text':
            return <p key={i}>{b.md}</p>

          case 'heading':
            return <h2 key={i}>{b.text}</h2>

          case 'safety':
            return <Callout key={i} tone="safety">{b.md}</Callout>

          case 'note':
            return <Callout key={i} tone="note">{b.md}</Callout>

          case 'steps':
            return (
              <Fragment key={i}>
                {b.title && <h3>{b.title}</h3>}
                <ol className="steps">
                  {b.items.map((s, j) => <li key={j}>{s}</li>)}
                </ol>
              </Fragment>
            )

          case 'example':
            return (
              <div key={i} className="card example">
                <h3><span className="run-in">Worked example.</span> {b.title}</h3>
                <p>{b.given}</p>
                <ol>
                  {b.steps.map((s, j) => <li key={j}>{s}</li>)}
                </ol>
                <p className="result"><b>Result.</b> {b.result}</p>
              </div>
            )

          case 'terms':
            return (
              <dl key={i} className="terms">
                {b.items.map(t => (
                  <div key={t.term}><dt>{t.term}</dt><dd>{t.meaning}</dd></div>
                ))}
              </dl>
            )

          case 'table':
            return (
              <div key={i} className="table-wrap">
                <table>
                  <thead>
                    <tr>{b.headers.map(h => <th key={h}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, ri) => (
                      <tr key={ri}>{row.map((cell, ci) => <td key={ci}>{cell}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )

          case 'diagram': {
            const Drawing = DIAGRAMS[b.diagramId]
            if (!Drawing) return null
            return (
              <figure key={i} className="diagram">
                <div role="img" aria-label={b.alt}><Drawing /></div>
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            )
          }

          case 'figure':
            return (
              <figure key={i} className="diagram">
                <img src={b.src} alt={b.alt} style={{ maxWidth: '100%' }} />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            )
        }
      })}
    </>
  )
}
