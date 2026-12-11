import { describe, expect, it } from 'vitest'
import { buildReferenceList, formatReference } from './referenceList.js'

describe('formatReference', () => {
  it('formats a full reference in APA 7 order', () => {
    expect(
      formatReference({
        authors: ['Smith, J.', 'Doe, J.'],
        year: '2020',
        title: 'An example title',
        publisher: 'Journal Name',
        doi: '10.1234/example',
      }),
    ).toBe('Smith, J., & Doe, J. (2020). An example title. Journal Name. https://doi.org/10.1234/example')
  })

  it('joins three or more authors with commas and an ampersand', () => {
    expect(formatReference({ authors: ['A, A.', 'B, B.', 'C, C.'], year: 2021, title: 'T' })).toBe(
      'A, A., B, B., & C, C. (2021). T.',
    )
  })

  it('uses n.d. when there is no year and skips missing parts', () => {
    expect(formatReference({ authors: ['Smith, J.'], title: 'Untitled?' })).toBe(
      'Smith, J. (n.d.). Untitled?',
    )
  })

  it('keeps a DOI that is already a full link', () => {
    expect(formatReference({ title: 'T', doi: 'https://doi.org/10.1/x' })).toBe(
      '(n.d.). T. https://doi.org/10.1/x',
    )
  })
})

describe('buildReferenceList', () => {
  const items = [
    { id: '1', rawText: 'Original one, 12(3), 45–67.', submitted: { title: 'One' } },
    { id: '2', rawText: 'Original two.', submitted: { title: 'Two' } },
    { id: '3', rawText: '', submitted: { authors: ['Lee, K.'], year: 2019, title: 'Three' } },
  ]

  it('keeps pasted text for unedited references and formats edited ones', () => {
    const edits = { 2: { authors: ['Roe, R.'], year: '2022', title: 'Two fixed', publisher: 'J', doi: '' } }
    expect(buildReferenceList(items, edits)).toBe(
      [
        'Original one, 12(3), 45–67.',
        'Roe, R. (2022). Two fixed. J.',
        'Lee, K. (2019). Three.',
      ].join('\n'),
    )
  })
})
