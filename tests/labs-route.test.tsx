import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { LabFullScreen, LabsGallery } from '../src/routes/Labs'
import { LABS } from '../src/content/labs'

const seen: { moduleId: string; config: unknown }[] = []
vi.mock('../src/interactives/registry', () => ({
  getSim: (id: string) => id === 'nope'
    ? undefined
    : (props: { moduleId: string; config?: unknown }) => { seen.push({ moduleId: props.moduleId, config: props.config }); return <p>sim body</p> },
}))

function gallery() {
  return render(<MemoryRouter initialEntries={['/labs']}><Routes><Route path="/labs" element={<LabsGallery />} /></Routes></MemoryRouter>)
}

describe('the gallery', () => {
  it('shows every card once, under All', () => {
    gallery()
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')
    for (const lab of LABS) expect(screen.getAllByText(lab.title, { exact: true }).length, lab.id).toBeGreaterThan(0)
    expect(screen.getAllByRole('link').length).toBe(LABS.length)
  })

  it('a chip shows one kind and hides the others, and All brings them back', () => {
    gallery()
    fireEvent.click(screen.getByRole('button', { name: 'Fault finding' }))
    expect(screen.getByRole('button', { name: 'Fault finding' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('heading', { name: 'Activities' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Labs', level: 2 })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Fault finding', level: 2 })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(screen.getByRole('heading', { name: 'Activities' })).toBeInTheDocument()
  })

  it('links each card to its own lab and shows no done state or score', () => {
    gallery()
    const fan = LABS.find(l => l.id === 'fault-fan')!
    expect(screen.getByRole('link', { name: new RegExp(fan.title) })).toHaveAttribute('href', '/labs/fault-fan')
    expect(document.body.textContent).not.toMatch(/\bdone\b|\bscore\b|\d+\s*%/i)
  })
})

describe('a lab full screen', () => {
  function open(id: string) {
    return render(<MemoryRouter initialEntries={[`/labs/${id}`]}><Routes><Route path="/labs/:labId" element={<LabFullScreen />} /></Routes></MemoryRouter>)
  }

  it('runs the simulation inside the frame with moduleId labs and the card config', () => {
    seen.length = 0
    open('fault-fan')
    const frame = screen.getByRole('region', { name: /./ })
    expect(within(frame).getByText('sim body')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(LABS.find(l => l.id === 'fault-fan')!.title)
    expect(seen.at(-1)).toEqual({ moduleId: 'labs', config: LABS.find(l => l.id === 'fault-fan')!.config })
    expect(screen.getByRole('button', { name: 'Full screen' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Labs' })).toHaveAttribute('href', '/labs')
  })

  it('shows a not-found card with a way back for an unknown lab', () => {
    open('troubleshoot')
    expect(screen.getByText('There is no lab by that name.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Labs' })).toHaveAttribute('href', '/labs')
  })
})
