import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseReferences, verifyReferences } from './client.js'

// A fake server reply with a status code and a JSON body
function jsonResponse(status, body) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

// Put the real fetch and clock back after each test
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

// Testing a successful reply
describe('parseReferences success', () => {
  it('posts the text to /api/v1/parse and returns the data', async () => {
    const fetchMock = vi.fn(() => jsonResponse(200, { references: [{ id: '1' }] }))
    vi.stubGlobal('fetch', fetchMock)

    const data = await parseReferences('some text')

    expect(data.references).toEqual([{ id: '1' }])
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/v1/parse')
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ text: 'some text' })
  })

  it('numbers references that come back without an id', async () => {
    const reply = {
      count: 2,
      message: 'Successfully parsed 2 reference(s).',
      references: [{ title: 'A', year: 2003 }, { title: 'B', year: 2020 }],
    }
    vi.stubGlobal('fetch', () => jsonResponse(200, reply))

    const data = await parseReferences('some text')

    expect(data.references).toEqual([
      { id: '1', title: 'A', year: 2003 },
      { id: '2', title: 'B', year: 2020 },
    ])
    expect(data.count).toBe(2)
  })
})

// Testing every way the request can go wrong
describe('parseReferences errors', () => {
  it('uses the backend message for a 400 error', async () => {
    vi.stubGlobal('fetch', () => jsonResponse(400, { error: 'Too many references.' }))

    await expect(parseReferences('x')).rejects.toMatchObject({
      kind: 'request',
      status: 400,
      message: 'Too many references.',
    })
  })

  it('gives a general message for a 500 error and hides server details', async () => {
    vi.stubGlobal('fetch', () => jsonResponse(500, { error: 'Traceback: secret details' }))

    await expect(parseReferences('x')).rejects.toMatchObject({
      kind: 'server',
      message: 'The server ran into a problem. Please try again in a moment.',
    })
  })

  it('reports a network error when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))

    await expect(parseReferences('x')).rejects.toMatchObject({ kind: 'network' })
  })

  it('reports a bad response when the reply is not JSON', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('<html>oops</html>', { status: 200 })))

    await expect(parseReferences('x')).rejects.toMatchObject({ kind: 'bad-response' })
  })

  it('reports a bad response when references is missing', async () => {
    vi.stubGlobal('fetch', () => jsonResponse(200, { something: 'else' }))

    await expect(parseReferences('x')).rejects.toMatchObject({ kind: 'bad-response' })
  })

  it('times out if the server never answers', async () => {
    vi.useFakeTimers()
    // A fetch that only ends when it is cancelled
    vi.stubGlobal(
      'fetch',
      (url, { signal }) =>
        new Promise((resolve, reject) => {
          signal.addEventListener('abort', () =>
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
          )
        }),
    )

    const promise = parseReferences('x')
    const check = expect(promise).rejects.toMatchObject({ kind: 'timeout' })
    await vi.advanceTimersByTimeAsync(30000)
    await check
  })
})

describe('verifyReferences', () => {
  it('posts the references to /api/v1/verify and returns the results', async () => {
    const fetchMock = vi.fn(() => jsonResponse(200, { results: [{ referenceId: '1' }] }))
    vi.stubGlobal('fetch', fetchMock)

    const data = await verifyReferences([{ id: '1', title: 'T' }])

    expect(data.results).toEqual([{ referenceId: '1' }])
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/verify')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      references: [{ id: '1', title: 'T' }],
    })
  })

  it('reports a bad response when results is missing', async () => {
    vi.stubGlobal('fetch', () => jsonResponse(200, { references: [] }))

    await expect(verifyReferences([])).rejects.toMatchObject({ kind: 'bad-response' })
  })
})
