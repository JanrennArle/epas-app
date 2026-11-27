import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PcbLab } from '../src/interactives/pcb/PcbLab'
import { loadState } from '../src/lib/store'
import { AUTO_ROUTES } from '../src/pcb-auto/psu12'

/**
 * The auto route through the lab itself, because the rule that matters lives
 * in its Check button: a check of an auto-routed board is never recorded, so
 * the teaching file's shortcut can never stand in for a student's work.
 */

const pcbRecords = () => loadState().sims.filter(s => s.simId === 'pcb')

function openPsu12(autoRoutes = AUTO_ROUTES) {
  render(<PcbLab moduleId="labs" autoRoutes={autoRoutes} />)
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'psu12' } })
  fireEvent.click(screen.getByRole('button', { name: 'Route' }))
}

describe('the auto route in the lab', () => {
  it('a check of the auto-routed board passes, offers the PDF, and records nothing', () => {
    openPsu12()
    fireEvent.click(screen.getByRole('button', { name: 'Auto route' }))
    expect(screen.getByText(/Its check is not recorded/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(screen.getByText(/The board passed the check/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save PDF' })).toBeInTheDocument()
    expect(screen.getByText('This board was auto routed, so its check is not recorded.')).toBeInTheDocument()
    expect(pcbRecords()).toEqual([])
  })

  it('a check of the student own board is still recorded, with or without the auto route on offer', () => {
    openPsu12()
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(pcbRecords()).toHaveLength(1)
    expect(pcbRecords()[0]?.evidence.circuit).toBe('psu12')
  })

  it('Undo puts the student board back, and its check is recorded again', () => {
    openPsu12()
    fireEvent.click(screen.getByRole('button', { name: 'Auto route' }))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(pcbRecords()).toHaveLength(1)
    expect(pcbRecords()[0]?.evidence.passed).toBe(false)
  })

  it('the button is offered only for a circuit that has an auto route, and never without the prop', () => {
    render(<PcbLab moduleId="labs" autoRoutes={AUTO_ROUTES} />)
    fireEvent.click(screen.getByRole('button', { name: 'Route' }))
    expect(screen.queryByRole('button', { name: 'Auto route' })).toBeNull()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'psu' } })
    expect(screen.queryByRole('button', { name: 'Auto route' })).toBeNull()
  })

  it('the lab as the app mounts it, with no autoRoutes, has no Auto route', () => {
    openPsu12({})
    expect(screen.queryByRole('button', { name: 'Auto route' })).toBeNull()
  })
})
