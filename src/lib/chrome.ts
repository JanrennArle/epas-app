/**
 * Which chrome a route gets, and which tab is current (docs/redesign/screens/shell.md,
 * design-system.md 7.1 and 7.2). Pure, so the rules can be held by a test rather than by
 * looking at screens.
 *
 * There are four modes. Three follow from the route alone and are decided here: `app`
 * (the top bar with its tabs, and the bottom tab bar on a phone), `player` (an item of a
 * module: the player bar on a phone, the app bar from 1024 px, never the tab bar) and
 * `bare` (consent: the brand alone). The fourth, `test`, is not a route: the test route
 * shows app chrome before and after a sitting and test chrome only while one is in
 * progress, which only the screen holding the sitting knows. `Shell` takes it from
 * `useTestMode` in `src/ui/chrome.ts`.
 */

export type RouteChrome = 'app' | 'player' | 'bare'
export type TabId = 'learn' | 'labs' | 'progress'

/** `/m/<moduleId>/lo/...` and `/m/<moduleId>/task/...`, with or without a trailing slash. */
const PLAYER = /^\/m\/([^/]+)\/(?:lo|task)(?:\/|$)/

function firstSegment(pathname: string): string {
  return pathname.split('/')[1] ?? ''
}

export function routeChrome(pathname: string): RouteChrome {
  if (PLAYER.test(pathname)) return 'player'
  if (firstSegment(pathname) === 'consent') return 'bare'
  return 'app'
}

/** The module a player route belongs to, or null on any other route. */
export function playerModuleId(pathname: string): string | null {
  return PLAYER.exec(pathname)?.[1] ?? null
}

/**
 * The tab that is current. Learn holds Home, every module route and the standalone task
 * sheet; Progress holds Evaluate and Teacher, which left the tab row (R15) and are reached
 * from Progress. Consent and an unknown route have none.
 */
export function currentTab(pathname: string): TabId | null {
  switch (firstSegment(pathname)) {
    case '':
    case 'm':
    case 'tasks':
      return 'learn'
    case 'labs':
      return 'labs'
    case 'progress':
    case 'evaluate':
    case 'teacher':
      return 'progress'
    default:
      return null
  }
}
