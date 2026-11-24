import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation, useRoutes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../src/App'
import { loadState } from '../src/lib/store'

/**
 * Task 5.4: the Consent screen through the app's real route table
 * (screens/consent.md). The gate that sends a student here is held in
 * tests/shell.test.tsx; this holds the screen itself: its words are master's word
 * for word, neither answer is drawn as the primary, and each answer records exactly
 * what it did on master, with declining still leading into the whole app.
 */

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

let here = ''
function AppRoutes() {
  here = useLocation().pathname
  return useRoutes(routes)
}
function renderConsent() {
  return render(<MemoryRouter initialEntries={['/consent']}><AppRoutes /></MemoryRouter>)
}

/**
 * Every piece of text on master's screen (src/routes/Consent.tsx on master, read with
 * `git show`), one text node per entry, in order. CODE stands for the participant code.
 */
const MASTER_TEXT = [
  'Before you start',
  'This app is part of a study your teacher is running on how well an interactive resource helps you learn Electronics Products Assembly and Servicing.',
  'What is recorded',
  'Your answers to the quizzes and the tests, and how you used the simulations.',
  'A participant code,',
  'CODE',
  ', which identifies your work.',
  'Your name, only if you choose to give it below.',
  'Where it goes',
  'Everything stays on this device. Nothing is sent anywhere. Your teacher receives your results only when you choose to export them and hand them in. You can take part without giving your name, and you can ask your teacher to remove your results at any time.',
  'If you would rather not take part',
  'You can still use the whole app. It is your coursework either way. Your work simply stays out of the study, and nothing of yours is included in what your teacher reports.',
  'Your name (optional)',
  'I agree to take part',
  'Use the app without taking part',
]

/** The text nodes under `root`, whitespace collapsed, one per entry, empty ones dropped. */
function textNodes(root: Node): string[] {
  const out: string[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = (n.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (t) out.push(t)
  }
  return out
}

beforeEach(() => {
  localStorage.clear()
})

describe('Consent', () => {
  it('says exactly what master said, in the same order', () => {
    renderConsent()
    const code = loadState().participant.code
    const main = document.querySelector('main')!
    expect(textNodes(main)).toEqual(MASTER_TEXT.map(t => (t === 'CODE' ? code : t)))
    expect(screen.getByRole('textbox').getAttribute('placeholder')).toBe('Leave blank to stay anonymous')
  })

  it('has one h1, then the three sections as h2', () => {
    renderConsent()
    expect(screen.getAllByRole('heading', { level: 1 }).map(h => h.textContent)).toEqual(['Before you start'])
    expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual([
      'What is recorded', 'Where it goes', 'If you would rather not take part',
    ])
  })

  it('the name field is labelled by its label', () => {
    renderConsent()
    expect(screen.getByLabelText('Your name (optional)')).toBe(screen.getByRole('textbox'))
  })

  it('draws the two answers with equal weight: both secondary, neither primary', () => {
    renderConsent()
    const agree = screen.getByRole('button', { name: 'I agree to take part' })
    const decline = screen.getByRole('button', { name: 'Use the app without taking part' })
    expect(agree.className).toBe(decline.className)
    expect(agree.className.split(' ')).toContain('btn--secondary')
    const main = document.querySelector('main')!
    expect(main.querySelectorAll('.btn--primary, .plate--primary')).toHaveLength(0)
    expect(main.querySelectorAll('button')).toHaveLength(2)
  })

  it('"I agree to take part" records agreement and the trimmed name, then goes Home', () => {
    renderConsent()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Ana Cruz ' } })
    fireEvent.click(screen.getByRole('button', { name: 'I agree to take part' }))
    const p = loadState().participant
    expect(p.research).toBe(true)
    expect(p.name).toBe('Ana Cruz')
    expect(Number.isNaN(Date.parse(p.consentedAt ?? ''))).toBe(false)
    expect(here).toBe('/')
  })

  it('agreeing with the name left blank records no name', () => {
    renderConsent()
    fireEvent.click(screen.getByRole('button', { name: 'I agree to take part' }))
    const p = loadState().participant
    expect(p.research).toBe(true)
    expect(p.name).toBeUndefined()
  })

  it('"Use the app without taking part" records the refusal, drops a typed name, and opens the app', async () => {
    renderConsent()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ana Cruz' } })
    fireEvent.click(screen.getByRole('button', { name: 'Use the app without taking part' }))
    const p = loadState().participant
    expect(p.research).toBe(false)
    expect(p.name).toBeUndefined()
    expect(Number.isNaN(Date.parse(p.consentedAt ?? ''))).toBe(false)
    expect(here).toBe('/')
    // Home, not the consent screen again: declining still lets the student in.
    expect(await screen.findByRole('heading', { level: 1 })).not.toHaveTextContent('Before you start')
  })
})
