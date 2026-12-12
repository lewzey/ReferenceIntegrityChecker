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

    expect(data.references[0].id).toBe('1')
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

    expect(data.references.map((ref) => ref.id)).toEqual(['1', '2'])
    expect(data.references[0]).toMatchObject({ title: 'A', year: 2003 })
    expect(data.count).toBe(2)
  })

  it('renames the backend author field to authors, including in missing_fields', async () => {
    const reply = {
      references: [{ author: ['LeCun, Y.'], title: 'Deep learning', missing_fields: ['author', 'doi'] }],
    }
    vi.stubGlobal('fetch', () => jsonResponse(200, reply))

    const data = await parseReferences('LeCun, Y. (2015). Deep learning.')

    expect(data.references[0].authors).toEqual(['LeCun, Y.'])
    expect(data.references[0].missing_fields).toEqual(['authors', 'doi'])
  })

  it('fills in the original text from our own split when the counts agree', async () => {
    const reply = { references: [{ title: 'A' }, { title: 'B' }] }
    vi.stubGlobal('fetch', () => jsonResponse(200, reply))

    const data = await parseReferences('First line\nSecond line')

    expect(data.references.map((ref) => ref.raw_text)).toEqual(['First line', 'Second line'])
  })

  it('leaves the original text empty when the counts differ', async () => {
    const reply = { references: [{ title: 'A' }] }
    vi.stubGlobal('fetch', () => jsonResponse(200, reply))

    const data = await parseReferences('First line\nSecond line')

    expect(data.references[0].raw_text).toBe('')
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

// One verification as the backend sends it
function backendVerification(status, extra = {}) {
  return {
    status,
    confidence: 0.9,
    mismatches: [],
    evidence: {},
    fields: {},
    source: { submitted: {}, retrieved: null },
    url: null,
    explanation: 'Explanation from the backend.',
    ...extra,
  }
}

describe('verifyReferences', () => {
  it('posts the references to /api/v1/export with the backend field names', async () => {
    const fetchMock = vi.fn(() =>
      jsonResponse(200, { verification: [backendVerification('verified')] }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await verifyReferences([
      { id: '1', authors: ['A, B.'], title: 'T', year: 2020, publisher: 'P', doi: '10.1/x' },
    ])

    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/export')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      references: [{ author: ['A, B.'], title: 'T', doi: '10.1/x', year: 2020, publisher: 'P' }],
      numbered: false,
    })
  })

  it('matches each result to its reference by order and renames the statuses', async () => {
    const reply = {
      verification: [
        backendVerification('verified'),
        backendVerification('possible'),
        backendVerification('mismatch', { mismatches: ['Publication year does not match'] }),
        backendVerification('unverified'),
        backendVerification('not_found'),
      ],
    }
    vi.stubGlobal('fetch', () => jsonResponse(200, reply))

    const data = await verifyReferences([{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }, { id: '5' }])

    expect(data.results.map((r) => [r.referenceId, r.status])).toEqual([
      ['1', 'confirmed_match'],
      ['2', 'possible_match'],
      ['3', 'mismatch'],
      ['4', 'verification_unavailable'],
      ['5', 'not_located'],
    ])
    expect(data.results[0].message).toBe('Explanation from the backend.')
    expect(data.results[2].mismatches).toEqual(['Publication year does not match'])
  })

  it('turns the Crossref record and field checks into the results page shape', async () => {
    const reply = {
      verification: [
        backendVerification('mismatch', {
          fields: { title: true, authors: false, year: null },
          source: {
            submitted: {},
            retrieved: { author: ['C, D.'], title: 'T', year: 2019, publisher: 'P', doi: '10.1/x' },
          },
        }),
      ],
    }
    vi.stubGlobal('fetch', () => jsonResponse(200, reply))

    const [result] = (await verifyReferences([{ id: '1' }])).results

    expect(result.fields).toEqual({ title: 'match', authors: 'mismatch', year: 'not_compared' })
    expect(result.retrieved).toEqual({
      authors: ['C, D.'],
      title: 'T',
      year: 2019,
      publisher: 'P',
      doi: '10.1/x',
    })
    expect(result.source).toEqual({ name: 'Crossref', url: 'https://doi.org/10.1/x' })
  })

  it('reports a bad response when verification is missing', async () => {
    vi.stubGlobal('fetch', () => jsonResponse(200, { references: [] }))

    await expect(verifyReferences([])).rejects.toMatchObject({ kind: 'bad-response' })
  })

  it('reports a bad response when there is not one result per reference', async () => {
    vi.stubGlobal('fetch', () =>
      jsonResponse(200, { verification: [backendVerification('verified')] }),
    )

    await expect(verifyReferences([{ id: '1' }, { id: '2' }])).rejects.toMatchObject({
      kind: 'bad-response',
    })
  })
})
