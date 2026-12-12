import { splitReferences } from '../utils/validation.js'
import { ApiError } from './ApiError.js'

// Fake backend for working before the real one is ready. (turn on with VITE_USE_MOCK_API=true in 
// .env.development)

const DELAY_MS = 600

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Very rough APA 7 reading, only good enough for demo data.
// Returns the same shape as the real parser (no id, the client adds it).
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

  const missing_fields = []
  if (authors.length === 0) missing_fields.push('authors')
  if (!title) missing_fields.push('title')
  if (!year) missing_fields.push('year')
  if (!publication) missing_fields.push('publisher')
  if (!doi) missing_fields.push('doi')

  return {
    authors,
    doi,
    is_complete: missing_fields.length === 0,
    missing_fields,
    publisher: publication,
    raw_text: line,
    title,
    year,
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

  const references = splitReferences(text).map((line) => mockParseLine(line))
  return {
    count: references.length,
    message: `Successfully parsed ${references.length} reference(s).`,
    references,
  }
}

const FIELDS = ['title', 'authors', 'year', 'publisher', 'doi']

function isEmpty(value) {
  return Array.isArray(value) ? value.length === 0 : !value
}

function normaliseTitle(title) {
  return (title || '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

// Pretends to look a reference up on Crossref.
// Put MOCK_NOT_FOUND, MOCK_MISMATCH or MOCK_UNAVAILABLE in a reference to test each status.
function mockVerifyOne(ref, allRefs) {
  const raw = ref.raw_text || ''
  let status
  let retrieved = null
  let message

  if (raw.includes('MOCK_UNAVAILABLE')) {
    status = 'verification_unavailable'
    message = 'Crossref could not be reached for this reference. Try again later.'
  } else if (raw.includes('MOCK_NOT_FOUND') || isEmpty(ref.title)) {
    status = 'not_located'
    message =
      'No confident match was found in Crossref. This does not mean the reference is fabricated. It may not be indexed by Crossref.'
  } else if (raw.includes('MOCK_MISMATCH')) {
    status = 'mismatch'
    retrieved = { ...ref, year: Number(ref.year || 2000) + 1 }
    message = 'A likely matching record was found, but some details differ.'
  } else if (ref.doi) {
    status = 'confirmed_match'
    retrieved = { ...ref }
    message = 'The DOI and details match a Crossref record.'
  } else {
    status = 'possible_match'
    retrieved = { ...ref, doi: '10.5555/mock.' + ref.id }
    message = 'A similar record was found by title search. Please review it.'
  }

  const fields = {}
  for (const field of FIELDS) {
    if (!retrieved) fields[field] = 'not_compared'
    else if (isEmpty(ref[field])) fields[field] = 'missing'
    else if (JSON.stringify(ref[field]) !== JSON.stringify(retrieved[field])) fields[field] = 'mismatch'
    else fields[field] = 'match'
  }

  const flags = []
  if (isEmpty(ref.title) || isEmpty(ref.year) || isEmpty(ref.authors)) flags.push('incomplete')
  const duplicate = allRefs.some(
    (other) =>
      other.id !== ref.id &&
      ((ref.doi && other.doi === ref.doi) ||
        (ref.title && normaliseTitle(other.title) === normaliseTitle(ref.title))),
  )
  if (duplicate) flags.push('possible_duplicate')

  let source = null
  if (retrieved) {
    source = {
      name: 'Crossref',
      url: `https://doi.org/${retrieved.doi}`,
    }
  }

  return {
    referenceId: ref.id,
    status,
    flags,
    retrieved: retrieved && {
      authors: retrieved.authors,
      title: retrieved.title,
      year: retrieved.year,
      publisher: retrieved.publisher,
      doi: retrieved.doi,
    },
    source,
    fields,
    message,
  }
}

// Put MOCK_VERIFY_ERROR in any reference to make the whole request fail.
export async function mockVerifyReferences(references) {
  await wait(DELAY_MS * 2)

  if (references.some((ref) => (ref.raw_text || '').includes('MOCK_VERIFY_ERROR'))) {
    throw new ApiError('server', 'The server ran into a problem. Please try again in a moment.', 500)
  }

  return { results: references.map((ref) => mockVerifyOne(ref, references)) }
}
