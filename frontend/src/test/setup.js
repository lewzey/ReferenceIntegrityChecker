import '@testing-library/jest-dom/vitest' // Adds checks like toBeDisabled() and toHaveFocus()
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Remove anything rendered by one test before the next starts
afterEach(() => {
  cleanup()
})
