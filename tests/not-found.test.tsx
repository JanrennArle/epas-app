import { render, screen } from '@testing-library/react'
import { MemoryRouter, useRoutes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../src/App'
import { setConsent } from '../src/lib/store'

/**
 * Task 5.5: every address that resolves to nothing shows the one shared not-found card
 * (src/ui/NotFound.tsx): the catch-all route, an unknown module page and an unknown lab.
 * The old catch-all said "Not built yet", which is false for a mistyped address.
 */

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

function AppRoutes() { return useRoutes(routes) }

function renderAt(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
}

describe('the not-found card', () => {
  beforeEach(() => {
    localStorage.clear()
    setConsent(undefined, false)
  })

  it('the catch-all route shows it, with a link home, and never says "Not built yet"', () => {
    renderAt('/no/such/place')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Not found')
    expect(screen.getByText('There is nothing at this address.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
    expect(screen.queryByText(/Not built yet|coming in a later version/)).not.toBeInTheDocument()
  })

  it('an unknown module page shows it, as a card inside the page frame', () => {
    const { container } = renderAt('/m/zz')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Not found')
    expect(container.querySelector('.page .card')).not.toBeNull()
  })

  it('an unknown lab shows it, with a link back to the Labs', () => {
    const { container } = renderAt('/labs/nope')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Not found')
    expect(screen.getByText('There is no lab by that name.')).toBeInTheDocument()
    const back = container.querySelector('.page .card a')
    expect(back).toHaveTextContent('Labs')
    expect(back).toHaveAttribute('href', '/labs')
    expect(container.querySelector('.page .card')).not.toBeNull()
  })
})
