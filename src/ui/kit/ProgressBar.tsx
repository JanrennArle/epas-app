/**
 * One tick of the scale. `sectionStart` leaves a little more room before it; `land` is the
 * tick of the item just finished, which grows into place once (design-system.md 5).
 */
export interface Tick { state: 'done' | 'current' | 'todo'; sectionStart?: boolean; land?: boolean }

/**
 * Progress drawn as a scale (design-system.md 7.12), never a continuous bar.
 * Height carries the state as well as colour. With a `label` it is a
 * progressbar; without one it is decoration beside words that carry the number.
 */
export function ProgressBar({ ticks, size = 'small', label }: {
  ticks: Tick[]
  size?: 'small' | 'large'
  label?: string
}) {
  const done = ticks.filter(t => t.state === 'done').length
  const complete = ticks.length > 0 && done === ticks.length
  const cls = `scale${size === 'large' ? ' scale--lg' : ''}${complete ? ' is-complete' : ''}`
  const a11y = label
    ? { role: 'progressbar' as const, 'aria-label': label, 'aria-valuemin': 0, 'aria-valuenow': done, 'aria-valuemax': ticks.length }
    : { 'aria-hidden': true as const }
  return (
    <div className={cls} {...a11y}>
      {ticks.map((t, i) => (
        <i key={i} className={[t.state === 'done' ? 'd' : t.state === 'current' ? 'c' : '', t.sectionStart && i > 0 ? 's' : '', t.land ? 'land' : ''].filter(Boolean).join(' ') || undefined} />
      ))}
    </div>
  )
}
