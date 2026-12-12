import { splitReferences } from '../utils/validation.js'
import { ApiError } from './ApiError.js'

// Fake backend for working before the real one is ready. (turn on with VITE_USE_MOCK_API=true in 
// .env.development)

const DELAY_MS = 600

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Very rough APA 7 reading, only good enough for demo data.
// Returns the same as the real backend, the client adds id and raw_text
function mockParseLine(line) {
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

  const year = yearMatch ? parseInt(yearMatch[1], 10) || null : null // (n.d.) has no year

  // The backend only checks these three
  const missing_fields = []
  if (authors.length === 0) missing_fields.push('author')
  if (!title) missing_fields.push('title')
  if (!doi) missing_fields.push('doi')

  return {
    author: authors,
    doi,
    is_complete: missing_fields.length === 0,
    missing_fields,
    publisher: publication || null,
    title,
    year,
  }
}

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

  const references = splitReferences(text).map((line) => mockParseLine(line))
  return {
    count: references.length,
    message: `Successfully parsed ${references.length} reference(s).`,
    references,
  }
}

// Fields the backend checks
const FIELDS = ['title', 'author', 'year', 'publisher', 'doi']

function isEmpty(value) {
  return Array.isArray(value) ? value.length === 0 : !value
}

// Fake result for one reference, same as the backend sends
function mockVerifyOne(ref, original) {
  const raw = original.raw_text || ''
  let status
  let retrieved = null

  if (raw.includes('MOCK_UNAVAILABLE') || (isEmpty(ref.title) && !ref.doi)) {
    status = 'unverified'
  } else if (raw.includes('MOCK_NOT_FOUND')) {
    status = 'not_found'
  } else if (raw.includes('MOCK_MISMATCH')) {
    status = 'mismatch'
    retrieved = { ...ref, year: Number(ref.year || 2000) + 1 }
  } else if (ref.doi) {
    status = 'verified'
    retrieved = { ...ref }
  } else {
    status = 'possible'
    retrieved = { ...ref, doi: '10.5555/mock.' + original.id }
  }

  const fields = {}
  const mismatches = []
  for (const field of FIELDS) {
    if (!retrieved || isEmpty(ref[field])) {
      fields[field] = null // Not compared
    } else {
      fields[field] = JSON.stringify(ref[field]) === JSON.stringify(retrieved[field])
      if (!fields[field]) mismatches.push(`${field} does not match`)
    }
  }

  const explanations = {
    verified: 'The submitted reference matches the retrieved metadata.',
    possible: 'A similar record was found, but not every detail could be confirmed.',
    mismatch: `The retrieved record conflicts with the submitted field(s): ${mismatches.join(', ')}.`,
    unverified: 'No external metadata verification was performed.',
    not_found:
      'No matching record was found in Crossref. This does not mean the reference is fabricated. It may not be indexed by Crossref.',
  }

  return {
    status,
    confidence: { verified: 1, possible: 0.7, mismatch: 0.3, unverified: 0, not_found: 0 }[status],
    mismatches,
    evidence: {},
    fields,
    source: { submitted: ref, retrieved },
    url: retrieved ? retrieved.doi : null,
    explanation: explanations[status],
  }
}

// Fake version of /api/v1/export, originals are only used to look for the MOCK_ words
// Put MOCK_VERIFY_ERROR in any reference to make the whole request fail.
export async function mockExportReferences(body, originals) {
  await wait(DELAY_MS * 2)

  if (originals.some((ref) => (ref.raw_text || '').includes('MOCK_VERIFY_ERROR'))) {
    throw new ApiError('server', 'The server ran into a problem. Please try again in a moment.', 500)
  }

  return {
    bibliography: '',
    count: body.references.length,
    references: body.references,
    verification: body.references.map((ref, index) => mockVerifyOne(ref, originals[index])),
  }
}
