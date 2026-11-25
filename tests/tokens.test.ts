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

  it('carries none of the old board classes (task 7.1)', () => {
    for (const cls of ['tape', 'tape-heading', 'rack', 'lesson-layout', 'lesson-rail', 'nav-link', 'wrap']) {
      expect(css, `.${cls}`).not.toMatch(new RegExp(String.raw`\.${cls}(?![\w-])`))
    }
  })
})

// Task 1.3, the Phase 1 review. Each of these was a defect found by driving the
// app against the Phase 0 baseline; each was mutation-checked.
describe('Phase 1 review', () => {
  /** Every media block whose condition mentions `feature`, bodies joined. */
  const mediaBody = (feature: string) =>
    mediaBlocks(css).filter(b => b.cond.includes(feature)).map(b => b.body).join('\n')

  it('rings every form control in --control-line, so the inline var(--line) borders of the labs reach 3:1', () => {
    // MeterLab, AnswerPanel, ControlList, AnalogMode, MatchActivity and PcbLab
    // draw their inputs and selects with an inline `2px solid var(--line)`,
    // and --line on white is about 1.3:1. Redefining --line on the control
    // itself is the only fix that does not edit src/interactives/.
    const block = blockOf(css, 'input, select, textarea')
    expect(block).not.toBeNull()
    expect(declarations(block!).get('--line')).toBe('var(--control-line)')
  })

  it('gives .label a unitless line height, because labs set its font size inline', () => {
    // An h3.label with an inline 1.2rem once sat on a fixed 18px line.
    const block = blockOf(css, '.label, .t-xs') ?? ''
    const lh = /line-height\s*:\s*([^;]+);/.exec(block)?.[1]?.trim() ?? ''
    expect(lh).toMatch(/^\d*\.?\d+$/)
  })

  it('has no hard offset shadow outside Service Mode', () => {
    const outsideService = css.replace(/\.service[^{]*\{[^}]*\}/g, '')
    // A box-shadow whose first two lengths are non-zero and whose blur is 0.
    expect(outsideService).not.toMatch(/box-shadow\s*:[^;]*\b[1-9]\d*px\s+[1-9]\d*px\s+0(px)?\b/)
  })

  it('names no uppercase or tracked display type in the PCB lab', () => {
    for (const sel of ['.pcb-left', '.pcb-part b']) {
      const block = blockOf(css, sel) ?? ''
      expect(block, sel).not.toMatch(/uppercase/)
      expect(block, sel).not.toMatch(/letter-spacing\s*:\s*0\.\d/)
      expect(block, sel).not.toMatch(/--font-display/)
    }
  })

  it('keeps the landing tick fade under reduced motion despite the blanket rule', () => {
    const body = mediaBody('prefers-reduced-motion')
    // The blanket rule sets animation-duration with !important, so the fade
    // must carry its own !important duration or it is cut to 0.01ms.
    expect(body).toMatch(/\.scale i\.land\s*\{[^}]*animation-duration\s*:\s*200ms\s*!important/)
    expect(body).toMatch(/\.btn:active[^{]*\{[^}]*transform\s*:\s*none/)
  })

  it('steps --control-line up under more contrast', () => {
    expect(mediaBody('prefers-contrast: more')).toMatch(/--control-line\s*:\s*var\(--ink-2\)/)
  })

  it('draws buttons, chips and cards with a CanvasText border in forced colours', () => {
    const body = mediaBody('forced-colors: active')
    expect(body).toMatch(/\.btn[^{]*\.chip[^{]*\{[^}]*border\s*:\s*1px solid CanvasText/)
    expect(body).toMatch(/\.scale i\.c\s*\{[^}]*Highlight/)
  })

  it('never hovers a disabled button dark', () => {
    expect(css).toMatch(/\.btn--primary:not\(\[disabled\]\):not\(\[aria-disabled="true"\]\):hover/)
  })
})

describe('4.3: the 3D scene ground (white on white, 1.3)', () => {
  // The lamp's handle and the fan's base are near white and lose their top edge on a
  // white ground. Both scenes read --surface for their clear colour; reading it from the
  // canvas's parent lets .wb-view give the scene a warm grey without greying the page.
  const scenes = ['workbench', 'meter'].map(dir => ({
    dir,
    src: readFileSync(join(__dirname, '..', 'src', 'interactives', dir, 'Scene3D.tsx'), 'utf8'),
  }))

  it('gives the canvas wrapper a scoped --surface of --surface-2', () => {
    const block = blockOf(css, '.wb-view')
    expect(block).not.toBeNull()
    expect(declarations(block!).get('--surface')).toBe('var(--surface-2)')
  })

  it('reads the scene theme from the canvas\'s parent, not the document root', () => {
    for (const { dir, src } of scenes) {
      expect(src, dir).not.toMatch(/getComputedStyle\(\s*document\.documentElement/)
      expect(src, dir).toMatch(/getComputedStyle\(\s*canvas\.parentElement/)
      // Both places the theme is read (on creation and on a scheme change) pass the canvas.
      expect(src.match(/readTheme\(canvas\)/g), dir).toHaveLength(2)
    }
  })
})

describe('4.3: a simulation inside the reading column is drawn as on the Labs page', () => {
  /** Every selector in the sheet, split on top-level commas only. */
  function selectors(source: string): string[] {
    const out: string[] = []
    for (const m of source.matchAll(/([^{}]+)\{/g)) {
      let depth = 0
      let cur = ''
      for (const ch of m[1]!) {
        if (ch === '(') depth++
        else if (ch === ')') depth--
        if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = '' } else cur += ch
      }
      out.push(cur.trim())
    }
    return out
  }

  it('keeps every element rule of .reading out of a .lab-frame', () => {
    // 4.2 sized p, li, dd, h2 and h3 under .reading; a lab sits in the same article, and
    // Service Mode's text went from 18px to 17px and the activities' h3 from 500 to 650.
    const generic = selectors(css).filter(s =>
      /\.reading\s+(?:(?:p|li|dd|h[2-6]|table|th|td|tr)(?![\w.-])|:is\()/.test(s))
    expect(generic.length).toBeGreaterThanOrEqual(10)
    for (const s of generic) expect(s).toContain(':not(.lab-frame *)')
  })
})

describe('4.7: no card inside the lab frame', () => {
  // The match, hotspot and sequence activities and the power supply draw their whole body as a
  // `.sign`, which is a white card with a shadow; in the player that put a card inside the white
  // lab frame (design-system.md 11 bans a card inside a card). The frame takes the card's shadow,
  // radius and padding off a simulation's own root, and sets no colour (7.13).
  it('flattens a simulation root drawn as a card inside the frame, without colouring it', () => {
    const block = blockOf(css, '.lab-frame-body > .sign')
    expect(block).not.toBeNull()
    expect(block).toMatch(/box-shadow:\s*none/)
    expect(block).toMatch(/border-radius:\s*0/)
    expect(block).toMatch(/padding:\s*0/)
    expect(block).not.toMatch(/(^|[;\s])(background|color)\s*:/)
  })
})

describe('4.7: the bench task sheet at 200 percent text', () => {
  // "Lay out the board on your phone" kept the capsule's no-wrap and pushed a 390 px page 143 px
  // sideways at 200 percent text (design-system.md 12: text zooms to 200 percent without loss).
  it('lets the sheet\'s buttons wrap inside the column', () => {
    const block = blockOf(css, '.task-sheet .btn')
    expect(block).not.toBeNull()
    expect(block).toMatch(/white-space:\s*normal/)
    expect(block).toMatch(/max-width:\s*100%/)
  })
})
