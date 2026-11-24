import { createHashRouter, RouterProvider, type RouteObject } from 'react-router'
import { LegacyPage, Shell } from './ui/Shell'
import Home from './routes/Home'
import ModuleOverview from './routes/ModuleOverview'
import Player, { OutcomeRedirect } from './routes/Player'
import Consent from './routes/Consent'
import Assessment from './routes/Assessment'
import Evaluate from './routes/Evaluate'
import Progress from './routes/Progress'
import Teacher from './routes/Teacher'
import { TaskSheetPage } from './routes/TaskSheet'
import { LabFullScreen, LabsGallery } from './routes/Labs'
import { NotFound } from './ui/NotFound'

/**
 * Every route, each wrapped in `Shell`, which holds the consent gate. Exported so
 * `tests/shell.test.tsx` walks this table rather than a copy of it: a route added here
 * without `Shell` fails the gate test.
 */
export const routes: RouteObject[] = [
  { path: '/', element: <Shell><Home /></Shell> },
  { path: '/m/:moduleId', element: <Shell><ModuleOverview /></Shell> },
  { path: '/m/:moduleId/lo/:outcomeId', element: <Shell><OutcomeRedirect /></Shell> },
  { path: '/m/:moduleId/lo/:outcomeId/:itemId', element: <Shell><Player /></Shell> },
  { path: '/m/:moduleId/task/:taskId', element: <Shell><Player /></Shell> },
  { path: '/m/:moduleId/test/:phase', element: <Shell><Assessment /></Shell> },
  { path: '/consent', element: <Shell><Consent /></Shell> },
  { path: '/evaluate', element: <Shell><LegacyPage><Evaluate /></LegacyPage></Shell> },
  { path: '/progress', element: <Shell><Progress /></Shell> },
  { path: '/teacher', element: <Shell><Teacher /></Shell> },
  { path: '/tasks/:taskId', element: <Shell><TaskSheetPage /></Shell> },
  { path: '/labs', element: <Shell><LabsGallery /></Shell> },
  { path: '/labs/:labId', element: <Shell><LabFullScreen /></Shell> },
  { path: '*', element: <Shell><NotFound /></Shell> },
]

const router = createHashRouter(routes)

export default function App() {
  return <RouterProvider router={router} />
}
