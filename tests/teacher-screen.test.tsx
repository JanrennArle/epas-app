import { fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { MemoryRouter, useRoutes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../src/App'
import { toBundle, toCsv } from '../src/lib/export'
import { dataFile } from '../src/lib/progress'
import { loadState, setTeacherPin, teacherPin, type StoreV1 } from '../src/lib/store'
import { PIN_TOO_SHORT, PIN_WRONG } from '../src/lib/teacher'
import { downloadCsv } from '../src/ui/download'
import { AGREED, DECLINED, LEGACY, type ExportSnapshot } from './fixtures/characterise/export-store'

/**
 * Task 5.4: the Teacher screen through the app's real route table. The glue is
 * src/lib/teacher.ts and is held in tests/teacher.test.ts; this holds that the screen
 * calls it. Files are selected through the real file input and the saves are captured,
 * and the class table, codebook and rubric sheet must equal, byte for byte apart from
 * the byte order mark `downloadCsv` adds, what master wrote for the same three files
 * (tests/fixtures/characterise/export.json).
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

const master = JSON.parse(
  readFileSync(resolve(__dirname, 'fixtures/characterise/export.json'), 'utf8'),
) as ExportSnapshot

function AppRoutes() {
  return useRoutes(routes)
}
function renderTeacher() {
  return render(<MemoryRouter initialEntries={['/teacher']}><AppRoutes /></MemoryRouter>)
}

/** A selected file. jsdom's File has no `text()`, so it is given the one the browser has. */
function jsonFile(name: string, text: string): File {
  const f = new File([text], name, { type: 'application/json' })
  Object.defineProperty(f, 'text', { value: () => Promise.resolve(text) })
  return f
}

/** As the student's "Save my results for my teacher" writes it (downloadJson indents by 2). */
function handedIn(state: StoreV1, exportedAt: string): File {
  const f = dataFile(state, exportedAt)
  return jsonFile(f.name, JSON.stringify(f.bundle, null, 2))
}

/** The three fixture students, saved at the times export.json was captured with. */
function fixtureFiles(): File[] {
  return [AGREED, DECLINED, LEGACY].map((s, n) => handedIn(s, `2026-11-1${n + 1}T09:00:00.000Z`))
}

function unlock() {
  setTeacherPin('2468')
  renderTeacher()
  fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '2468' } })
  fireEvent.click(screen.getByRole('button', { name: 'Unlock' }))
}

async function select(files: File[]) {
  fireEvent.change(screen.getByLabelText('Files handed in'), { target: { files } })
  await screen.findByRole('table')
}

function saved(name: string) {
  const call = vi.mocked(downloadCsv).mock.calls.find(c => c[0] === name)
  expect(call, name).toBeTruthy()
  return call![1]
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(downloadCsv).mockClear()
})

describe('Teacher: the PIN', () => {
  it('on a device with no PIN asks for one, refuses three characters, and sets four', () => {
    renderTeacher()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Teacher tools')
    expect(screen.getByText(/Choose a PIN for this device/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Set this PIN' }))
    expect(screen.getByRole('alert').textContent).toBe(PIN_TOO_SHORT)
    expect(teacherPin()).toBeUndefined()
    fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '1234' } })
    fireEvent.click(screen.getByRole('button', { name: 'Set this PIN' }))
    expect(teacherPin()).toBe('1234')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Merge a class')
  })

  it('with a PIN set, refuses a wrong one and opens on the right one', () => {
    setTeacherPin('2468')
    renderTeacher()
    expect(screen.getByText('Enter the PIN set on this device.')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '1111' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }))
    expect(screen.getByRole('alert').textContent).toBe(PIN_WRONG)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Teacher tools')
    fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '2468' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Merge a class')
    expect(teacherPin()).toBe('2468')
  })

  it('has exactly one primary button while locked, and it is the one that unlocks', () => {
    renderTeacher()
    const main = document.querySelector('main')!
    const primary = main.querySelectorAll('.btn--primary, .plate--primary')
    expect(primary).toHaveLength(1)
    expect(primary[0]!.className).toContain('btn--primary')
    expect(primary[0]!.textContent).toBe('Set this PIN')
  })
})

describe('Teacher: merging a class', () => {
  it('saves the class table, the codebook and the rubric sheet exactly as master did for the same files', async () => {
    unlock()
    await select(fixtureFiles())
    fireEvent.click(screen.getByRole('button', { name: 'Save the class table' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save the codebook' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save the rubric scoring sheet' }))
    expect(toCsv(saved('epas-class.csv'))).toBe(master.classCsv)
    expect(toCsv(saved('epas-codebook.csv'))).toBe(master.codebookCsv)
    expect(toCsv(saved('epas-rubric-sheet.csv'))).toBe(master.rubricCsv)
    expect(toCsv(saved('epas-class.csv'))).not.toContain('EPAS-FIX3B4')
  })

  it('has exactly one primary button once open, and it is "Save the class table"', async () => {
    unlock()
    await select(fixtureFiles())
    const primary = document.querySelector('main')!.querySelectorAll('.btn--primary, .plate--primary')
    expect(primary).toHaveLength(1)
    expect(primary[0]!.textContent).toBe('Save the class table')
    expect(primary[0]!.className).toContain('btn--primary')
  })

  it('counts the class, and names the student left out on purpose in a caution callout, never red', async () => {
    unlock()
    await select(fixtureFiles())
    expect(screen.getByText('2 students will be in the table, from 3 files.')).toBeTruthy()
    const left = screen.getByText('Left out on purpose').closest('.callout')!
    expect(left.className).toContain('callout--caution')
    expect(left.textContent).toContain('EPAS-FIX3B4')
    expect(left.textContent).toContain('chose not to take part in the study')
    expect(left.textContent).not.toContain('EPAS-FIX2A3')
    const main = document.querySelector('main')!
    expect(main.querySelectorAll('.callout--safety')).toHaveLength(0)
    expect(main.innerHTML).not.toContain('--danger')
  })

  it('shows a table with one row per file saying whether it reaches the class table, in its own scrolling wrapper', async () => {
    unlock()
    await select([...fixtureFiles(), jsonFile('broken.json', '{not json')])
    const table = screen.getByRole('table')
    expect(table.closest('.table-wrap')).toBeTruthy()
    const rows = within(table).getAllByRole('row').slice(1).map(r =>
      within(r).getAllByRole('cell').map(c => c.textContent))
    expect(rows).toEqual([
      ['epas-EPAS-FIX2A3.json', 'EPAS-FIX2A3', 'Yes', 'Yes'],
      ['epas-EPAS-FIX3B4.json', 'EPAS-FIX3B4', 'No', 'No, left out'],
      ['epas-EPAS-FIX4C5.json', 'EPAS-FIX4C5', 'Yes', 'Yes'],
      ['broken.json', '', '', 'Could not be read'],
    ])
  })

  it('says when a student handed in twice, in a caution callout, and reports from the newer file', async () => {
    unlock()
    await select([handedIn(AGREED, '2026-11-11T09:00:00.000Z'), handedIn(AGREED, '2026-11-12T09:00:00.000Z')])
    const alert = screen.getByText(/appears in more than one file/).closest('.callout')!
    expect(alert.className).toContain('callout--caution')
    expect(alert.getAttribute('role')).toBe('alert')
    fireEvent.click(screen.getByRole('button', { name: 'Save the class table' }))
    const rows = saved('epas-class.csv')
    expect(rows).toHaveLength(2)
    expect(rows[1]![rows[0]!.indexOf('exported_at')]).toBe('2026-11-12T09:00:00.000Z')
    expect(rows[1]![rows[0]!.indexOf('files_from_student')]).toBe(2)
  })

  it('keeps the files of an earlier selection when more are selected, so a declined file is never dropped', async () => {
    unlock()
    await select([handedIn(DECLINED, '2026-11-12T09:00:00.000Z')])
    fireEvent.change(screen.getByLabelText('Files handed in'), { target: { files: [handedIn(AGREED, '2026-11-11T09:00:00.000Z')] } })
    await screen.findByText('1 student will be in the table, from 2 files.')
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: 'Save the class table' }))
    expect(saved('epas-class.csv').map(r => r[0])).toEqual(['participant_code', 'EPAS-FIX2A3'])
  })

  it('names a file that could not be read, with the reason', async () => {
    unlock()
    await select([jsonFile('broken.json', '{not json')])
    expect(screen.getByRole('heading', { name: 'Could not be read' })).toBeTruthy()
    expect(screen.getByText(/^broken\.json\. /)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Save the class table' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('"Start again" empties the screen', async () => {
    unlock()
    await select(fixtureFiles())
    fireEvent.click(screen.getByRole('button', { name: 'Start again' }))
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryByText(/will be in the table/)).toBeNull()
    expect((screen.getByRole('button', { name: 'Save the class table' }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('the declined student, end to end', () => {
  it('declines on the Consent screen, hands in, and is left out of the class table but kept on the marking grid', async () => {
    const consent = render(<MemoryRouter initialEntries={['/consent']}><AppRoutes /></MemoryRouter>)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ana Cruz' } })
    fireEvent.click(screen.getByRole('button', { name: 'Use the app without taking part' }))
    const declined = loadState()
    expect(declined.participant.research).toBe(false)
    consent.unmount()

    const file = dataFile(declined, '2026-11-20T09:00:00.000Z')
    expect(JSON.stringify(file.bundle)).not.toContain('Ana Cruz')
    unlock()
    await select([jsonFile(file.name, JSON.stringify(file.bundle, null, 2)), handedIn(AGREED, '2026-11-11T09:00:00.000Z')])
    const code = declined.participant.code
    expect(screen.getByText('Left out on purpose').closest('.callout')!.textContent).toContain(code)
    fireEvent.click(screen.getByRole('button', { name: 'Save the class table' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save the rubric scoring sheet' }))
    const table = saved('epas-class.csv')
    expect(table.map(r => r[0])).toEqual(['participant_code', 'EPAS-FIX2A3'])
    expect(JSON.stringify(table)).not.toContain(code)
    expect(JSON.stringify(saved('epas-rubric-sheet.csv'))).toContain(code)
    // The bundle the teacher read is the student's own whole store, nothing added.
    expect(file.bundle).toEqual(toBundle(declined, '2026-11-20T09:00:00.000Z'))
  })
})
