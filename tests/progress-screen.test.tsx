import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useRoutes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../src/App'
import { MODULES } from '../src/content'
import { SURVEY } from '../src/content/survey'
import { csvHeader, csvRow, toBundle, type ExportBundle } from '../src/lib/export'
import { loadState, recordAttempt, setConsent, setSurvey } from '../src/lib/store'
import { downloadCsv, downloadJson } from '../src/ui/download'

/**
 * Task 5.2: the Progress screen through the app's real route table. The words are
 * decided in src/lib/progress.ts and held in tests/progress.test.ts; this holds what
 * only the screen can get wrong: the order of the page, one primary button, the two
 * saves writing exactly the files the engine names from the stored state, the
 * Evaluate card, and the quiet Teacher link.
 */

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

vi.mock('../src/ui/download', () => ({
  downloadJson: vi.fn(),
  downloadCsv: vi.fn(),
  downloadPdf: vi.fn(),
}))

function AppRoutes() {
  return useRoutes(routes)
}
function renderProgress() {
  return render(<MemoryRouter initialEntries={['/progress']}><AppRoutes /></MemoryRouter>)
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(downloadJson).mockClear()
  vi.mocked(downloadCsv).mockClear()
})

describe('Progress', () => {
  it('reads "Your progress", then the code card, Modules, the data file, Evaluate, and Teacher, in that order', () => {
    setConsent('Ana', true)
    renderProgress()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Your progress')
    const main = document.querySelector('main')!
    const text = main.textContent ?? ''
    const code = loadState().participant.code
    const at = (s: string) => {
      const n = text.indexOf(s)
      expect(n, s).toBeGreaterThan(-1)
      return n
    }
    const order = [at('Your progress'), at(code), at('Modules'), at('Your data file'), at('Evaluate the app'), at('Teacher')]
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })

  it('the card shows the student code in a measurement face, the name, and the consent answer as recorded', () => {
    setConsent('Ana', true)
    renderProgress()
    const card = screen.getByRole('group', { name: 'You' })
    const code = loadState().participant.code
    expect(card.querySelector('.code-inline')?.textContent).toBe(code)
    expect(card.textContent).toContain('Ana')
    expect(card.textContent).toContain('Taking part in the study')
  })

  it('a student who declined is shown as not taking part, with today\'s note above the save', () => {
    setConsent(undefined, false)
    renderProgress()
    expect(screen.getByRole('group', { name: 'You' }).textContent).toContain('Not taking part in the study')
    expect(screen.getByText(/You chose not to take part in the study/)).toBeTruthy()
  })

  it('an agreed student does not see the declined note', () => {
    setConsent('Ana', true)
    renderProgress()
    expect(screen.queryByText(/You chose not to take part in the study/)).toBeNull()
  })

  it('Modules: one numbered row per module, each a link to its module page, saying "Not started" on a fresh store', () => {
    setConsent(undefined, false)
    renderProgress()
    const block = screen.getByRole('region', { name: 'Modules' })
    const rows = within(block).getAllByRole('link')
    expect(rows.map(r => r.getAttribute('href'))).toEqual(MODULES.map(m => `/m/${m.id}`))
    for (const [i, r] of rows.entries()) {
      expect(r.textContent).toContain(`Module ${i + 1}`)
      expect(r.textContent).toContain('Not started')
      expect(r.textContent).toContain('Pre-test Not taken')
    }
  })

  it('a recorded pre-test shows on its row as Done', () => {
    setConsent(undefined, false)
    recordAttempt({ itemId: 'x', moduleId: 'm2', competency: 'C', correct: true, at: '2026-11-01T00:00:00.000Z', context: 'pretest', runId: 'r' })
    renderProgress()
    const rows = within(screen.getByRole('region', { name: 'Modules' })).getAllByRole('link')
    expect(rows[1]!.textContent).toContain('Pre-test Done')
    expect(rows[1]!.textContent).toContain('1 of ')
    expect(rows[0]!.textContent).toContain('Pre-test Not taken')
  })

  it('has exactly one primary button, and it is the save for the teacher', () => {
    setConsent(undefined, false)
    renderProgress()
    const primary = document.querySelectorAll('.btn--primary')
    expect(primary).toHaveLength(1)
    expect(primary[0]!.textContent).toBe('Save my results for my teacher')
  })

  it('"Save my results for my teacher" writes epas-<code>.json holding toBundle of the stored state', () => {
    setConsent('Ana', true)
    recordAttempt({ itemId: 'x', moduleId: 'm1', competency: 'C', correct: true, at: '2026-11-01T00:00:00.000Z', context: 'pretest', runId: 'r' })
    renderProgress()
    fireEvent.click(screen.getByRole('button', { name: 'Save my results for my teacher' }))
    expect(downloadJson).toHaveBeenCalledTimes(1)
    const [name, value] = vi.mocked(downloadJson).mock.calls[0]!
    const state = loadState()
    expect(name).toBe(`epas-${state.participant.code}.json`)
    const bundle = value as ExportBundle
    expect(bundle).toEqual(toBundle(state, bundle.exportedAt))
    expect(Number.isNaN(Date.parse(bundle.exportedAt))).toBe(false)
  })

  it('"Save a spreadsheet copy" writes epas-<code>.csv: the header and the student\'s one row', () => {
    setConsent(undefined, false)
    renderProgress()
    fireEvent.click(screen.getByRole('button', { name: 'Save a spreadsheet copy' }))
    expect(downloadCsv).toHaveBeenCalledTimes(1)
    const [name, rows] = vi.mocked(downloadCsv).mock.calls[0]!
    const state = loadState()
    expect(name).toBe(`epas-${state.participant.code}.csv`)
    const exportedAt = String(rows[1]![4])
    expect(rows).toEqual([csvHeader(), csvRow(state, { exportedAt, filesFromStudent: 1 })])
  })

  it('the survey note counts the answers when the survey is not finished', () => {
    setConsent(undefined, false)
    setSurvey({ [SURVEY[0]!.id]: 4 })
    renderProgress()
    expect(screen.getByText(/You have answered 1 of 20 statements/)).toBeTruthy()
  })

  it('Evaluate the app: a card with a secondary "Open the survey" to /evaluate, "Answered" only once complete', () => {
    setConsent(undefined, false)
    const { unmount } = renderProgress()
    let card = screen.getByRole('group', { name: 'Evaluate the app' })
    const open = within(card).getByRole('link', { name: 'Open the survey' })
    expect(open.getAttribute('href')).toBe('/evaluate')
    expect(open.className).toContain('btn--secondary')
    expect(card.textContent).not.toContain('Answered')
    unmount()

    setSurvey({ ...Object.fromEntries(SURVEY.map(i => [i.id, 4])), respondent: 'student' })
    renderProgress()
    card = screen.getByRole('group', { name: 'Evaluate the app' })
    expect(card.textContent).toContain('Answered')
    expect(screen.queryByText(/You have answered/)).toBeNull()
  })

  it('a quiet text link "Teacher" goes to /teacher', () => {
    setConsent(undefined, false)
    renderProgress()
    const link = screen.getByRole('link', { name: 'Teacher' })
    expect(link.getAttribute('href')).toBe('/teacher')
    expect(link.className).not.toMatch(/btn/)
  })
})
