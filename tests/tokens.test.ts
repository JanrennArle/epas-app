import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Task 1.1 of the redesign. The app turns light: Warm Paper tokens on :root,
// every legacy name kept alive (design-system.md 2.3), no dark mode outside the
// two scoped worlds, and nothing in the stylesheet that reaches off the bundle.
// This reads the CSS text, so a change to a token is a deliberate edit here too.

const css = readFileSync(join(__dirname, '..', 'src', 'index.css'), 'utf8')

/** The text between the braces of the first rule whose selector is exactly `selector`. */
function blockOf(source: string, selector: string, from = 0): string | null {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`(^|[}\\s;])${esc}\\s*\\{`, 'g')
  re.lastIndex = from
  const m = re.exec(source)
  if (!m) return null
  const open = m.index + m[0].length
  let depth = 1
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++
    else if (source[i] === '}') {
      depth--
      if (depth === 0) return source.slice(open, i)
    }
  }
  return null
}

/** Every `--name: value;` declared directly in a block (nested braces ignored). */
function declarations(block: string): Map<string, string> {
  const out = new Map<string, string>()
  const re = /(--[a-z0-9-]+)\s*:\s*([^;{}]+);/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(block))) out.set(m[1]!, m[2]!.trim())
  return out
}

const root = declarations(blockOf(css, ':root') ?? '')
const theme = declarations(blockOf(css, '@theme') ?? '')
const globalTokens = new Map([...theme, ...root])

/** Every `@media (...)` rule's condition and body, found by brace matching. */
function mediaBlocks(source: string): { cond: string; body: string }[] {
  const out: { cond: string; body: string }[] = []
  const re = /@media([^{]*)\{/g
  let m: RegExpExecArray | null
  while ((m = re.exec(source))) {
    const open = m.index + m[0].length
    let depth = 1
    let i = open
    for (; i < source.length && depth > 0; i++) {
      if (source[i] === '{') depth++
      else if (source[i] === '}') depth--
    }
    out.push({ cond: m[1]!.trim(), body: source.slice(open, i - 1) })
  }
  return out
}

describe('legacy token names (design-system.md 2.3)', () => {
  const legacy = [
    '--font-sans', '--font-display', '--font-mono', '--font-pixel',
    '--radius-card', '--radius-control',
    '--paper', '--surface', '--hole', '--ink', '--ink-2', '--ink-3', '--line',
    '--paint', '--chrome', '--plate', '--plate-ink',
    '--tape', '--tape-ink', '--steel-hi',
    '--danger', '--pass', '--caution', '--lamp', '--shade', '--pitch',
    '--m1', '--m2', '--m3', '--m4', '--m5', '--m6', '--m7', '--m8', '--m9',
    '--ease-out', '--ease-in-out',
  ]
  it.each(legacy)('%s is defined globally', (name) => {
    expect(globalTokens.has(name), `${name} missing from :root and @theme`).toBe(true)
  })

  it('keeps the scoped tokens in their own scopes', () => {
    const service = declarations(blockOf(css, '.service') ?? '')
    for (const n of ['--night', '--deep', '--dusk', '--teal', '--amber', '--sunset', '--white', '--grey', '--phosphor', '--sv-danger']) {
      expect(service.has(n), `${n} missing from .service`).toBe(true)
    }
    const pcb = declarations(blockOf(css, '.pcb') ?? '')
    for (const n of ['--pcb-board', '--pcb-edge', '--pcb-copper', '--pcb-silk', '--pcb-hole', '--pcb-rat']) {
      expect(pcb.has(n), `${n} missing from .pcb`).toBe(true)
    }
    const inst = declarations(blockOf(css, '.instrument') ?? '')
    expect(inst.get('--paint')).toBe('#F2C230')
    expect(inst.get('--chrome')).toBe('#F2C230')
  })
})

describe('pinned values', () => {
  const pinned: Record<string, string> = {
    '--danger': '#B3372A',
    '--pass': '#186A3F',
    '--caution': '#8A500A',
    '--plate': '#F2C230',
    '--plate-ink': '#141816',
  }
  for (const [name, value] of Object.entries(pinned)) {
    it(`${name} is ${value}`, () => {
      expect(root.get(name)?.toUpperCase()).toBe(value)
    })
  }

  it('sets the Warm Paper theme tokens', () => {
    const want: Record<string, string> = {
      '--paper': '#F5F3EE',
      '--surface': '#FFFFFF',
      '--surface-2': '#EEEBE5',
      '--surface-3': '#E5E2DB',
      '--ink': '#1D1C1A',
      '--ink-2': '#4A4843',
      '--ink-3': '#68645D',
      '--line': '#E2DFD8',
      '--control-line': '#8B877F',
      '--accent': '#0066CC',
      '--accent-strong': '#004F9F',
      '--accent-soft': '#EAF1F9',
      '--primary-bg': '#1D1C1A',
      '--primary-bg-hover': '#3A3835',
      '--primary-ink': '#FFFFFF',
      '--danger-bg': '#FBEEEB',
      '--pass-bg': '#E9F4EC',
      '--caution-bg': '#FAF0DD',
    }
    for (const [name, value] of Object.entries(want)) {
      expect(root.get(name)?.toUpperCase(), name).toBe(value)
    }
  })

  it('maps the legacy aliases to the new tokens', () => {
    expect(root.get('--paint')).toBe('var(--ink)')
    expect(root.get('--chrome')).toBe('var(--accent)')
    expect(root.get('--hole')).toBe('var(--line)')
    expect(root.get('--lamp')).toBe('transparent')
    expect(root.get('--tape')).toBe('var(--ink)')
    expect(root.get('--tape-ink')).toBe('var(--surface)')
    expect(root.get('--steel-hi')).toBe('var(--ink-3)')
    expect(theme.get('--font-display')).toBe('var(--font-sans)')
    expect(theme.get('--radius-card')).toBe('18px')
    expect(theme.get('--radius-control')).toBe('12px')
  })

  it('defines the type, space, radius, shadow and motion tokens', () => {
    for (const n of [
      '--text-2xs', '--text-xs', '--text-sm', '--text-md', '--text-lg', '--text-xl', '--text-2xl', '--text-display',
      '--space-1', '--space-11', '--gutter', '--topbar-h', '--measure',
      '--radius-pill', '--shadow-1', '--shadow-2', '--shadow-3',
      '--dur-press', '--dur-fade', '--dur-drawer-in', '--dur-drawer-out', '--dur-land', '--ease-drawer',
      '--bar', '--bar-surface', '--hairline', '--scrim', '--fill', '--fill-strong', '--focus',
    ]) {
      expect(globalTokens.has(n), `${n} missing`).toBe(true)
    }
    expect(root.get('--dur-press')).toBe('140ms')
    expect(root.get('--dur-land')).toBe('520ms')
    expect(root.get('--measure')).toBe('36rem')
  })

  it('keeps the module washes and the pitch steps', () => {
    expect(root.get('--m4')).toBe('#FBE7DD')
    expect(root.get('--m9')).toBe('#DAF0F5')
    expect(root.get('--pitch')).toBe('24px')
    expect(css).toMatch(/@media \(min-width: 768px\) \{[^}]*--pitch: 32px/)
    expect(css).toMatch(/@media \(min-width: 1200px\) \{[^}]*--pitch: 36px/)
  })
})

describe('light only', () => {
  it('declares color-scheme: light and never dark', () => {
    expect(root.get('color-scheme')).toBeUndefined() // declarations() only reads --names
    expect(blockOf(css, ':root')).toMatch(/color-scheme:\s*light\s*;/)
    expect(css).not.toMatch(/(?<![-\w])color-scheme:[^;]*dark/)
  })

  it('has no prefers-color-scheme rule outside .instrument and .service', () => {
    const offenders = mediaBlocks(css).filter((b) => /prefers-color-scheme/.test(b.cond))
    for (const b of offenders) {
      // A scheme block is allowed only if every rule inside it belongs to one of the two scopes.
      const selectors = [...b.body.matchAll(/(^|\})\s*([^{}]+)\{/g)].map((m) => m[2]!.trim())
      const outside = selectors.filter((s) => !/^\.(instrument|service)\b/.test(s))
      expect(outside, `prefers-color-scheme block styles ${outside.join(', ')}`).toEqual([])
    }
  })

  it('has no dark :root or .pcb override', () => {
    expect(css).not.toMatch(/prefers-color-scheme:\s*dark[^{]*\{\s*:root/)
    expect(css).not.toMatch(/prefers-color-scheme:\s*dark[^{]*\{\s*\.pcb/)
  })

  it('paints no pegboard on the body', () => {
    const body = blockOf(css, 'body') ?? ''
    expect(body).not.toMatch(/background-image|radial-gradient|background-size/)
    expect(body).toMatch(/background(-color)?:\s*var\(--paper\)/)
  })
})

describe('nothing reaches off the bundle', () => {
  it('imports only tailwindcss and bundled @fontsource packages', () => {
    const imports = [...css.matchAll(/@import\s+(?:url\()?\s*["']?([^"')\s;]+)/g)].map((m) => m[1]!)
    expect(imports.length).toBeGreaterThan(0)
    for (const i of imports) {
      expect(i, `@import ${i}`).toMatch(/^(tailwindcss$|@fontsource(-variable)?\/)/)
    }
  })

  it('has no url( that points at a network address', () => {
    for (const m of css.matchAll(/url\(\s*["']?([^"')]*)/g)) {
      expect(m[1], `url(${m[1]})`).not.toMatch(/^(https?:)?\/\//i)
    }
  })

  it('no longer bundles the Barlow display face', () => {
    expect(css).not.toMatch(/barlow/i)
  })
})
