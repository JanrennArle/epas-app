// src/workbench-main.tsx
//
// The 3D Workbench on its own, for `npm run build:workbench`: one HTML file
// the teacher can hand out for taking appliances apart, finding parts and
// putting them back, without the rest of the course. It mounts the same
// `Workbench` the Labs gallery does, with the same `moduleId`, so a run here
// is recorded exactly as a Labs practice run is (in this file's own storage,
// which is not the app's). Nothing differs from the lab in the app.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Workbench } from './interactives/workbench/Workbench'
import { LabFrame } from './ui/player/LabFrame'
import { labName } from './lib/course'

function WorkbenchOnly() {
  return (
    <main className="page lab-page">
      <h1 className="lab-page-title">3D Workbench</h1>
      <LabFrame name={labName('workbench')}>
        <Workbench moduleId="labs" />
      </LabFrame>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><WorkbenchOnly /></StrictMode>,
)
