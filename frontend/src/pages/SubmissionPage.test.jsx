import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SubmissionPage from './SubmissionPage.jsx'
import { parseReferences, verifyReferences } from '../api/client.js'
import { ApiError } from '../api/ApiError.js'
import exampleBibliography from '../data/exampleBibliography.js'

// Replace the real API client so no network requests are made
vi.mock('../api/client.js', () => ({
  parseReferences: vi.fn(),
  verifyReferences: vi.fn(),
}))

// Same shape as the parser returns, plus the id that client.js adds
const PARSED = [
  {
    id: '1',
    authors: ['LeCun, Y.'],
    doi: '10.1038/nature14539',
    is_complete: true,
    missing_fields: [],
    publisher: 'Nature',
    raw_text: 'LeCun, Y. (2015). Deep learning. Nature.',
    title: 'Deep learning',
    year: 2015,
  },
  {
    id: '2',
    authors: ['Vaswani, A.'],
    doi: '',
    is_complete: false,
    missing_fields: ['publisher', 'doi'],
    publisher: '',
    raw_text: 'Vaswani, A. (2017). Attention is all you need.',
    title: 'Attention is all you need',
    year: 2017,
  },
]

const RESULTS = [
  { referenceId: '1', status: 'confirmed_match', flags: [] },
  { referenceId: '2', status: 'possible_match', flags: [] },
]

// A promise we can finish later, to look at the page while it is loading
function deferred() {
  let resolve
  const promise = new Promise((r) => {
    resolve = r
  })
  return { promise, resolve }
}

function setup(props = {}) {
  const user = userEvent.setup()
  render(<SubmissionPage onVerified={vi.fn()} {...props} />)
  return { user, box: screen.getByLabelText('Reference list (APA 7)') }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('SubmissionPage input', () => {
  it('shows an error and focuses the box when submitted empty', async () => {
    const { user, box } = setup()
    await user.click(screen.getByRole('button', { name: 'Check references' }))

    expect(screen.getByText('Please paste at least one reference.')).toBeInTheDocument()
    expect(box).toHaveFocus()
    expect(parseReferences).not.toHaveBeenCalled()
  })

  it('shows an error for oversized input and does not send it', async () => {
    const { user, box } = setup()
    await user.click(box)
    await user.paste('x'.repeat(50001))
    await user.click(screen.getByRole('button', { name: 'Check references' }))

    expect(screen.getByText(/The limit is 50,000/)).toBeInTheDocument()
    expect(parseReferences).not.toHaveBeenCalled()
  })

  it('clears the error once the user starts typing', async () => {
    const { user, box } = setup()
    await user.click(screen.getByRole('button', { name: 'Check references' }))
    await user.type(box, 'S')

    expect(screen.queryByText('Please paste at least one reference.')).not.toBeInTheDocument()
  })

  it('updates the live counter', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Load example' }))
    expect(screen.getByText(/3 of 100 references/)).toBeInTheDocument()
  })

  it('Clear empties the box and is disabled when already empty', async () => {
    const { user, box } = setup()
    const clear = screen.getByRole('button', { name: 'Clear' })
    expect(clear).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Load example' }))
    expect(box).toHaveValue(exampleBibliography)

    await user.click(clear)
    expect(box).toHaveValue('')
  })
})

describe('SubmissionPage parsing', () => {
  it('sends multiple references and shows the preview', async () => {
    parseReferences.mockResolvedValue({ references: PARSED })
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Load example' }))
    await user.click(screen.getByRole('button', { name: 'Check references' }))

    expect(parseReferences).toHaveBeenCalledWith(exampleBibliography)
    const heading = await screen.findByRole('heading', { name: '2 references found' })
    expect(heading).toHaveFocus()
    expect(screen.getByText('Deep learning')).toBeInTheDocument()
    expect(screen.getByText('Needs attention')).toBeInTheDocument()
    expect(screen.getByText('Missing: publication, DOI.')).toBeInTheDocument()
  })

  it('still sends references with a missing year, but warns', async () => {
    parseReferences.mockResolvedValue({ references: PARSED })
    const { user, box } = setup()

    await user.type(box, 'Smith no year here')
    await user.click(screen.getByRole('button', { name: 'Check references' }))

    expect(parseReferences).toHaveBeenCalled()
    expect(await screen.findByText(/Reference 1 has no year/)).toBeInTheDocument()
  })

  it('disables the buttons while parsing and only sends once', async () => {
    const pending = deferred()
    parseReferences.mockReturnValue(pending.promise)
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Load example' }))
    await user.click(screen.getByRole('button', { name: 'Check references' }))

    const busy = screen.getByRole('button', { name: 'Reading references…' })
    expect(busy).toBeDisabled()
    await user.click(busy)
    expect(parseReferences).toHaveBeenCalledTimes(1)

    pending.resolve({ references: PARSED })
    expect(await screen.findByRole('heading', { name: '2 references found' })).toBeInTheDocument()
  })

  it('shows a parsing error and keeps the text', async () => {
    parseReferences.mockRejectedValue(new ApiError('network', 'Could not reach the server.'))
    const { user, box } = setup()

    await user.click(screen.getByRole('button', { name: 'Load example' }))
    await user.click(screen.getByRole('button', { name: 'Check references' }))

    expect(await screen.findByText('Could not reach the server.')).toBeInTheDocument()
    expect(box).toHaveValue(exampleBibliography)
  })

  it('Edit references returns to the box with the text kept', async () => {
    parseReferences.mockResolvedValue({ references: PARSED })
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Load example' }))
    await user.click(screen.getByRole('button', { name: 'Check references' }))
    await user.click(await screen.findByRole('button', { name: 'Edit references' }))

    const box = screen.getByLabelText('Reference list (APA 7)')
    expect(box).toHaveValue(exampleBibliography)
    expect(box).toHaveFocus()
  })
})

describe('SubmissionPage verification', () => {
  async function goToPreview(user) {
    parseReferences.mockResolvedValue({ references: PARSED })
    await user.click(screen.getByRole('button', { name: 'Load example' }))
    await user.click(screen.getByRole('button', { name: 'Check references' }))
    return screen.findByRole('button', { name: 'Check against Crossref' })
  }

  it('sends the parsed references and passes the results on', async () => {
    verifyReferences.mockResolvedValue({ results: RESULTS })
    const onVerified = vi.fn()
    const { user } = setup({ onVerified })

    await user.click(await goToPreview(user))

    expect(verifyReferences).toHaveBeenCalledWith(PARSED)
    await vi.waitFor(() =>
      expect(onVerified).toHaveBeenCalledWith({ references: PARSED, results: RESULTS }),
    )
  })

  it('shows loading and blocks a second click while checking', async () => {
    const pending = deferred()
    verifyReferences.mockReturnValue(pending.promise)
    const { user } = setup()

    await user.click(await goToPreview(user))

    const busy = screen.getByRole('button', { name: 'Checking with Crossref…' })
    expect(busy).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Edit references' })).toBeDisabled()
    expect(screen.getByText(/Looking up 2 references on Crossref/)).toBeInTheDocument()
    await user.click(busy)
    expect(verifyReferences).toHaveBeenCalledTimes(1)

    pending.resolve({ results: RESULTS })
  })

  it('shows an error if verification fails and lets the user retry', async () => {
    verifyReferences.mockRejectedValueOnce(new ApiError('server', 'The server ran into a problem.'))
    const { user } = setup()

    const verify = await goToPreview(user)
    await user.click(verify)

    expect(await screen.findByText(/The server ran into a problem\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Check against Crossref' })).toBeEnabled()
  })
})
