import { Warning } from '@phosphor-icons/react'
import type { Appliance } from '../../lib/workbench'
import { ACTIVITIES } from '../../content/activities'
import { HotspotActivity } from '../HotspotActivity'
import { MatchActivity } from '../MatchActivity'

/**
 * What the Workbench shows when the device cannot run 3D, or the student
 * chooses it. Imports the two activity components directly rather than the
 * registry, because the registry imports the Workbench.
 */
export function SimpleView({ appliance, moduleId }: { appliance: Appliance; moduleId: string }) {
  const fa = appliance.fallbackActivity
  const kind = fa ? ACTIVITIES[fa]?.kind : undefined
  if (fa && kind === 'hotspot') return <HotspotActivity moduleId={moduleId} config={{ activity: fa }} />
  if (fa && kind === 'match') return <MatchActivity moduleId={moduleId} config={{ activity: fa }} />

  return (
    <div className="sign" style={{ padding: 0 }}>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {appliance.parts.map(p => (
          <li key={p.id} style={{ padding: '14px 16px', borderBottom: '1px solid var(--line)' }}>
            {/* The same safety callout the Explore panel shows, above the part it is about.
                The only red in the simple view. */}
            {p.danger && (
              <div className="callout callout--safety" role="note" style={{ marginBottom: 10 }}><strong><Warning weight="fill" aria-hidden />Safety</strong>{p.danger}</div>
            )}
            <h3 className="label" style={{ fontSize: '1.15rem', color: 'var(--ink)', margin: '0 0 4px' }}>{p.name}</h3>
            <p style={{ margin: '0 0 4px' }}>{p.what} {p.does}</p>
            {p.test && (
              <p style={{ margin: 0, color: 'var(--ink-2)' }}>
                Where to test: unplugged, meter on {p.test.setting}. {p.test.probes} A healthy part reads: {p.test.healthy}
              </p>
            )}
          </li>
        ))}
      </ul>
      <ol style={{ margin: 0, padding: '14px 16px 14px 36px' }}>
        {appliance.takeApart.map(s => <li key={s.id} style={{ marginBottom: 6 }}>{s.text}</li>)}
      </ol>
    </div>
  )
}
