// Helps to set limits on the number of references and characters in the textarea
// Also checks for common issues with APA 7 references, such as missing years in brackets.

export const MAX_CHARACTERS = 50000
export const MAX_REFERENCES = 30 //initially tried 50 but it might be too much for the server

// A year in brackets, e.g. (2015), (2020a), (2020, March 5) or (n.d.).
// Only 16xx-20xx so issue numbers like 521(7553) do not count as a year.
const APA_YEAR = /\(((1[6-9]|20)\d{2}[a-z]?|n\.d\.)[^)]*\)/i // this is a regular expression!

// One reference per line. Blank lines are ignored.
export function splitReferences(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

// "1", "1 and 2", "1, 2 and 3"
function formatList(numbers) {
  if (numbers.length === 1) return String(numbers[0])
  return `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`
}

// Returns { error, warnings, references }. (error blocks the submission, warnings do not.)
export function validateReferences(text) {
  const references = splitReferences(text)

  if (references.length === 0) {
    return {
      error: 'Please paste at least one reference.',
      warnings: [],
      references,
    }
  }

  if (text.length > MAX_CHARACTERS) {
    return {
      error: `Your reference list is ${text.length.toLocaleString()} characters long. The limit is ${MAX_CHARACTERS.toLocaleString()}. Please split it into smaller parts.`,
      warnings: [],
      references,
    }
  }

  if (references.length > MAX_REFERENCES) {
    return {
      error: `You pasted ${references.length} references. The limit is ${MAX_REFERENCES} at a time. Please split your list into smaller parts.`,
      warnings: [],
      references,
    }
  }

  const warnings = []

  const missingYear = references
    .map((reference, index) => (APA_YEAR.test(reference) ? null : index + 1))
    .filter((number) => number !== null)

  if (missingYear.length > 0) {
    const plural = missingYear.length > 1
    warnings.push(
      `Reference${plural ? 's' : ''} ${formatList(missingYear)} ${plural ? 'have' : 'has'} no valid year in brackets, such as (2020). ${plural ? 'They' : 'It'} may not be in APA 7 format, or may have been split across two lines.`,
    )
  }

  return { error: null, warnings, references }
}
