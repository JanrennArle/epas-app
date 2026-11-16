import { createHashRouter, RouterProvider, type RouteObject } from 'react-router'
import { LegacyPage, Shell } from './ui/Shell'
import ModuleMap from './routes/ModuleMap'
import ModuleOverview from './routes/ModuleOverview'
import Player, { OutcomeRedirect } from './routes/Player'
import Consent from './routes/Consent'
import Assessment from './routes/Assessment'
import Evaluate from './routes/Evaluate'
import Progress from './routes/Progress'
import Teacher from './routes/Teacher'
import TaskSheet from './routes/TaskSheet'
import { LabFullScreen, LabsGallery } from './routes/Labs'
import { Tape } from './ui/board/Tape'

function NotBuiltYet() {
  return (
    <>
      <Tape as="h1">Not built yet</Tape>
      <p style={{ fontSize: '1rem', color: 'var(--ink-2)', margin: '10px 0 0' }}>
        This part of the app is coming in a later version.
      </p>
    </>
  )
}

/**
 * Every route, each wrapped in `Shell`, which holds the consent gate. Exported so
 * `tests/shell.test.tsx` walks this table rather than a copy of it: a route added here
 * without `Shell` fails the gate test.
 */
export const routes: RouteObject[] = [
  { path: '/', element: <Shell><LegacyPage><ModuleMap /></LegacyPage></Shell> },
  { path: '/m/:moduleId', element: <Shell><LegacyPage><ModuleOverview /></LegacyPage></Shell> },
  { path: '/m/:moduleId/lo/:outcomeId', element: <Shell><LegacyPage><OutcomeRedirect /></LegacyPage></Shell> },
  { path: '/m/:moduleId/lo/:outcomeId/:itemId', element: <Shell><LegacyPage><Player /></LegacyPage></Shell> },
  { path: '/m/:moduleId/task/:taskId', element: <Shell><LegacyPage><Player /></LegacyPage></Shell> },
  { path: '/m/:moduleId/test/:phase', element: <Shell><LegacyPage><Assessment /></LegacyPage></Shell> },
  { path: '/consent', element: <Shell><LegacyPage><Consent /></LegacyPage></Shell> },
  { path: '/evaluate', element: <Shell><LegacyPage><Evaluate /></LegacyPage></Shell> },
  { path: '/progress', element: <Shell><LegacyPage><Progress /></LegacyPage></Shell> },
  { path: '/teacher', element: <Shell><LegacyPage><Teacher /></LegacyPage></Shell> },
  { path: '/tasks/:taskId', element: <Shell><LegacyPage><TaskSheet /></LegacyPage></Shell> },
  { path: '/labs', element: <Shell><LegacyPage><LabsGallery /></LegacyPage></Shell> },
  { path: '/labs/:labId', element: <Shell><LegacyPage><LabFullScreen /></LegacyPage></Shell> },
  { path: '*', element: <Shell><LegacyPage><NotBuiltYet /></LegacyPage></Shell> },
]

const router = createHashRouter(routes)

export default function App() {
  return <RouterProvider router={router} />
}
