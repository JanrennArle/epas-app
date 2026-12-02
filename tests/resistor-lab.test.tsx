import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { ResistorLab } from '../src/interactives/resistor/ResistorLab'
import { COLOURS, explain, feedbackLines, formatValue, makeQuestion, optionText, TURN_ROUND } from '../src/lib/resistor'
import type { Question, QuestionKind } from '../src/lib/resistor'
import { ResistorDrawing } from '../src/interactives/resistor/ResistorDrawing'

const open = () => render(<ResistorLab moduleId="labs" />)
const btn = (name: string) => screen.getByRole('button', { name })
const bandButtons = () => screen.queryAllByRole('button', { name: /^Band \d/ })
// Decode's own text, scoped so a value on the hidden Quiz tab's options (drawn from the clock) can never match too
const dec = () => within(screen.getByRole('region', { name: 'Decode' }))

describe('Resistor lab: Decode tab', () => {
  it('opens on Decode with the starting resistor read out and the cheat sheet showing', () => {
    open()
    expect(dec().getByText('3.9 kΩ')).toBeInTheDocument()
    expect(dec().getByText('3.9 kilohms')).toBeInTheDocument()
    expect(dec().getByText(/3\.705 kΩ to 4\.095 kΩ/)).toBeInTheDocument()
    expect(dec().getByText(/A standard value/)).toBeInTheDocument()
    const table = screen.getByRole('table')
    for (const row of COLOURS) expect(within(table).getByText(row.colour)).toBeInTheDocument()
  })

  // Ruling R13b: the multiplier column reads the way the spec's table prints it, never as a run of zeros.
  it('prints each multiplier with a unit prefix, the way the spec table does', () => {
    open()
    const expected: Record<string, string> = {
      black: '× 1', brown: '× 10', red: '× 100', orange: '× 1 k', yellow: '× 10 k', green: '× 100 k',
      blue: '× 1 M', violet: '× 10 M', grey: '× 100 M', white: '× 1 G', gold: '× 0.1', silver: '× 0.01',
    }
    const table = screen.getByRole('table')
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(COLOURS.length)
    rows.forEach((row, i) => {
      const colour = COLOURS[i]?.colour ?? ''
      const cells = within(row).getAllByRole('cell')
      expect(cells[1]?.textContent, colour).toBe(expected[colour])
    })
  })

  it('changing a band re-reads the value, marks the swatch and renames the band', () => {
    open()
    fireEvent.click(btn('Band 3, red'))
    fireEvent.click(btn('orange'))
    expect(dec().getByText('39 kΩ')).toBeInTheDocument()
    expect(btn('orange')).toHaveAttribute('aria-pressed', 'true')
    expect(btn('Band 3, orange')).toBeInTheDocument()
  })

  it('moves focus along the swatches with the arrow keys', () => {
    open()
    const first = btn('brown')
    first.focus()
    fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(btn('red'))
  })

  it('offers band 1 neither black, gold nor silver', () => {
    open()
    for (const c of ['black', 'gold', 'silver']) expect(screen.queryByRole('button', { name: c })).toBeNull()
    expect(btn('brown')).toBeInTheDocument()
  })

  it('offers a tolerance band only the tolerances of its count', () => {
    open()
    fireEvent.click(btn('Band 4, gold'))
    expect(screen.getByRole('button', { name: 'silver' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'grey' })).toBeNull()
  })

  it('switches band count keeping the value, and resets when the value cannot be written', () => {
    open()
    expect(bandButtons()).toHaveLength(4)
    fireEvent.click(btn('5 bands'))
    expect(bandButtons()).toHaveLength(5)
    expect(dec().getByText('3.9 kΩ')).toBeInTheDocument()
    fireEvent.click(btn('4 bands'))
    expect(bandButtons()).toHaveLength(4)
    expect(dec().getByText('3.9 kΩ')).toBeInTheDocument()

    fireEvent.click(btn('5 bands'))
    fireEvent.click(btn('Band 3, black'))
    fireEvent.click(btn('green'))
    expect(dec().getByText('3.95 kΩ')).toBeInTheDocument()
    fireEvent.click(btn('4 bands'))
    expect(dec().getByText('3.9 kΩ')).toBeInTheDocument()
    expect(btn('Band 3, red')).toBeInTheDocument()
  })

  it('keeps what a student set on Decode while another tab is open', () => {
    open()
    fireEvent.click(btn('Band 3, red'))
    fireEvent.click(btn('orange'))
    fireEvent.click(btn('Quiz'))
    expect(screen.queryByRole('button', { name: 'Band 3, orange' })).toBeNull()
    fireEvent.click(btn('Decode'))
    expect(dec().getByText('39 kΩ')).toBeInTheDocument()
    expect(btn('Band 3, orange')).toBeInTheDocument()
  })

  it('hides the cheat sheet on Decode only', () => {
    open()
    const chip = btn('Cheat sheet')
    expect(chip).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(chip)
    expect(screen.queryByRole('table')).toBeNull()
    expect(btn('Cheat sheet')).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(btn('Quiz'))
    expect(btn('Cheat sheet')).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(btn('Encode'))
    expect(btn('Cheat sheet')).toHaveAttribute('aria-pressed', 'true')
  })

  it('never touches browser storage', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem')
    open()
    fireEvent.click(btn('Band 3, red'))
    fireEvent.click(btn('orange'))
    fireEvent.click(btn('5 bands'))
    fireEvent.click(btn('Cheat sheet'))
    fireEvent.click(btn('Quiz'))
    expect(set).not.toHaveBeenCalled()
    set.mockRestore()
  })
})

describe('Resistor lab: Encode tab', () => {
  const encodeTab = () => {
    open()
    fireEvent.click(btn('Encode'))
  }
  const type = (v: string) => fireEvent.change(screen.getByLabelText('Value'), { target: { value: v } })
  const bandLine = (n: number, colour: string) => screen.getByText(new RegExp(`^Band ${n}: ${colour},`))
  const HINT = 'Try a value like 8.2k, 8k2 or 8200'

  it('turns 4k7 at four bands and 5 percent into yellow, violet, red, gold with its range', () => {
    encodeTab()
    type('4k7')
    bandLine(1, 'yellow')
    bandLine(2, 'violet')
    bandLine(3, 'red')
    bandLine(4, 'gold')
    expect(screen.getByText(/4\.465 kΩ to 4\.935 kΩ/)).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Encode' })).getByText(/A standard value/)).toBeInTheDocument()
    expect(screen.getByLabelText('Value')).toHaveAttribute('inputmode', 'text')
  })

  it('says 4.75k needs five bands and switches the lab to five on the button', () => {
    encodeTab()
    type('4.75k')
    expect(screen.getByText(/needs five bands/)).toBeInTheDocument()
    fireEvent.click(btn('Use 5 bands'))
    expect(btn('5 bands')).toHaveAttribute('aria-pressed', 'true')
    bandLine(1, 'yellow')
    bandLine(2, 'violet')
    bandLine(3, 'green')
    bandLine(4, 'brown')
    bandLine(5, 'brown')
  })

  it('says too many digits and out of range in words', () => {
    encodeTab()
    type('4.753k')
    expect(screen.getByText(/too many digits/)).toBeInTheDocument()
    type('0.01')
    expect(screen.getByText(/out of range/)).toBeInTheDocument()
    type('500G')
    expect(screen.getByText(/out of range/)).toBeInTheDocument()
  })

  it.each(['', '0', '-5', 'abc', 'x'.repeat(200)])('shows only the hint for %j', (v) => {
    encodeTab()
    type(v)
    expect(screen.getByText(HINT)).toBeInTheDocument()
    expect(screen.queryByText(/^Band \d:/)).toBeNull()
    expect(screen.queryByText('4.7 kΩ')).toBeNull()
    const html = document.body.innerHTML
    expect(html).not.toContain('--danger')
  })

  it('redraws the last band silver at plus or minus 10 percent', () => {
    encodeTab()
    type('4k7')
    fireEvent.click(btn('±10%'))
    bandLine(4, 'silver')
  })

  it('shows its own cheat sheet only while the Encode flag is on', () => {
    encodeTab()
    expect(screen.getByRole('table')).toBeInTheDocument()
    fireEvent.click(btn('Cheat sheet'))
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('offers the five-band tolerances at five bands, defaulting to 1 percent', () => {
    encodeTab()
    fireEvent.click(btn('5 bands'))
    type('4k7')
    expect(btn('±1%')).toHaveAttribute('aria-pressed', 'true')
    expect(btn('±0.05%')).toBeInTheDocument()
  })
})

describe('Resistor lab: live regions', () => {
  const live = (name: string) => within(screen.getByRole('region', { name, hidden: true })).getByRole('status', { hidden: true })

  it('Decode keeps one polite live container mounted across changes, holding only the short value', () => {
    open()
    const before = live('Decode')
    expect(before).toHaveAttribute('aria-live', 'polite')
    fireEvent.click(btn('Band 3, red'))
    fireEvent.click(btn('orange'))
    const after = live('Decode')
    expect(after).toBe(before)
    expect(before.isConnected).toBe(true)
    expect(before).toHaveTextContent('39 kΩ')
    expect(before.textContent).not.toMatch(/digits/)
  })

  it('Encode keeps one polite live container mounted from before any input, through errors and results', () => {
    open()
    fireEvent.click(btn('Encode'))
    const before = live('Encode')
    expect(before).toHaveAttribute('aria-live', 'polite')
    expect(before).toHaveTextContent('Try a value like 8.2k, 8k2 or 8200')
    const field = screen.getByLabelText('Value')
    fireEvent.change(field, { target: { value: '4.75k' } })
    expect(before).toHaveTextContent(/needs five bands/)
    fireEvent.change(field, { target: { value: '4k7' } })
    expect(live('Encode')).toBe(before)
    expect(before.isConnected).toBe(true)
    expect(before).toHaveTextContent('4.7 kΩ')
    expect(before.textContent).not.toMatch(/digits/)
  })
})

describe('Resistor drawing: tap strips', () => {
  const cases: Array<[number, boolean]> = [[4, false], [4, true], [5, false], [5, true]]
  it.each(cases)('%i bands, flipped %s: strips tile the body without overlap', (n, flipped) => {
    const bands = Array.from({ length: n }, () => 'brown' as const)
    const { container } = render(<ResistorDrawing bands={bands} flipped={flipped} onSelect={() => {}} label="r" />)
    const strips = Array.from(container.querySelectorAll('rect.rcc-hit'))
      .map((r) => ({ x: Number(r.getAttribute('x')), w: Number(r.getAttribute('width')) }))
      .sort((a, b) => a.x - b.x)
    expect(strips).toHaveLength(n)
    expect(strips[0]?.x).toBe(62)
    for (let i = 1; i < n; i++) expect((strips[i - 1]?.x ?? 0) + (strips[i - 1]?.w ?? 0)).toBeCloseTo(strips[i]?.x ?? -1, 9)
    const last = strips[n - 1]
    expect((last?.x ?? 0) + (last?.w ?? 0)).toBe(238)
  })

  it('offers a selector button for every band', () => {
    open()
    expect(bandButtons()).toHaveLength(4)
    fireEvent.click(btn('5 bands'))
    expect(bandButtons()).toHaveLength(5)
  })
})

describe('Resistor lab: practice only', () => {
  const files: string[] = []
  const walk = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.tsx?$/.test(n)) files.push(p)
    }
  }
  walk('src/interactives/resistor')
  files.push('src/lib/resistor.ts')

  it('scans the lab and its engine', () => {
    expect(files.length).toBeGreaterThanOrEqual(6)
  })

  it('has no store, no event, no danger red and no dash in any file', () => {
    // \u escapes inside a RegExp source, written once, so the scan reads the characters and not a backspace
    // onEvent as a bare word: the lab never names it, so a call, an optional call (onEvent?.() or a pass-through all fail
    const banned = /lib\/store|recordSim|localStorage|sessionStorage|\bonEvent\b|--danger|\u2013|\u2014/
    for (const f of files) {
      const text = readFileSync(f, 'utf8')
      expect(banned.test(text), `${f} matches ${banned.exec(text)?.[0]}`).toBe(false)
    }
  })

  // Red is for safety hazards only, and a wrong answer here is not one. The
  // lab's styles live in src/index.css under .rcc, so its rules are read too.
  it('never uses the danger red in any .rcc rule', () => {
    const css = readFileSync('src/index.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    // innermost blocks only, so a rule inside an @media block is read with its own selector
    const rules = [...css.matchAll(/([^{}]*)\{([^{}]*)\}/g)]
      .map((m) => ({ selector: (m[1] ?? '').trim(), body: m[2] ?? '' }))
      .filter((r) => /\.rcc\b/.test(r.selector))
    expect(rules.length).toBeGreaterThanOrEqual(40)
    for (const r of rules) expect(r.body, r.selector).not.toMatch(/--danger/)
  })
})

const PRACTICE: QuestionKind[] = ['read-choose', 'read-type', 'mark', 'range']

/** A base whose first practice question, at the given count, is of this kind. */
function baseFor(kind: QuestionKind, count: 4 | 5 = 4): number {
  for (let b = 1000; b < 5000; b++) if (makeQuestion(b, count, PRACTICE).kind === kind) return b
  throw new Error('no base found')
}

/** A base whose first practice question, and the one after it, at four bands, pass a test. */
function baseWhere(test: (first: Question, second: Question) => boolean): number {
  for (let b = 1000; b < 9000; b++) if (test(makeQuestion(b, 4, PRACTICE), makeQuestion(b + 1, 4, PRACTICE))) return b
  throw new Error('no base found')
}

/** Answers the question on screen: its key for a choice, its value typed for a reading. */
function answerKey(q: Question) {
  const quiz = quizRegion()
  if (q.kind === 'read-type') {
    fireEvent.change(screen.getByLabelText('Your reading'), { target: { value: formatValue(q.key.value).symbol } })
    fireEvent.click(btn('Check'))
    return
  }
  const keyed = (q.options ?? [])[q.answer ?? 0]
  if (keyed === undefined) throw new Error('no key')
  const name = keyed.kind === 'bands' ? `Resistor with ${keyed.bands.length} bands: ${keyed.bands.join(', ')}` : optionText(keyed)
  fireEvent.click(within(quiz).getByRole('button', { name }))
}

function openQuiz(base: number) {
  vi.spyOn(Date, 'now').mockReturnValue(base)
  open()
  fireEvent.click(btn('Quiz'))
}

const quizRegion = () => screen.getByRole('region', { name: 'Quiz' })

describe('Resistor lab: Quiz tab', () => {
  afterEach(() => { vi.restoreAllMocks() })

  it('opens with the cheat sheet hidden and a question with four options', () => {
    const base = baseFor('read-choose')
    openQuiz(base)
    const quiz = quizRegion()
    expect(within(quiz).queryByRole('table')).toBeNull()
    const q = makeQuestion(base, 4, PRACTICE)
    expect(q.kind).toBe('read-choose')
    expect(q.options).toHaveLength(4)
    for (const o of q.options ?? []) expect(within(quiz).getByRole('button', { name: optionText(o) })).toBeInTheDocument()
    expect(within(quiz).getByText('0 of 0 right this time')).toBeInTheDocument()
  })

  it('draws a read-type question with a value field', () => {
    openQuiz(baseFor('read-type'))
    expect(screen.getByLabelText('Your reading')).toBeInTheDocument()
  })

  it('a drawn resistor lists its bands left to right as drawn and never names the tolerance end', () => {
    const base = baseFor('read-choose')
    openQuiz(base)
    const q = makeQuestion(base, 4, PRACTICE)
    const bands = q.resistor?.bands ?? []
    const drawn = q.resistor?.flipped === true ? [...bands].reverse() : bands
    const img = within(quizRegion()).getByRole('img')
    expect(img.getAttribute('aria-label')).toBe(`Resistor with ${drawn.length} bands: ${drawn.join(', ')}`)
    expect(img.getAttribute('aria-label')).not.toMatch(/toleran/i)
  })

  it('a right answer says Right. with the explain lines; the live region stays short and mounted', () => {
    const base = baseFor('read-choose')
    openQuiz(base)
    const q = makeQuestion(base, 4, PRACTICE)
    const quiz = quizRegion()
    const live = quiz.querySelector('[role="status"]') as HTMLElement
    expect(live.isConnected).toBe(true)
    const keyed = (q.options ?? [])[q.answer ?? 0]
    if (keyed === undefined) throw new Error('no key')
    fireEvent.click(within(quiz).getByRole('button', { name: optionText(keyed) }))
    expect(live).toHaveTextContent('Right.')
    expect(live).toHaveTextContent(formatValue(q.key.value).symbol)
    expect(live.textContent).not.toMatch(/digits/)
    const lines = explain(q.keyBands)
    for (const line of lines) expect(within(quiz).getByText(line)).toBeInTheDocument()
    expect(live.contains(within(quiz).getByText(lines[0] ?? ''))).toBe(false)
    expect(within(quiz).getByText('1 of 1 right this time')).toBeInTheDocument()
    expect(within(quiz).getByText('Streak: 1')).toBeInTheDocument()
    expect(quiz.querySelector('[role="status"]')).toBe(live)
  })

  it('a wrong answer says Not quite. and never uses the danger colour', () => {
    const base = baseFor('read-choose')
    openQuiz(base)
    const q = makeQuestion(base, 4, PRACTICE)
    const quiz = quizRegion()
    const wrong = (q.options ?? []).find((_, i) => i !== q.answer)
    if (wrong === undefined) throw new Error('no wrong option')
    fireEvent.click(within(quiz).getByRole('button', { name: optionText(wrong) }))
    expect(quiz).toHaveTextContent('Not quite.')
    expect(quiz.innerHTML).not.toMatch(/danger/)
    expect(within(quiz).getByText('Streak: 0')).toBeInTheDocument()
    expect(within(quiz).getByRole('button', { name: 'Next resistor' })).toBeInTheDocument()
  })

  it('marks a typed reading on value alone', () => {
    const base = baseFor('read-type')
    openQuiz(base)
    const q = makeQuestion(base, 4, PRACTICE)
    const text = formatValue(q.key.value).symbol.replace(' kΩ', 'k').replace(' MΩ', 'M').replace(' Ω', '')
    fireEvent.change(screen.getByLabelText('Your reading'), { target: { value: text } })
    fireEvent.click(btn('Check'))
    expect(quizRegion()).toHaveTextContent('Right.')
  })

  it('a mark question offers unflipped drawings named by their colours, left to right', () => {
    const base = baseFor('mark')
    openQuiz(base)
    const q = makeQuestion(base, 4, PRACTICE)
    const quiz = quizRegion()
    for (const o of q.options ?? []) {
      if (o.kind !== 'bands') throw new Error('mark options are bands')
      expect(within(quiz).getByRole('button', { name: `Resistor with ${o.bands.length} bands: ${o.bands.join(', ')}` })).toBeInTheDocument()
    }
    const pick = (q.options ?? [])[q.answer ?? 0]
    if (pick?.kind !== 'bands') throw new Error('bands')
    fireEvent.click(within(quiz).getByRole('button', { name: `Resistor with 4 bands: ${pick.bands.join(', ')}` }))
    expect(quiz).toHaveTextContent('Right.')
  })

  // Finding 1 of the whole-branch review: a flipped resistor's feedback never
  // said to turn it round, the one thing LO2 teaches about which end to read.
  it('tells a student to turn a flipped resistor round, first, once answered', () => {
    const base = baseWhere((q) => q.kind === 'read-choose' && q.resistor?.flipped === true)
    openQuiz(base)
    const q = makeQuestion(base, 4, PRACTICE)
    const quiz = quizRegion()
    expect(within(quiz).queryByText(TURN_ROUND)).toBeNull()
    answerKey(q)
    const items = within(quiz).getAllByRole('listitem').map((li) => li.textContent)
    expect(items[0]).toBe(TURN_ROUND)
    expect(items.slice(1)).toEqual(explain(q.keyBands))
  })

  it('never says to turn round a resistor drawn the right way, nor before a flipped one is answered', () => {
    const plain = baseWhere((q) => q.kind === 'read-choose' && q.resistor?.flipped === false)
    openQuiz(plain)
    answerKey(makeQuestion(plain, 4, PRACTICE))
    expect(within(quizRegion()).getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(within(quizRegion()).queryByText(TURN_ROUND)).toBeNull()
  })

  it.each(PRACTICE)('shows no explain line of any kind before a %s question is answered', (kind) => {
    for (const flipped of kind === 'mark' ? [undefined] : [false, true]) {
      const base = baseWhere((q) => q.kind === kind && q.resistor?.flipped === flipped)
      openQuiz(base)
      const q = makeQuestion(base, 4, PRACTICE)
      const quiz = quizRegion()
      expect(quiz.querySelector('.rcc-lines')).toBeNull()
      expect(within(quiz).queryByText(TURN_ROUND)).toBeNull()
      for (const line of [TURN_ROUND, ...feedbackLines(q)]) expect(within(quiz).queryByText(line)).toBeNull()
      expect(within(quiz).queryByRole('button', { name: 'Next resistor' })).toBeNull()
      answerKey(q)
      expect(within(quiz).getByText(feedbackLines(q)[0] ?? '')).toBeInTheDocument()
      cleanup()
      vi.restoreAllMocks()
    }
  })

  it("moves focus to Next once answered, then to the new question's first option", () => {
    const base = baseWhere((a, b) => a.kind === 'read-choose' && b.kind !== 'read-type')
    openQuiz(base)
    const quiz = quizRegion()
    answerKey(makeQuestion(base, 4, PRACTICE))
    const next = within(quiz).getByRole('button', { name: 'Next resistor' })
    expect(document.activeElement).toBe(next)
    fireEvent.click(next)
    const first = quiz.querySelector('button.rcc-opt')
    expect(first).not.toBeNull()
    expect(document.activeElement).toBe(first)
  })

  it("moves focus to Next after a typed reading, then to the new question's typed field", () => {
    const base = baseWhere((a, b) => a.kind === 'read-type' && b.kind === 'read-type')
    openQuiz(base)
    const quiz = quizRegion()
    answerKey(makeQuestion(base, 4, PRACTICE))
    const next = within(quiz).getByRole('button', { name: 'Next resistor' })
    expect(document.activeElement).toBe(next)
    fireEvent.click(next)
    expect(document.activeElement).toBe(screen.getByLabelText('Your reading'))
  })

  it('moves focus from Next to the typed field when a choice question is followed by a typed one', () => {
    const base = baseWhere((a, b) => a.kind === 'range' && b.kind === 'read-type')
    openQuiz(base)
    answerKey(makeQuestion(base, 4, PRACTICE))
    fireEvent.click(btn('Next resistor'))
    expect(document.activeElement).toBe(screen.getByLabelText('Your reading'))
  })

  it('takes focus only after an answer, never when the lab or the quiz opens or a setting changes', () => {
    vi.spyOn(Date, 'now').mockReturnValue(baseFor('read-choose'))
    open()
    const hiddenQuiz = document.querySelector('section[aria-label="Quiz"]')
    expect(hiddenQuiz).not.toBeNull()
    expect(hiddenQuiz?.querySelector('button.rcc-opt')).not.toBeNull()
    expect(hiddenQuiz?.contains(document.activeElement)).toBe(false)
    fireEvent.click(btn('Quiz'))
    expect(quizRegion().contains(document.activeElement)).toBe(false)
    fireEvent.click(within(quizRegion()).getByRole('button', { name: '5 bands' }))
    expect(quizRegion().contains(document.activeElement)).toBe(false)
  })

  it('switching Bands to 5 replaces the question with a 5-band one', () => {
    openQuiz(baseFor('read-choose'))
    const quiz = quizRegion()
    expect(within(quiz).getAllByRole('img')[0]?.getAttribute('aria-label')).toMatch(/^Resistor with 4 bands/)
    fireEvent.click(within(quiz).getByRole('button', { name: '5 bands' }))
    const labels = within(quiz).getAllByRole('img').map((i) => i.getAttribute('aria-label') ?? '')
    expect(labels.length).toBeGreaterThan(0)
    expect(labels.every((l) => /^Resistor with 5 bands/.test(l))).toBe(true)
  })
})

describe('Resistor lab: speed round', () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

  function startRound() {
    vi.useFakeTimers()
    vi.setSystemTime(1000)
    const view = open()
    fireEvent.click(btn('Quiz'))
    fireEvent.click(within(quizRegion()).getByRole('button', { name: 'Speed round' }))
    fireEvent.click(btn('Start the round'))
    return view
  }
  const options = (quiz: HTMLElement) => within(quiz).queryAllByRole('button').filter((b) => /Ω$/.test(b.textContent ?? ''))
  const answer = (quiz: HTMLElement) => fireEvent.click(options(quiz)[0] as HTMLElement)

  it('counts down, advances on each answer, and sums up at zero', () => {
    startRound()
    const quiz = quizRegion()
    expect(within(quiz).getByText(/60 seconds left/)).toBeInTheDocument()
    answer(quiz)
    answer(quiz)
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(quiz).toHaveTextContent(/of 2 tried/)
    expect(quiz).toHaveTextContent(/seconds per resistor/)
    expect(quiz).toHaveTextContent(/Best this visit: \d+/)
    expect(options(quiz)).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('a click after time is up changes nothing', () => {
    startRound()
    const quiz = quizRegion()
    const stale = options(quiz)[0] as HTMLElement
    answer(quiz)
    act(() => { vi.advanceTimersByTime(60_000) })
    const before = quiz.textContent
    fireEvent.click(stale)
    expect(quiz.textContent).toBe(before)
  })

  it('leaves no timer behind when unmounted mid-round', () => {
    const { unmount } = startRound()
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
