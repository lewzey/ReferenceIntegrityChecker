import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SubmissionPage from './SubmissionPage.jsx'
import { parseReferences, verifyReferences } from '../api/client.js'
import { ApiError } from '../api/ApiError.js'
import exampleBibliography from '../data/exampleBibliography.js'

vi.mock('../api/client.js', () => ({
  parseReferences: vi.fn(),
  verifyReferences: vi.fn(),
}))

const REFERENCE =
  'Hutcheon, L. (2003). Rhetoric and competition: Academic agonistics. Common Knowledge, 9(1), 42–49.'

// What the fake server sends back for REFERENCE (same shape as the real parser, plus the id from client.js)
const PARSED = [
  {
    id: '1',
    authors: ['Hutcheon, L.'],
    doi: '',
    is_complete: false,
    missing_fields: ['doi'],
    publisher: 'Common Knowledge',
    raw_text: REFERENCE,
    title: 'Rhetoric and competition: Academic agonistics',
    year: 2003,
  },
]

// What the fake server sends back after checking PARSED
const RESULTS = [{ referenceId: '1', status: 'confirmed_match', flags: [] }]

// All tests start the same, this helps with avoiding repetition in the code!
function setup(props = {}) {
  const user = userEvent.setup()
  render(<SubmissionPage onVerified={vi.fn()} {...props} />)
  const box = screen.getByLabelText('Reference list (APA 7)')
  return { user, box }
}

// Pastes REFERENCE and waits for the preview, for tests that start from there
async function goToPreview(user, box) {
  parseReferences.mockResolvedValue({ references: PARSED })
  await user.click(box)
  await user.paste(REFERENCE)
  await user.click(screen.getByRole('button', { name: 'Check references' }))
  await screen.findByRole('heading', { name: '1 reference found' })
}

// A reply we can send later, to look at the page while it is still loading
function deferred() {
  let resolve
  const promise = new Promise((r) => {
    resolve = r
  })
  return { promise, resolve }
}

// Clears the mock call history before each test
beforeEach(() => {
  vi.clearAllMocks()
})

// Testing the text that goes in the box
describe('SubmissionPage input', () => {
  it('shows an error and does not send anything when the box is empty', async () => {
    const { user, box } = setup()

    await user.click(screen.getByRole('button', { name: 'Check references' }))

    expect(screen.getByText('Please paste at least one reference.')).toBeInTheDocument()
    expect(box).toHaveAttribute('aria-invalid', 'true')
    expect(box).toHaveFocus()
    expect(parseReferences).not.toHaveBeenCalled()
  })

  it('shows an error when the character limit is exceeded', async () => {
    const { user, box } = setup()
    const longText = 'a'.repeat(50001)

    await user.click(box)
    await user.paste(longText)
    await user.click(screen.getByRole('button', { name: 'Check references' }))

    expect(screen.getByText('Your reference list is 50,001 characters long. The limit is 50,000. Please split it into smaller parts.')).toBeInTheDocument()
    expect(box).toHaveAttribute('aria-invalid', 'true')
    expect(box).toHaveFocus()
    expect(parseReferences).not.toHaveBeenCalled()
  })

  it('warns about a reference with no year but still sends it', async () => {
    parseReferences.mockResolvedValue({ references: PARSED })
    const { user, box } = setup()
    const noYear = 'Hutcheon, L. Rhetoric and competition: Academic agonistics. Common Knowledge.'

    await user.click(box)
    await user.paste(noYear)
    await user.click(screen.getByRole('button', { name: 'Check references' }))

    expect(parseReferences).toHaveBeenCalledWith(noYear)
    expect(await screen.findByText(/Reference 1 has no valid year in brackets/)).toBeInTheDocument()
  })
})

//Testing how the parse request goes
describe('SubmissionPage parse request', () => {
  it('sends valid text to the server and shows the preview', async () => {
    parseReferences.mockResolvedValue({ references: PARSED })
    const { user, box } = setup()

    await user.click(box)
    await user.paste(REFERENCE)
    await user.click(screen.getByRole('button', { name: 'Check references' }))

    expect(parseReferences).toHaveBeenCalledWith(REFERENCE)
    const heading = await screen.findByRole('heading', { name: '1 reference found' })
    expect(heading).toHaveFocus()
    expect(screen.getByText('Rhetoric and competition: Academic agonistics')).toBeInTheDocument()
  })

  it('shows an error and keeps the text when the request fails', async () => {
    parseReferences.mockRejectedValue(new ApiError('network', 'Could not reach the server.'))
    const { user, box } = setup()

    await user.click(box)
    await user.paste(REFERENCE)
    await user.click(screen.getByRole('button', { name: 'Check references' }))

    expect(await screen.findByText('Could not reach the server.')).toBeInTheDocument()
    expect(screen.getByText('Your references could not be read')).toBeInTheDocument()
    expect(box).toHaveValue(REFERENCE)
    expect(screen.queryByRole('heading', { name: '1 reference found' })).not.toBeInTheDocument()
  })

  it('disables the button while waiting and only sends once', async () => {
    const pending = deferred()
    parseReferences.mockReturnValue(pending.promise)
    const { user, box } = setup()

    await user.click(box)
    await user.paste(REFERENCE)
    await user.click(screen.getByRole('button', { name: 'Check references' }))

    const busy = screen.getByRole('button', { name: 'Reading references…' })
    expect(busy).toBeDisabled()
    await user.click(busy)
    expect(parseReferences).toHaveBeenCalledTimes(1)

    pending.resolve({ references: PARSED })
    expect(await screen.findByRole('heading', { name: '1 reference found' })).toBeInTheDocument()
  })
})

//Testing user's other actions
describe('SubmissionPage other actions', () => {
  it('clears the error once the user starts typing', async () => {
    const { user, box } = setup()

    await user.click(screen.getByRole('button', { name: 'Check references' }))
    await user.type(box, 'S')

    expect(screen.queryByText('Please paste at least one reference.')).not.toBeInTheDocument()
    expect(box).not.toHaveAttribute('aria-invalid')
  })

  it('Load example fills the box and updates the counter', async () => {
    const { user, box } = setup()

    await user.click(screen.getByRole('button', { name: 'Load example' }))

    expect(box).toHaveValue(exampleBibliography)
    expect(screen.getByText(/3 of 100 references/)).toBeInTheDocument()
  })

  it('Clear empties the box', async () => {
    const { user, box } = setup()

    await user.click(box)
    await user.paste(REFERENCE)
    await user.click(screen.getByRole('button', { name: 'Clear' }))

    expect(box).toHaveValue('')
  })

  it('Clear is disabled when the box is already empty', () => {
    setup()

    expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled()
  })

  it('Edit references goes back with the text kept and the box focused', async () => {
    const { user, box } = setup()
    await goToPreview(user, box)

    await user.click(screen.getByRole('button', { name: 'Edit references' }))

    // The box is shown again as a new element, so find it again
    const newBox = screen.getByLabelText('Reference list (APA 7)')
    expect(newBox).toHaveValue(REFERENCE)
    expect(newBox).toHaveFocus()
  })
})

//Testing the verify request
describe('SubmissionPage verify request', () => {
  it('passes the references and results on when verification succeeds', async () => {
    verifyReferences.mockResolvedValue({ results: RESULTS })
    const onVerified = vi.fn()
    const { user, box } = setup({ onVerified })
    await goToPreview(user, box)

    await user.click(screen.getByRole('button', { name: 'Check against Crossref' }))

    expect(verifyReferences).toHaveBeenCalledWith(PARSED)
    await vi.waitFor(() =>
      expect(onVerified).toHaveBeenCalledWith({ references: PARSED, results: RESULTS }),
    )
  })

  it('shows an error and lets the user retry when verification fails', async () => {
    verifyReferences.mockRejectedValue(new ApiError('server', 'The server ran into a problem.'))
    const { user, box } = setup()
    await goToPreview(user, box)

    await user.click(screen.getByRole('button', { name: 'Check against Crossref' }))

    expect(await screen.findByText(/The server ran into a problem\./)).toBeInTheDocument()
    expect(screen.getByText('Your references could not be checked')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Check against Crossref' })).toBeEnabled()
  })

  it('disables both buttons while checking and only sends once', async () => {
    const pending = deferred()
    verifyReferences.mockReturnValue(pending.promise)
    const { user, box } = setup()
    await goToPreview(user, box)

    await user.click(screen.getByRole('button', { name: 'Check against Crossref' }))

    const busy = screen.getByRole('button', { name: 'Checking with Crossref…' })
    expect(busy).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Edit references' })).toBeDisabled()
    await user.click(busy)
    expect(verifyReferences).toHaveBeenCalledTimes(1)

    pending.resolve({ results: RESULTS })
    expect(await screen.findByRole('button', { name: 'Check against Crossref' })).toBeEnabled()
  })
})

// A refresh throws away React state; cleanup() + render() does the same in a test
describe('SubmissionPage after a refresh', () => {
  function refresh() {
    cleanup()
    render(<SubmissionPage onVerified={vi.fn()} />)
  }

  it('keeps the pasted text', async () => {
    const { user, box } = setup()
    await user.click(box)
    await user.paste(REFERENCE)

    refresh()

    expect(screen.getByLabelText('Reference list (APA 7)')).toHaveValue(REFERENCE)
  })

  it('stays on the preview without reading the references again', async () => {
    const { user, box } = setup()
    await goToPreview(user, box)
    parseReferences.mockClear()

    refresh()

    expect(screen.getByRole('heading', { name: '1 reference found' })).toBeInTheDocument()
    expect(parseReferences).not.toHaveBeenCalled()
  })
})
