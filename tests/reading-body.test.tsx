import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Block, ReadingItem } from '../src/lib/types'
import { BlockRenderer } from '../src/ui/blocks/BlockRenderer'
import { ReadingBody } from '../src/ui/player/ReadingBody'

/**
 * Task 4.2: the reading body (lessons.md section 3, design-system.md 7.8, 7.9, 9).
 * One diagram is registered here so the diagram block has something to draw; the
 * real registry ships empty.
 */
vi.mock('../src/content/diagrams', () => ({
  DIAGRAMS: { probe: () => <svg data-testid="probe" viewBox="0 0 10 10" /> },
}))

const reading = (over: Partial<ReadingItem> = {}): ReadingItem => ({
  kind: 'reading', id: 'r1', title: 'T', learn: [], blocks: [], summary: [], ...over,
})

describe('BlockRenderer: the reading block kinds', () => {
  it('renders a heading as a real h2', () => {
    render(<BlockRenderer moduleId="m1" blocks={[{ kind: 'heading', text: 'Ranges and the display' }]} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Ranges and the display' })).toBeInTheDocument()
  })

  it('renders a worked example: run-in title, given, numbered steps, result', () => {
    const b: Block = { kind: 'example', title: 'Is this resistor good?', given: 'Marked 1 kilohm.', steps: ['Five percent is 50.', 'Band is 950 to 1050.'], result: 'It is good.' }
    const { container } = render(<BlockRenderer moduleId="m1" blocks={[b]} />)
    const ex = container.querySelector('.example') as HTMLElement
    expect(ex).toBeTruthy()
    expect(ex.classList.contains('card')).toBe(true)
    const h = within(ex).getByRole('heading', { level: 3 })
    expect(h).toHaveTextContent('Worked example.')
    expect(h).toHaveTextContent('Is this resistor good?')
    expect(within(ex).getByText('Marked 1 kilohm.')).toBeInTheDocument()
    expect(within(ex).getAllByRole('listitem')).toHaveLength(2)
    expect(ex.querySelector('.result')).toHaveTextContent('Result.')
    expect(ex.querySelector('.result')).toHaveTextContent('It is good.')
  })

  it('renders terms as a definition list', () => {
    const b: Block = { kind: 'terms', items: [{ term: 'Tolerance', meaning: 'The allowed spread.' }, { term: 'Range', meaning: 'The span a dial position covers.' }] }
    const { container } = render(<BlockRenderer moduleId="m1" blocks={[b]} />)
    const dts = container.querySelectorAll('dl.terms dt')
    const dds = container.querySelectorAll('dl.terms dd')
    expect([...dts].map(d => d.textContent)).toEqual(['Tolerance', 'Range'])
    expect([...dds].map(d => d.textContent)).toEqual(['The allowed spread.', 'The span a dial position covers.'])
  })

  it('renders a steps title as an h3 above an ordered list', () => {
    const { container } = render(<BlockRenderer moduleId="m1" blocks={[{ kind: 'steps', title: 'Measure a resistor', items: ['One', 'Two'] }]} />)
    expect(screen.getByRole('heading', { level: 3, name: 'Measure a resistor' })).toBeInTheDocument()
    expect(container.querySelectorAll('ol.steps > li')).toHaveLength(2)
  })

  it('renders steps with no title and no heading', () => {
    render(<BlockRenderer moduleId="m1" blocks={[{ kind: 'steps', items: ['One'] }]} />)
    expect(screen.queryByRole('heading')).toBeNull()
  })

  it('renders a diagram from the registry with its alt and caption', () => {
    render(<BlockRenderer moduleId="m1" blocks={[{ kind: 'diagram', diagramId: 'probe', alt: 'Probes across a capacitor', caption: 'Probe placement' }]} />)
    expect(screen.getByTestId('probe')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Probes across a capacitor' })).toBeInTheDocument()
    expect(screen.getByText('Probe placement')).toBeInTheDocument()
  })

  it('draws nothing for a diagram id that is not registered, and does not throw', () => {
    const { container } = render(<BlockRenderer moduleId="m1" blocks={[{ kind: 'diagram', diagramId: 'nope', alt: 'x' }]} />)
    expect(container.querySelector('svg')).toBeNull()
    expect(container.innerHTML).toBe('')
  })

  it('gives the safety block role="note" and the label Safety, and the note block its own', () => {
    render(<BlockRenderer moduleId="m1" blocks={[{ kind: 'safety', md: 'Unplug it.' }, { kind: 'note', md: 'Parallel paths.' }]} />)
    const notes = screen.getAllByRole('note')
    expect(notes).toHaveLength(2)
    expect(notes[0]).toHaveAttribute('aria-label', 'Safety')
    expect(notes[0]).toHaveClass('callout--safety')
    expect(notes[0]).toHaveTextContent('Unplug it.')
    expect(notes[1]).toHaveClass('callout--note')
  })

  it('renders text and a table as before', () => {
    render(<BlockRenderer moduleId="m1" blocks={[{ kind: 'text', md: 'Plain words.' }, { kind: 'table', headers: ['Mode'], rows: [['Ohms']] }]} />)
    expect(screen.getByText('Plain words.')).toBeInTheDocument()
    expect(screen.getByText('Ohms')).toBeInTheDocument()
  })
})

describe('ReadingBody', () => {
  it('renders learn under "What you\'ll learn", the blocks, and summary under "Key points"', () => {
    const { container } = render(<ReadingBody moduleId="m1" reading={reading({
      learn: ['Match a mode', 'Pick a range'],
      blocks: [{ kind: 'text', md: 'Body words.' }, { kind: 'heading', text: 'A section' }],
      summary: ['Point one', 'Point two', 'Point three'],
    })} />)
    const learn = container.querySelector('.learn') as HTMLElement
    expect(within(learn).getByRole('heading', { level: 2, name: "What you'll learn" })).toBeInTheDocument()
    expect(within(learn).getAllByRole('listitem').map(li => li.textContent)).toEqual(['Match a mode', 'Pick a range'])
    expect(screen.getByText('Body words.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Key points' })).toBeInTheDocument()
    expect([...container.querySelectorAll('ul.summary li')].map(li => li.textContent)).toEqual(['Point one', 'Point two', 'Point three'])
  })

  it('puts learn before the blocks and key points after them', () => {
    const { container } = render(<ReadingBody moduleId="m1" reading={reading({
      learn: ['L'], blocks: [{ kind: 'text', md: 'Middle.' }], summary: ['S'],
    })} />)
    const text = container.textContent ?? ''
    expect(text.indexOf("What you'll learn")).toBeLessThan(text.indexOf('Middle.'))
    expect(text.indexOf('Middle.')).toBeLessThan(text.indexOf('Key points'))
  })

  it('shows no empty "What you\'ll learn" box and no empty "Key points" for a legacy lesson', () => {
    const { container } = render(<ReadingBody moduleId="m1" reading={reading({ blocks: [{ kind: 'text', md: 'Legacy.' }] })} />)
    expect(screen.getByText('Legacy.')).toBeInTheDocument()
    expect(container.querySelector('.learn')).toBeNull()
    expect(container.querySelector('.summary')).toBeNull()
    expect(screen.queryByText(/What you.ll learn/)).toBeNull()
    expect(screen.queryByText('Key points')).toBeNull()
  })

  it('headings are real h2s, never h1 (the item title is the only h1)', () => {
    render(<ReadingBody moduleId="m1" reading={reading({ learn: ['L'], blocks: [{ kind: 'heading', text: 'H' }], summary: ['S'] })} />)
    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(0)
    expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(["What you'll learn", 'H', 'Key points'])
  })
})
