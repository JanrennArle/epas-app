import { getSim } from '../../interactives/registry'
import { labName } from '../../lib/course'
import type { LabItem } from '../../lib/types'
import { LabFrame } from './LabFrame'

/**
 * A lab item's body (screens/player.md): the brief, the frame holding the simulation, and
 * the saved-on-this-device line. The simulation gets exactly the item's `simId` and
 * `config` and the module's own id, as the legacy `interactive` block passed them on `master`, so
 * the `SimRecord` it writes is the one it wrote on `master`. It records itself; the player
 * never reads its result, because success is encoded four different ways across the
 * simulations (CARRY-FORWARD.md).
 */
export function LabBody({ lab, moduleId }: { lab: LabItem; moduleId: string }) {
  const Sim = getSim(lab.simId)
  return (
    <>
      {lab.brief && <p className="narrow">{lab.brief}</p>}
      <LabFrame name={labName(lab.simId)}>
        {Sim
          ? <Sim moduleId={moduleId} config={lab.config} />
          : <p className="lab-missing">This activity is not available yet.</p>}
      </LabFrame>
      <p className="lab-note">Your work in this lab is saved on this device.</p>
    </>
  )
}
