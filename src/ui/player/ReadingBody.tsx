import type { ReadingItem } from '../../lib/types'
import { BlockRenderer } from '../blocks/BlockRenderer'

/**
 * A reading's body (lessons.md section 3): "What you'll learn", the blocks, then
 * "Key points". An empty list draws no box, so no empty "What you'll learn" is
 * ever shown.
 */
export function ReadingBody({ reading }: { reading: ReadingItem }) {
  return (
    <>
      {reading.learn.length > 0 && (
        <div className="learn">
          <h2>What you'll learn</h2>
          <ul>{reading.learn.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </div>
      )}
      <BlockRenderer blocks={reading.blocks} />
      {reading.summary.length > 0 && (
        <>
          <h2>Key points</h2>
          <ul className="summary">{reading.summary.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </>
      )}
    </>
  )
}
