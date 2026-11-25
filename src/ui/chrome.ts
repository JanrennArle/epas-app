import { createContext, useContext, useEffect, useRef } from 'react'

/**
 * What a screen inside `Shell` can ask of the chrome. The shell draws the bars; the
 * screens own the state the bars stand for, and these hooks are how the two meet
 * without a screen ever drawing a bar of its own.
 *
 * Outside a `Shell` (a component test, say) every hook still works and does nothing:
 * the default value below is inert.
 */
export interface Sitting {
  /** The test's name, shown in the test bar: "Module 1 pre-test". */
  name: string
}

export interface ShellChrome {
  /** Whether the player's outline drawer is open (below 1024 px). */
  outlineOpen: boolean
  setOutlineOpen: (open: boolean) => void
  /** Called on mount by a page that has an outline; returns the unregister. */
  registerOutline: () => () => void
  /** Moves focus to the player bar's Outline button, for a drawer that closes. */
  focusOutlineButton: () => void
  /** Enters test mode; returns the exit. `leave` is read at press time. */
  enterTest: (sitting: Sitting, leave: { current: () => void }) => () => void
  /** Re-reads the store for the player bar's count. */
  refresh: () => void
}

const noop = () => {}

export const ShellContext = createContext<ShellChrome>({
  outlineOpen: false,
  setOutlineOpen: noop,
  registerOutline: () => noop,
  focusOutlineButton: noop,
  enterTest: () => noop,
  refresh: noop,
})

/**
 * The player's outline drawer. Mounting this shows the Outline button in the player bar
 * (`aria-controls="outline"`, so the drawer's element must have `id="outline"`); the
 * button opens it, and the page closes it. Unmounting hides the button and closes the
 * drawer, so no drawer state outlives the page that had one.
 */
export function useOutlineDrawer(): { open: boolean; setOpen: (open: boolean) => void; focusButton: () => void } {
  const chrome = useContext(ShellContext)
  const { registerOutline } = chrome
  useEffect(() => registerOutline(), [registerOutline])
  return { open: chrome.outlineOpen, setOpen: chrome.setOutlineOpen, focusButton: chrome.focusOutlineButton }
}

/**
 * Test mode, while a sitting is in progress: the shell shows the test bar alone (the
 * name and Leave) and no tabs, no outline, no tab bar. Pass `null` before the sitting
 * starts and after it is submitted, and the shell shows app chrome. `onLeave` runs when
 * Leave is pressed; the screen decides what that means (test-runner.md: a dialog). The
 * newest `onLeave` is always the one called, without leaving test mode to swap it.
 */
export function useTestMode(name: string | null, onLeave: () => void): void {
  const { enterTest } = useContext(ShellContext)
  const leave = useRef(onLeave)
  useEffect(() => { leave.current = onLeave })
  useEffect(() => (name === null ? undefined : enterTest({ name }, leave)), [enterTest, name])
}

/**
 * For a page that writes progress without changing the route (a lab marked done, a quiz
 * completed in place): call the result after the write and the player bar's count is
 * read again. A route change re-reads it anyway.
 */
export function useShellRefresh(): () => void {
  return useContext(ShellContext).refresh
}
