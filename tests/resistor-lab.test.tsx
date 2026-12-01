import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { ResistorLab } from '../src/interactives/resistor/ResistorLab'
import { COLOURS } from '../src/lib/resistor'

const open = () => render(<ResistorLab moduleId="labs" />)
const btn = (name: string) => screen.getByRole('button', { name })
const bandButtons = () => screen.queryAllByRole('button', { name: /^Band \d/ })

describe('Resistor lab: Decode tab', () => {
  it('opens on Decode with the starting resistor read out and the cheat sheet showing', () => {
    open()
    expect(screen.getByText('3.9 kΩ')).toBeInTheDocument()
    expect(screen.getByText('3.9 kilohms')).toBeInTheDocument()
    expect(screen.getByText(/3\.705 kΩ to 4\.095 kΩ/)).toBeInTheDocument()
    expect(screen.getByText(/A standard value/)).toBeInTheDocument()
    const table = screen.getByRole('table')
    for (const row of COLOURS) expect(within(table).getByText(row.colour)).toBeInTheDocument()
  })

  it('changing a band re-reads the value, marks the swatch and renames the band', () => {
    open()
    fireEvent.click(btn('Band 3, red'))
    fireEvent.click(btn('orange'))
    expect(screen.getByText('39 kΩ')).toBeInTheDocument()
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
    expect(screen.getByText('3.9 kΩ')).toBeInTheDocument()
    fireEvent.click(btn('4 bands'))
    expect(bandButtons()).toHaveLength(4)
    expect(screen.getByText('3.9 kΩ')).toBeInTheDocument()

    fireEvent.click(btn('5 bands'))
    fireEvent.click(btn('Band 3, black'))
    fireEvent.click(btn('green'))
    expect(screen.getByText('3.95 kΩ')).toBeInTheDocument()
    fireEvent.click(btn('4 bands'))
    expect(screen.getByText('3.9 kΩ')).toBeInTheDocument()
    expect(btn('Band 3, red')).toBeInTheDocument()
  })

  it('keeps what a student set on Decode while another tab is open', () => {
    open()
    fireEvent.click(btn('Band 3, red'))
    fireEvent.click(btn('orange'))
    fireEvent.click(btn('Quiz'))
    expect(screen.queryByRole('button', { name: 'Band 3, orange' })).toBeNull()
    fireEvent.click(btn('Decode'))
    expect(screen.getByText('39 kΩ')).toBeInTheDocument()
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
    const banned = /lib\/store|recordSim|localStorage|sessionStorage|onEvent\(|--danger|\u2013|\u2014/
    for (const f of files) {
      const text = readFileSync(f, 'utf8')
      expect(banned.test(text), `${f} matches ${banned.exec(text)?.[0]}`).toBe(false)
    }
  })
})
