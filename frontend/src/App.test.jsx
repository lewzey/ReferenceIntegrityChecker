import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App.jsx'
import { parseReferences, verifyReferences } from './api/client.js'

vi.mock('./api/client.js', () => ({
  parseReferences: vi.fn(),
  verifyReferences: vi.fn(),
}))

// Whole submission workflow: paste, parse, preview, verify, results, back.
describe('App workflow', () => {
  it('goes from pasted text to results and back without losing anything', async () => {
    parseReferences.mockResolvedValue({
      references: [{ id: '1', title: 'Deep learning', authors: ['LeCun, Y.'], missing_fields: [] }],
    })
    verifyReferences.mockResolvedValue({
      results: [{ referenceId: '1', status: 'confirmed_match', flags: [] }],
    })
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('Reference list (APA 7)'), 'LeCun, Y. (2015). Deep learning.')
    await user.click(screen.getByRole('button', { name: 'Check references' }))
    await user.click(await screen.findByRole('button', { name: 'Check against Crossref' }))

    expect(await screen.findByRole('heading', { name: 'Results' })).toBeInTheDocument()
    expect(screen.getByText('Confirmed match')).toBeInTheDocument()
    // The submission page is hidden while results show
    expect(screen.queryByRole('heading', { name: '1 reference found' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Back to my references' }))
    expect(screen.getByRole('heading', { name: '1 reference found' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Results' })).not.toBeInTheDocument()
  })
})
