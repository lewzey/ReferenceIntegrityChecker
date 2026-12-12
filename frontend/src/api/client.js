import { ApiError } from './ApiError.js'
import { mockParseReferences, mockExportReferences } from './mockApi.js'
import { splitReferences } from '../utils/validation.js'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''
const USE_MOCK = import.meta.env.VITE_USE_MOCK_API === 'true'
const PARSE_TIMEOUT_MS = 30000
const VERIFY_TIMEOUT_MS = 120000 // Many Crossref lookups, so allow longer

// Sends a POST request with JSON and returns the parsed JSON response
async function postJson(path, body, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError('timeout', 'The server took too long to respond. Please try again.')
    }
    throw new ApiError(
      'network',
      'Could not reach the server. Check your internet connection and try again.',
    )
  } finally {
    clearTimeout(timer)
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    data = null // Not JSON
  }

  if (!response.ok) {
    if (response.status >= 500) {
      throw new ApiError(
        'server',
        'The server ran into a problem. Please try again in a moment.',
        response.status,
      )
    }
    // 4xx: the backend explains what was wrong with the request
    const message =
      data && typeof data.error === 'string'
        ? data.error
        : 'The request was not accepted. Please check your references and try again.'
    throw new ApiError('request', message, response.status)
  }

  if (data === null) {
    throw new ApiError('bad-response', 'The server sent a response that could not be read.')
  }

  return data
}

// Sends the pasted text and returns { count, message, references: [...] }.
export async function parseReferences(text) {
  const data = USE_MOCK //will use mock is .env file has VITE_USE_MOCK_API=true
    ? await mockParseReferences(text)
    : await postJson('/api/v1/parse', { text }, PARSE_TIMEOUT_MS)

  if (!data || !Array.isArray(data.references)) {
    throw new ApiError('bad-response', 'The server sent a response that could not be read.')
  }

  const lines = splitReferences(text)
  const sameCount = lines.length === data.references.length

  // safely read the backend's references, and add some extra fields for the frontend
  const references = data.references.map((ref, index) => {
    const safe = ref && typeof ref === 'object' ? ref : {}
    return {
      ...safe,
      id: safe.id != null ? String(safe.id) : String(index + 1),
      // backend and frontend use different field names
      authors: safe.authors ?? safe.author ?? [],
      missing_fields: Array.isArray(safe.missing_fields)
        ? safe.missing_fields.map((field) => (field === 'author' ? 'authors' : field))
        : [],
      raw_text: safe.raw_text ?? (sameCount ? lines[index] : ''),
    }
  })
  return { ...data, references }
}

// Backend status names, just making sure they line up to frontend's 
const STATUS_NAMES = {
  verified: 'confirmed_match',
  possible: 'possible_match',
  mismatch: 'mismatch',
  not_found: 'not_located',
  // Wasn't looked up, not enough details
  unverified: 'verification_unavailable',
}

// Turns the backend's true / false / null into match / mismatch / not compared
function fieldResult(value) {
  if (value === true) return 'match'
  if (value === false) return 'mismatch'
  return 'not_compared'
}

// Shapes the backend's verification for one reference into a frontend result object
function toResult(verification, ref) {
  const v = verification && typeof verification === 'object' ? verification : {}
  const retrieved = v.source && v.source.retrieved
  const fields = {}
  for (const [name, value] of Object.entries(v.fields || {})) {
    fields[name === 'author' ? 'authors' : name] = fieldResult(value)
  }

  return {
    referenceId: ref.id,
    status: STATUS_NAMES[v.status] || 'verification_unavailable',
    flags: [],
    message: typeof v.explanation === 'string' ? v.explanation : '',
    mismatches: Array.isArray(v.mismatches) ? v.mismatches : [],
    confidence: typeof v.confidence === 'number' ? v.confidence : null,
    fields,
    retrieved: retrieved
      ? {
          authors: retrieved.author ?? [],
          title: retrieved.title ?? '',
          year: retrieved.year ?? null,
          publisher: retrieved.publisher ?? '',
          doi: retrieved.doi ?? '',
        }
      : null,
    source: retrieved && retrieved.doi
      ? { name: 'Crossref', url: `https://doi.org/${retrieved.doi}` }
      : null,
  }
}

// Sends the references to be checked and returns one result for each
export async function verifyReferences(references) {
  const body = {
    references: references.map((ref) => ({
      author: ref.authors ?? [],
      title: ref.title ?? '',
      doi: ref.doi ?? '',
      year: ref.year ?? null,
      publisher: ref.publisher ?? null,
    })),
    numbered: false,
  }

  const data = USE_MOCK
    ? await mockExportReferences(body, references)
    : await postJson('/api/v1/export', body, VERIFY_TIMEOUT_MS)

  if (
    !data ||
    !Array.isArray(data.verification) ||
    data.verification.length !== references.length
  ) {
    throw new ApiError('bad-response', 'The server sent a response that could not be read.')
  }
  return { results: data.verification.map((v, index) => toResult(v, references[index])) }
}
