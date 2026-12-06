import { describe, expect, it } from 'vitest'
import {
  MAX_CHARACTERS,
  MAX_REFERENCES,
  splitReferences,
  validateReferences,
} from './validation.js'
import exampleBibliography from '../data/exampleBibliography.js'

// The tests here are for the validation functions that run before the server is called. 
// The server has its own tests in the backend folder

const APA_REF = 'Smith, J. (2020). A title. Journal Name, 1(2), 3–4.'

// One valid reference padded with spaces to exactly `length` characters
function textOfLength(length) {
  return APA_REF + ' '.repeat(length - APA_REF.length)
}

// `count` valid references, one per line
function referenceList(count) {
  return Array(count).fill(APA_REF).join('\n')
}

describe('splitReferences', () => {
  it('splits on new lines and ignores blank lines and spaces', () => {
    expect(splitReferences('  one  \n\n two \n   \n')).toEqual(['one', 'two'])
  })

  it('returns an empty list for empty text', () => {
    expect(splitReferences('')).toEqual([])
  })
})

describe('validateReferences', () => {
  it('rejects empty input', () => {
    expect(validateReferences('').error).toBe('Please paste at least one reference.')
  })

  it('rejects input that is only whitespace', () => {
    expect(validateReferences('   \n \n  ').error).toBe('Please paste at least one reference.')
  })

  it('accepts the example bibliography with no warnings', () => {
    const result = validateReferences(exampleBibliography)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([])
    expect(result.references).toHaveLength(3)
  })

  it('warns, but does not block, when a reference has no year in brackets', () => {
    const result = validateReferences(`${APA_REF}\nNo year here`)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([expect.stringMatching(/^Reference 2 has no year/)])
  })

  it('lists several references in one warning', () => {
    const result = validateReferences(`a\nb\n${APA_REF}\nc`)
    expect(result.warnings[0]).toMatch(/^References 1, 2 and 4 have no year/)
  })

  it('accepts other APA 7 year forms', () => {
    const text = ['A. (n.d.). T.', 'A. (2020a). T.', 'A. (2020, March 5). T.'].join('\n')
    expect(validateReferences(text).warnings).toEqual([])
  })

  it('does not treat an issue number as a year', () => {
    expect(validateReferences('Smith, J. Title. Nature, 521(7553).').warnings).toHaveLength(1)
  })
})

// Boundary value analysis: each limit is tested just below, at and just above it.
describe('validateReferences boundaries', () => {
  it.each([
    [MAX_CHARACTERS - 1, true],
    [MAX_CHARACTERS, true],
    [MAX_CHARACTERS + 1, false],
  ])('character limit: %i characters, accepted = %s', (length, accepted) => {
    const result = validateReferences(textOfLength(length))
    if (accepted) {
      expect(result.error).toBeNull()
    } else {
      expect(result.error).toMatch(/The limit is 50,000/)
    }
  })

  it.each([
    [MAX_REFERENCES - 1, true],
    [MAX_REFERENCES, true],
    [MAX_REFERENCES + 1, false],
  ])('reference limit: %i references, accepted = %s', (count, accepted) => {
    const result = validateReferences(referenceList(count))
    if (accepted) {
      expect(result.error).toBeNull()
      expect(result.references).toHaveLength(count)
    } else {
      expect(result.error).toMatch(/You pasted 101 references/)
    }
  })

  it.each([
    [0, false],
    [1, true],
  ])('minimum: %i references, accepted = %s', (count, accepted) => {
    const result = validateReferences(referenceList(count))
    expect(result.error === null).toBe(accepted)
  })

  it.each([
    ['1599', true],
    ['1600', false],
    ['2099', false],
    ['2100', true],
  ])('year range: (%s) gives a warning = %s', (year, warns) => {
    const result = validateReferences(`Smith, J. (${year}). A title. Journal.`)
    expect(result.warnings.length > 0).toBe(warns)
  })

  it('reports the character limit first when both limits are exceeded', () => {
    const text = referenceList(1000) // over 100 references and over 50,000 characters
    expect(text.length).toBeGreaterThan(MAX_CHARACTERS)
    expect(validateReferences(text).error).toMatch(/The limit is 50,000/)
  })

  it('reports empty input for whitespace longer than the character limit', () => {
    const result = validateReferences(' '.repeat(MAX_CHARACTERS + 1))
    expect(result.error).toBe('Please paste at least one reference.')
  })
})
