import { splitReferences } from '../utils/validation.js'
import { ApiError } from './ApiError.js'

// Fake backend for working before the real one is ready. (turn on with VITE_USE_MOCK_API=true in 
// .env.development)

const DELAY_MS = 600

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Very rough APA 7 reading, only good enough for demo data.
function mockParseLine(line, index) {
  const yearMatch = line.match(/\(((1[6-9]|20)\d{2}[a-z]?|n\.d\.)[^)]*\)/i)
  const doiMatch = line.match(/10\.\d{4,9}\/[^\s]+/)

  const authorsText = yearMatch ? line.slice(0, yearMatch.index).trim() : ''
  const afterYear = yearMatch ? line.slice(yearMatch.index + yearMatch[0].length) : line
  const parts = afterYear.replace(/^\.\s*/, '').split('. ')

  const authors = authorsText
    ? authorsText
        .replace(/,?\s*&\s*/, ', ')
        .split(/(?<=\.),\s*/)
        .map((name) => name.trim().replace(/,$/, ''))
        .filter(Boolean)
    : []
  const title = parts[0] ? parts[0].trim() : ''
  const publication = parts[1] ? parts[1].replace(/^In\s+/, '').split(/[,(]/)[0].trim() : ''
  const doi = doiMatch ? doiMatch[0].replace(/\.$/, '') : ''

  const warnings = []
  if (!yearMatch) warnings.push('No year found.')
  if (authors.length === 0) warnings.push('No authors found.')
  if (!doi) warnings.push('No DOI found. The reference will be searched by title instead.')

  return {
    id: String(index + 1),
    raw: line,
    authors,
    title,
    year: yearMatch ? yearMatch[1] : '',
    publication,
    doi,
    warnings,
  }
}

// Type MOCK_NETWORK_ERROR or MOCK_SERVER_ERROR in the text to test error handling.
export async function mockParseReferences(text) {
  await wait(DELAY_MS)

  if (text.includes('MOCK_NETWORK_ERROR')) {
    throw new ApiError(
      'network',
      'Could not reach the server. Check your internet connection and try again.',
    )
  }
  if (text.includes('MOCK_SERVER_ERROR')) {
    throw new ApiError('server', 'The server ran into a problem. Please try again in a moment.', 500)
  }

  return { references: splitReferences(text).map(mockParseLine) }
}
