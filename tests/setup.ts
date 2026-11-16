import '@testing-library/jest-dom/vitest'

// jsdom has no layout, and its window.scrollTo only reports "Not implemented". The player scrolls
// to the top on every item change; a test that cares replaces this with a spy.
window.scrollTo = (() => {}) as typeof window.scrollTo

beforeEach(() => {
  localStorage.clear()
})
