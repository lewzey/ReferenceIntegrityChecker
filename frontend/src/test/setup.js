import '@testing-library/jest-dom/vitest' 
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Remove anything rendered by one test before the next starts
afterEach(() => {
  cleanup()
  sessionStorage.clear() // Saved page state MUST NOT leak into the next test
})
