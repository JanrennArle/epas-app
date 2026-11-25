import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useRoutes } from 'react-router'
import TaskSheet from '../src/routes/TaskSheet'
import { routes } from '../src/App'
import { TASKS } from '../src/content/tasks'
import { itemsDone, loadState, setConsent, setTaskProgress } from '../src/lib/store'

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

/**
 * The one UI suite on this project, and it earns its place: the defect it
 * guards has now shipped twice. React Router keeps a component mounted when
 * only the params change, so a route that seeds state from its param in a
 * `useState` initialiser shows the previous record and then writes it back
 * under the new id. That shipped on the assessment route in plan 6 and again
 * on this route in plan 8, fixed both times with a keyed inner component, and
 * nothing in the test suite noticed either time.
 *
 * Rendered through a real router rather than by calling the component,
 * because reusing-on-param-change is the router's own behaviour and a direct
 * render would not reproduce it. The move runs through a button inside the
 * tree, which is the same client-side transition a student makes.
 */
function Go({ to }: { to: string }) {
  const navigate = useNavigate()
  return <button onClick={() => navigate(`/tasks/${to}`)}>go to {to}</button>
}

function openSheet(startAt: string, goTo: string[] = []) {
  return render(
    <MemoryRouter initialEntries={[`/tasks/${startAt}`]}>
      <Routes>
        <Route path="/tasks/:taskId" element={
          <>
            <TaskSheet />
            {goTo.map(id => <Go key={id} to={id} />)}
          </>
        } />
      </Routes>
    </MemoryRouter>,
  )
}

function go(to: string) {
  fireEvent.click(screen.getByRole('button', { name: `go to ${to}` }))
}

function ticked() {
  return screen.getAllByRole('checkbox').filter(b => (b as HTMLInputElement).checked)
}

const [t1, t2] = TASKS

describe('the task sheet route', () => {
  beforeEach(() => {
    vi.useRealTimers()
    localStorage.clear()
    setConsent(undefined, true)
  })

  afterEach(() => vi.useRealTimers())

  it('shows a clean sheet when the student moves to the next task', () => {
    if (!t1 || !t2) throw new Error('needs two tasks')
    openSheet(t1.id, [t2.id])

    fireEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement)
    expect(ticked()).toHaveLength(1)

    go(t2.id)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(t2.title)
    expect(ticked()).toHaveLength(0)
    expect(screen.getByRole('textbox')).toHaveValue('')
  })

  // The clock has to run past the debounce on the far side of the move. The
  // first version of this test did not, and passed with the key removed: the
  // second sheet was carrying the first one's tick on screen and the write
  // that would have recorded it under t2 had simply not fired yet.
  it("does not write the first task's ticks under the second task", () => {
    if (!t1 || !t2) throw new Error('needs two tasks')
    vi.useFakeTimers()
    openSheet(t1.id, [t2.id])
    fireEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement)

    go(t2.id)
    act(() => { vi.advanceTimersByTime(5000) })

    expect(loadState().tasks?.[t1.id]?.checked).toEqual([0])
    expect(loadState().tasks?.[t2.id]).toBeUndefined()
  })

  // The unmount flush, which had no test at all: deleting the whole effect,
  // or only its `touched` guard, left the suite green. It exists because
  // typed text is debounced, and the back button, a closed tab and the phone
  // backgrounding the app all leave without a focus change first.
  it('keeps a note typed in the moment before the student leaves', () => {
    if (!t1) throw new Error('needs a task')
    vi.useFakeTimers()
    const { unmount } = openSheet(t1.id)

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'winding read 214 ohms' } })
    // Gone well inside the debounce, so only the flush can have saved this.
    act(() => { vi.advanceTimersByTime(100) })
    unmount()

    expect(loadState().tasks?.[t1.id]?.notes).toBe('winding read 214 ohms')
  })

  it('writes nothing on the way out of a sheet that was only read', () => {
    if (!t1) throw new Error('needs a task')
    vi.useFakeTimers()
    const { unmount } = openSheet(t1.id)
    act(() => { vi.advanceTimersByTime(100) })
    unmount()

    expect(loadState().tasks).toBeUndefined()
  })

  // A sheet the student only read is not work they did, and a record written
  // on sight would make every opened sheet look started in the class table.
  // The write this guards against is debounced, so the clock has to be run
  // past the debounce or the test passes on the timer never having fired.
  it('writes nothing when a sheet is opened and not touched', () => {
    if (!t1) throw new Error('needs a task')
    vi.useFakeTimers()
    openSheet(t1.id)
    act(() => { vi.advanceTimersByTime(5000) })
    expect(loadState().tasks).toBeUndefined()
  })

  it('writes nothing when a sheet with stored progress is opened and not touched', () => {
    if (!t1) throw new Error('needs a task')
    setTaskProgress(t1.id, { checked: [1], notes: 'from last lesson' })
    const before = loadState().tasks?.[t1.id]?.at
    vi.useFakeTimers()
    openSheet(t1.id)
    act(() => { vi.advanceTimersByTime(5000) })
    expect(loadState().tasks?.[t1.id]?.at).toBe(before)
    expect(loadState().tasks?.[t1.id]?.notes).toBe('from last lesson')
  })

  // The transition the review expected to throw "Rendered fewer hooks than
  // expected". It does not on React 19, verified by putting a hook back below
  // the early return and driving it in both jsdom and a browser, so this is a
  // behaviour guard rather than a crash guard: whatever React does with the
  // hook counts, the student gets the message and their tick is kept.
  it('survives moving from a real sheet to one that does not exist', () => {
    if (!t1) throw new Error('needs a task')
    openSheet(t1.id, ['no-such-task'])
    fireEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement)

    go('no-such-task')

    expect(screen.getByText('That task sheet does not exist.')).toBeInTheDocument()
    // Written by the toggle itself, not by the unmount flush, which has its
    // own test above. What this line adds is that the transition did not
    // take the record with it.
    expect(loadState().tasks?.[t1.id]?.checked).toEqual([0])
  })
})

/**
 * Task 4.6: the same sheet reached through the app's real route table, in the player
 * (`/m/<home>/task/<id>`) and standalone (`/tasks/<id>`). The player keeps one frame
 * mounted while the param changes, which is the shape of the defect this file exists
 * for, so every move here runs inside one mounted router.
 */
let goTo: (to: string) => void = () => {}
function AppRoutes() {
  useLocation()
  const navigate = useNavigate()
  goTo = to => navigate(to)
  return useRoutes(routes)
}

function renderApp(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
}

function navTo(to: string) {
  act(() => { goTo(to) })
}

/** The module a task lives in: the last of its `modules`. */
function home(id: string): string {
  const t = TASKS.find(x => x.id === id)
  if (!t) throw new Error(`no task ${id}`)
  return t.modules[t.modules.length - 1] as string
}

function doneButton() {
  return screen.queryByRole('button', { name: 'I have done this task' })
}

function ticks() {
  return screen.getAllByRole('checkbox').filter(b => (b as HTMLInputElement).checked)
}

describe('the bench task item, in the player and standalone (task 4.6)', () => {
  beforeEach(() => {
    vi.useRealTimers()
    localStorage.clear()
    setConsent(undefined, true)
  })

  afterEach(() => vi.useRealTimers())

  it('moving from one task to the next inside the player shows a clean sheet and writes nothing under the new id', () => {
    vi.useFakeTimers()
    renderApp(`/m/${home('t1')}/task/t1`)
    fireEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'first sheet note' } })

    navTo(`/m/${home('t2')}/task/t2`)
    act(() => { vi.advanceTimersByTime(5000) })

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(TASKS[1]!.title)
    expect(ticks()).toHaveLength(0)
    expect(screen.getByRole('textbox')).toHaveValue('')
    expect(loadState().tasks?.t1?.checked).toEqual([0])
    expect(loadState().tasks?.t1?.notes).toBe('first sheet note')
    expect(loadState().tasks?.t2).toBeUndefined()
  })

  it('the done mark of the sheet moved to is read for that sheet, not carried over', () => {
    renderApp(`/m/${home('t1')}/task/t1`)
    fireEvent.click(doneButton() as HTMLElement)
    expect(doneButton()).toBeNull()
    navTo(`/m/${home('t2')}/task/t2`)
    expect(doneButton()).not.toBeNull()
  })

  it('shows the sheet once: one h1, the brief with its source, a safety note and the rubric', () => {
    renderApp(`/m/${home('t1')}/task/t1`)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByText('From the Budget of Work')).toBeInTheDocument()
    expect(screen.getByText(TASKS[0]!.brief)).toBeInTheDocument()
    expect(screen.getAllByRole('note').some(n => n.className.includes('callout--safety'))).toBe(true)
    // Added (4.7): named "Safety", as the reading's safety callout is (design-system.md 7.9).
    expect(screen.getByRole('note', { name: 'Safety' })).toHaveClass('callout--safety')
    expect(screen.getByRole('table')).toBeInTheDocument()
    const kind = TASKS[0]!.kind === 'group' ? 'Group' : 'Individual'
    expect(within(screen.getByRole('article')).getByText(`Bench task • ${kind}`)).toBeInTheDocument()
  })

  it('ticks made in the player are on the standalone sheet, and the other way round', () => {
    const view = renderApp(`/m/${home('t1')}/task/t1`)
    fireEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement)
    fireEvent.click(screen.getAllByRole('checkbox')[1] as HTMLElement)
    view.unmount()

    renderApp('/tasks/t1')
    const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(boxes.slice(0, 3).map(b => b.checked)).toEqual([true, true, false])
    fireEvent.click(boxes[2] as HTMLElement)
    expect(loadState().tasks?.t1?.checked).toEqual([0, 1, 2])
  })

  it('"I have done this task" marks task/<id> under the home module from both routes, for every task', () => {
    for (const t of TASKS) {
      const h = home(t.id)
      for (const path of [`/m/${h}/task/${t.id}`, `/tasks/${t.id}`]) {
        localStorage.clear()
        setConsent(undefined, true)
        const view = renderApp(path)
        fireEvent.click(doneButton() as HTMLElement)
        expect(Object.keys(itemsDone(h))).toEqual([`task/${t.id}`])
        for (const other of t.modules.filter(m => m !== h)) expect(itemsDone(other)).toEqual({})
        view.unmount()
      }
    }
  })

  it('the mark touches nothing but itemsDone: no outcome, no attempt, no task record', () => {
    renderApp('/tasks/t1')
    fireEvent.click(doneButton() as HTMLElement)
    const s = loadState()
    expect(s.modules[home('t1')]?.completedOutcomes).toEqual([])
    expect(s.attempts).toEqual([])
    expect(s.tasks).toBeUndefined()
    expect(Object.keys(itemsDone(home('t1')))).toEqual(['task/t1'])
  })

  it('a task already marked opens as done and keeps its first time', () => {
    const view = renderApp('/tasks/t1')
    fireEvent.click(doneButton() as HTMLElement)
    const first = itemsDone(home('t1'))['task/t1']
    expect(first).toBeTruthy()
    expect(doneButton()).toBeNull()
    expect(screen.getByText('Marked as done')).toBeInTheDocument()
    view.unmount()

    renderApp(`/m/${home('t1')}/task/t1`)
    expect(screen.getByText('Marked as done')).toBeInTheDocument()
    expect(doneButton()).toBeNull()
    expect(itemsDone(home('t1'))['task/t1']).toBe(first)
  })

  it('the player outline row ticks after the button, without a reload', () => {
    renderApp(`/m/${home('t1')}/task/t1`)
    const nav = screen.getByRole('navigation', { name: 'Module outline' })
    const row = () => within(nav).getAllByRole('link')
      .find(a => a.getAttribute('href')?.endsWith('/task/t1')) as HTMLElement
    expect(row().textContent).not.toMatch(/Done/)
    fireEvent.click(doneButton() as HTMLElement)
    expect(row().textContent).toMatch(/Done/)
  })

  it('a sheet that was only read writes nothing, in the player and standalone', () => {
    vi.useFakeTimers()
    for (const path of [`/m/${home('t1')}/task/t1`, '/tasks/t1']) {
      const view = renderApp(path)
      act(() => { vi.advanceTimersByTime(5000) })
      view.unmount()
    }
    expect(loadState().tasks).toBeUndefined()
    expect(itemsDone(home('t1'))).toEqual({})
  })

  it('an unknown task shows the message on the standalone route and offers no mark', () => {
    renderApp('/tasks/nope')
    expect(screen.getByText('That task sheet does not exist.')).toBeInTheDocument()
    expect(doneButton()).toBeNull()
  })
})
