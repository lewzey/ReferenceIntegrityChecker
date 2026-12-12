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

  it('Home button returns to the main page with the user\'s work kept', async () => {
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
    expect(await screen.findByRole('heading', { name: 'Results' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Back to my references' }))
    await user.click(screen.getByRole('button', { name: /Home/ }))
    expect(screen.queryByRole('heading', { name: 'Results' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '1 reference found' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Home/ })).not.toBeInTheDocument()

    // Main page with the text box, and the pasted text is still there
    expect(screen.getByLabelText('Reference list (APA 7)')).toHaveValue(REFERENCE)
  })

  it('copies the reference list, including edits, from the results page', async () => {
    parseReferences.mockResolvedValue({
      references: [
        { id: '1', title: 'Deep learning', authors: ['LeCun, Y.'], year: 2015, raw_text: REFERENCE, missing_fields: [] },
      ],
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
    await screen.findByRole('heading', { name: 'Results' })

    // Before editing, the original text is copied
    await user.click(screen.getByRole('button', { name: 'Copy reference list' }))
    expect(await navigator.clipboard.readText()).toBe(REFERENCE)
    expect(screen.getByText('Reference list copied, including your edits.')).toBeInTheDocument()

    // After editing the new details should be copied
    await user.click(screen.getByRole('button', { name: 'Edit reference 1' }))
    await user.clear(screen.getByLabelText('Year'))
    await user.type(screen.getByLabelText('Year'), '2016')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await user.click(screen.getByRole('button', { name: 'Copy reference list' }))
    expect(await navigator.clipboard.readText()).toBe('LeCun, Y. (2016). Deep learning.')
  })

  it('tells the user when copying is blocked', async () => {
    parseReferences.mockResolvedValue({
      references: [{ id: '1', title: 'Deep learning', authors: ['LeCun, Y.'], year: 2015, missing_fields: [] }],
    })
    verifyReferences.mockResolvedValue({
      results: [{ referenceId: '1', status: 'confirmed_match', flags: [] }],
    })
    const user = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('blocked'))
    render(<App />)

    await user.click(screen.getByLabelText('Reference list (APA 7)'))
    await user.paste(REFERENCE)
    await user.click(screen.getByRole('button', { name: 'Check references' }))
    await user.click(await screen.findByRole('button', { name: 'Check against Crossref' }))
    await screen.findByRole('heading', { name: 'Results' })

    await user.click(screen.getByRole('button', { name: 'Copy reference list' }))
    expect(await screen.findByText(/Your browser blocked copying/)).toBeInTheDocument()
  })
})
