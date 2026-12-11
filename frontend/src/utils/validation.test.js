import { describe, expect, it } from 'vitest'
import { MAX_CHARACTERS, MAX_REFERENCES, splitReferences, validateReferences } from './validation.js'

describe('splitReferences', () => {
  it('successfully splits references by line breaks', () => {
    const text = 'Reference 1\nReference 2\nReference 3'
    const expected = ['Reference 1', 'Reference 2', 'Reference 3']
    const result = splitReferences(text)
    expect(result).toEqual(expected)
  })

  it('ignores empty lines and trims whitespace', () => {
    const text = 'Reference 1\n\n  Reference 2  \n\nReference 3\n'
    const expected = ['Reference 1', 'Reference 2', 'Reference 3']
    const result = splitReferences(text)
    expect(result).toEqual(expected)
  })

  it('ignores lines that are only spaces', () => {
    const text = 'Reference 1\n   \nReference 2'
    const expected = ['Reference 1', 'Reference 2']
    const result = splitReferences(text)
    expect(result).toEqual(expected)
  })
})

//Contains inputs that should return errors
describe('validateReferences error', () => {
  it('returns error if no references are provided', () => {
    const text = ''
    const result = validateReferences(text)
    expect(result.error).toBe('Please paste at least one reference.')
    expect(result.warnings).toEqual([])
    expect(result.references).toEqual([])
  })

  it('returns error if whitespace only', () => {
    const text = '   \n  \n'
    const result = validateReferences(text)
    expect(result.error).toBe('Please paste at least one reference.')
    expect(result.warnings).toEqual([])
    expect(result.references).toEqual([])
  })

  it('returns error if text is over the maximum character limit', () => {
    const text = 'a'.repeat(MAX_CHARACTERS + 1)
    const result = validateReferences(text)
    expect(result.error).toContain('Your reference list is')
    expect(result.warnings).toEqual([])
    expect(result.references).toEqual([text])
  })

  it('returns error if the number of references exceeds the limit', () => {
    const text = Array(MAX_REFERENCES + 1).fill('Reference').join('\n')
    const result = validateReferences(text)
    expect(result.error).toContain('You pasted')
    expect(result.warnings).toEqual([])
    expect(result.references.length).toBe(MAX_REFERENCES + 1)
  })

  it('returns an error for too many characters if both limits are broken at once', () => {
    const text = Array(MAX_REFERENCES + 1).fill('Reference').join('\n') + 'a'.repeat(MAX_CHARACTERS + 1)
    const result = validateReferences(text)
    expect(result.error).toContain('Your reference list is')
    expect(result.warnings).toEqual([])
    expect(result.references).toHaveLength(MAX_REFERENCES + 1)
  })
})

//Contains inputs that should return warnings
describe('validateReferences warning', () => {
  it('returns a warning if any references are missing a year in brackets', () => {
    const text = 'Reference 1 (2020)\nReference 2\nReference 3 (2019)'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([
      'Reference 2 has no valid year in brackets, such as (2020). It may not be in APA 7 format, or may have been split across two lines.',
    ])
    expect(result.references).toEqual(['Reference 1 (2020)', 'Reference 2', 'Reference 3 (2019)'])
  })

  it('returns multiple warnings if multiple references are missing a year in brackets', () => {
    const text = 'Reference 1\nReference 2\nReference 3 (2019)\nReference 4'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([
      'References 1, 2 and 4 have no valid year in brackets, such as (2020). They may not be in APA 7 format, or may have been split across two lines.',
    ])
    expect(result.references).toEqual(['Reference 1', 'Reference 2', 'Reference 3 (2019)', 'Reference 4'])
  })

  it('returns a warning if a reference has a year but not in brackets', () => {
    const text = 'Reference 1 2020\nReference 2 (2019)'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([
      'Reference 1 has no valid year in brackets, such as (2020). It may not be in APA 7 format, or may have been split across two lines.',
    ])
    expect(result.references).toEqual(['Reference 1 2020', 'Reference 2 (2019)'])
  })

  it('returns a warning if number in brackets isnt a valid year', () => {
    const text = 'Reference 1 (invalid)\nReference 2 (2019)'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([
      'Reference 1 has no valid year in brackets, such as (2020). It may not be in APA 7 format, or may have been split across two lines.',
    ])
    expect(result.references).toEqual(['Reference 1 (invalid)', 'Reference 2 (2019)'])
  })

  it('returns a warning if the only number in brackets is an issue number, not a year', () => {
    const text = 'Reference 1. Nature, 521(7553).\nReference 2 (2019)'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([
      'Reference 1 has no valid year in brackets, such as (2020). It may not be in APA 7 format, or may have been split across two lines.',
    ])
    expect(result.references).toEqual(['Reference 1. Nature, 521(7553).', 'Reference 2 (2019)'])
  })

  it('returns a warning if a reference has a year outside of the range', () => {
    const text = 'Reference 1 (1500)\nReference 2 (2019)'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([
      'Reference 1 has no valid year in brackets, such as (2020). It may not be in APA 7 format, or may have been split across two lines.',
    ])
    expect(result.references).toEqual(['Reference 1 (1500)', 'Reference 2 (2019)'])
  })
})

// Any valid inputs
describe('validateReferences valid', () => {
  it('returns no errors or warnings if all references are valid', () => {
    const text = 'Reference 1 (2020)\nReference 2 (2019)\nReference 3 (2018)'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([])
    expect(result.references).toEqual(['Reference 1 (2020)', 'Reference 2 (2019)', 'Reference 3 (2018)'])
  })

  it('returns no errors or warnings if year is in other APA 7 formats', () => {
    const text = 'Reference 1 (n.d.)\nReference 2 (2019, March 1)\nReference 3 (2018a)'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([])
    expect(result.references).toEqual(['Reference 1 (n.d.)', 'Reference 2 (2019, March 1)', 'Reference 3 (2018a)'])
  })
})

// now testing BVA standards
describe('validateReferences BVA', () => {
  it.each([MAX_CHARACTERS - 1, MAX_CHARACTERS])('accepts %i characters', (length) => {
    const text = 'a'.repeat(length)
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.references).toEqual([text])
  })

  it('returns error for one character over the limit', () => {
    const text = 'a'.repeat(MAX_CHARACTERS + 1)
    const result = validateReferences(text)
    expect(result.error).toContain('Your reference list is')
  })

  it.each([MAX_REFERENCES - 1, MAX_REFERENCES])('accepts %i references', (count) => {
    const text = Array(count).fill('Reference (2020)').join('\n')
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([])
    expect(result.references).toHaveLength(count)
  })

  it('returns error for one reference over the limit', () => {
    const text = Array(MAX_REFERENCES + 1).fill('Reference (2020)').join('\n')
    const result = validateReferences(text)
    expect(result.error).toContain('You pasted')
  })

  it('returns error for 0 references', () => {
    const text = ''
    const result = validateReferences(text)
    expect(result.error).toBe('Please paste at least one reference.')
  })

  it('accepts 1 reference', () => {
    const text = 'Reference (2020)'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.references).toEqual(['Reference (2020)'])
  })

  it.each([1600, 2099])('returns no warning for the year (%i)', (year) => {
    const text = `Reference (${year})`
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([])
  })

  it.each([1599, 2100])('returns a warning for the year (%i)', (year) => {
    const text = `Reference (${year})`
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toHaveLength(1)
  })
})

// Each type of reference should be accepted (Yasaman input)
describe('validateReferences reference types', () => {
  it('accepts a journal article with a DOI', () => {
    const text = 'Hutcheon, L. (2003). Rhetoric and competition: Academic agonistics. Common Knowledge, 9(1), 42–49. https://doi.org/10.1215/0961754x-9-1-42'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([])
    expect(result.references).toEqual([text])
  })

  it('accepts a book with an edition and no DOI', () => {
    const text = 'Goodfellow, I., Bengio, Y., & Courville, A. (2016). Deep learning (2nd ed.). MIT Press.'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([])
    expect(result.references).toEqual([text])
  })

  it('accepts a webpage with a full date and a URL', () => {
    const text = 'World Health Organization. (2020, March 5). Coronavirus disease (COVID-19) advice for the public. https://www.who.int/emergencies/diseases/novel-coronavirus-2019/advice-for-public'
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([])
    expect(result.references).toEqual([text])
  })

  it('accepts a list mixing all three types', () => {
    const text = [
      'Hutcheon, L. (2003). Rhetoric and competition: Academic agonistics. Common Knowledge, 9(1), 42–49.',
      'Goodfellow, I., Bengio, Y., & Courville, A. (2016). Deep learning (2nd ed.). MIT Press.',
      'World Health Organization. (2020, March 5). Coronavirus disease (COVID-19) advice for the public. https://www.who.int/',
    ].join('\n')
    const result = validateReferences(text)
    expect(result.error).toBeNull()
    expect(result.warnings).toEqual([])
    expect(result.references).toHaveLength(3)
  })
})
