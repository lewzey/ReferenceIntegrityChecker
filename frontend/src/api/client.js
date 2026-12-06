import { ApiError } from './ApiError.js'
import { mockParseReferences } from './mockApi.js'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''
const USE_MOCK = import.meta.env.VITE_USE_MOCK_API === 'true'
const TIMEOUT_MS = 30000

async function postJson(path, body) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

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
    data = null // Not JSON, handled below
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

// Sends the pasted text and returns { references: [...] }.
export async function parseReferences(text) {
  const data = USE_MOCK ? await mockParseReferences(text) : await postJson('/api/parse', { text })

  if (!data || !Array.isArray(data.references)) {
    throw new ApiError('bad-response', 'The server sent a response that could not be read.')
  }
  return data
}
