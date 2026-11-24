import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, useRoutes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../src/App'
import { setConsent } from '../src/lib/store'

/**
 * Task 5.6, the Phase 5 review. Three defects the review found on the restyled screens,
 * each held here so it cannot come back:
 *
 * 1. `/evaluate` was still wrapped in `LegacyPage` after 5.3 restyled it, so its reading
 *    column sat inside the old `.wrap` frame: two gutters on a phone (302 px of text at
 *    390 px instead of 350) and an `h1` pushed down by the old padding.
 * 2. The update bar was a `--fill` band. `--fill` is the hover token, and a tinted band is
 *    the tinted box design-system.md 11 bans; screens/shell.md says `--surface` and
 *    `--shadow-2`.
 * 3. A survey pill shows its selection only through `box-shadow` and a tinted fill, both of
 *    which forced colours removes, and its radio is invisible (opacity 0). With forced
 *    colours on, every pill looked the same, chosen or not.
 */

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

function AppRoutes() { return useRoutes(routes) }

function renderAt(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
}

const css = readFileSync(join(__dirname, '..', 'src', 'index.css'), 'utf8')

/** The declarations of the first top-level rule whose selector is exactly `selector`. */
function ruleBody(selector: string): string {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const m = new RegExp(`(^|[}\\n])\\s*${esc}\\s*\\{([^}]*)\\}`).exec(css)
  return m?.[2] ?? ''
}

/** Every `@media (forced-colors: active)` block's text, joined. */
function forcedColours(): string {
  const out: string[] = []
  const re = /@media \(forced-colors: active\)\s*\{/g
  let m: RegExpExecArray | null
  while ((m = re.exec(css))) {
    let depth = 1
    let i = m.index + m[0].length
    for (; i < css.length && depth > 0; i++) {
      if (css[i] === '{') depth++
      else if (css[i] === '}') depth--
    }
    out.push(css.slice(m.index + m[0].length, i - 1))
  }
  return out.join('\n')
}

describe('Phase 5 screens sit in their own frame, not the legacy one', () => {
  beforeEach(() => {
    localStorage.clear()
    setConsent(undefined, false)
  })

  for (const path of ['/labs', '/progress', '/evaluate', '/teacher', '/consent', '/no/such/place']) {
    it(`${path} renders without the legacy .wrap frame`, () => {
      const { container } = renderAt(path)
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
      expect(container.querySelector('.wrap')).toBeNull()
    })
  }

  it('/evaluate is the reading column straight under the shell', () => {
    const { container } = renderAt('/evaluate')
    const col = container.querySelector('.reading.evaluate')
    expect(col).not.toBeNull()
    expect(col!.parentElement!.closest('.wrap')).toBeNull()
  })
})

describe('the update bar is a white surface, not a tinted band (shell.md)', () => {
  it('uses --surface and --shadow-2, and not --fill', () => {
    const body = ruleBody('.update-bar')
    expect(body).not.toBe('')
    expect(body).toMatch(/background:\s*var\(--surface\)/)
    expect(body).toMatch(/box-shadow:\s*var\(--shadow-2\)/)
    expect(body).not.toMatch(/var\(--fill\)/)
  })
})

describe('an index heading row survives 200 percent text at 320 px', () => {
  // Progress and Home put "0 of 9 started" beside the heading, and the count never wraps.
  // At 200 percent text on a 320 px screen the row was 385 px wide and the page scrolled
  // sideways (design-system.md 12). The row has to be allowed to break.
  it('.index-head wraps', () => {
    expect(ruleBody('.index-head')).toMatch(/flex-wrap:\s*wrap/)
  })
})

describe('the save buttons on Progress and Teacher keep their words inside at 200 percent', () => {
  // `.btn` never wraps. At 200 percent text on a 320 px screen "Save my results for my
  // teacher" needed 364 px inside a 280 px capsule and ran off the screen. The two
  // action rows let their labels wrap, as the Consent answers already do.
  it('.progress-actions and .tool-actions buttons wrap', () => {
    const body = ruleBody('.progress-actions .btn, .tool-actions .btn')
    expect(body).toMatch(/white-space:\s*normal/)
    expect(body).toMatch(/max-width:\s*100%/)
  })
})

describe('a survey pill shows its selection under forced colours', () => {
  it('a pill gains a border, and the chosen pill the system highlight', () => {
    const fc = forcedColours()
    expect(fc).toMatch(/\.likert \.pill[^{]*\{[^}]*border:\s*1px solid CanvasText/)
    expect(fc).toMatch(/\.likert \.pill:has\(input:checked\)\s*\{[^}]*background:\s*Highlight[^}]*color:\s*HighlightText/)
  })
})
