// src/pcb-main.tsx
//
// The PCB layout lab on its own, for `npm run build:pcb`: one HTML file the
// teacher can hand out to teach routing, checking and printing a board to
// etch, without the rest of the course. It mounts the same `PcbLab` the Labs
// gallery does, with the same `moduleId`, so a run here is recorded exactly
// as a Labs practice run is. The one difference is the auto route of the
// 12 V and 5 V supply, which only this file has; a check of an auto-routed
// board is never recorded.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { PcbLab } from './interactives/pcb/PcbLab'
import { LabFrame } from './ui/player/LabFrame'
import { labName } from './lib/course'
// The one import of a finished layout in src/, and only in this teaching file.
// See src/pcb-auto/psu12.ts for why, and tests/pcb-auto.test.ts for what holds it.
import { AUTO_ROUTES } from './pcb-auto/psu12'

function PcbOnly() {
  return (
    <main className="page lab-page">
      <h1 className="lab-page-title">PCB layout</h1>
      <LabFrame name={labName('pcb')}>
        <PcbLab moduleId="labs" autoRoutes={AUTO_ROUTES} />
      </LabFrame>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><PcbOnly /></StrictMode>,
)
