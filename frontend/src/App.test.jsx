import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App.jsx'
import { parseReferences, verifyReferences } from './api/client.js'

// Replace the real API client so no network requests are made
vi.mock('./api/client.js', () => ({
  parseReferences: vi.fn(),
  verifyReferences: vi.fn(),
}))

const REFERENCE = 'LeCun, Y. (2015). Deep learning. Nature, 521(7553), 436–444.'

// Checking if the entire process works from start to finish! 
describe('App workflow', () => {
  it('goes from pasted text to results and back without losing anything', async () => {
    parseReferences.mockResolvedValue({
      references: [{ id: '1', title: 'Deep learning', authors: ['LeCun, Y.'], year: 2015, missing_fields: [] }],
    })
    verifyReferences.mockResolvedValue({
      results: [{ referenceId: '1', status: 'confirmed_match', flags: [] }],
    })
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByLabelText('Reference list (APA 7)'))
    await user.paste(REFERENCE)
    await user.click(screen.getByRole('button', { name: 'Check references' }))
    await user.click(await screen.findByRole('button', { name: 'Check against Crossref' }))

    // Results page is shown and the submission page is hidden
    expect(await screen.findByRole('heading', { name: 'Results' })).toBeInTheDocument()
    expect(screen.getByText('Confirmed match')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '1 reference found' })).not.toBeInTheDocument()

    // Back shows the preview again, with nothing lost
    await user.click(screen.getByRole('button', { name: 'Back to my references' }))
    expect(screen.getByRole('heading', { name: '1 reference found' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Results' })).not.toBeInTheDocument()
  })
})
