// Builds the text for the "Copy reference list" button.

// Joins authors the APA 7 way: "A", "A, & B", "A, B, & C"
function formatAuthors(authors) {
  if (!authors || authors.length === 0) return ''
  if (authors.length === 1) return authors[0]
  return `${authors.slice(0, -1).join(', ')}, & ${authors[authors.length - 1]}`
}

// Adds a full stop unless the text already ends with punctuation
function withFullStop(text) {
  return /[.?!]$/.test(text) ? text : `${text}.`
}

function formatDoi(doi) {
  if (!doi) return ''
  return /^https?:\/\//i.test(doi) ? doi : `https://doi.org/${doi}`
}

// Turns reference details back into one APA 7 line.
// Volume, issue and pages are not kept by the edit form, so they are not included.
export function formatReference(reference) {
  if (!reference) return ''
  const parts = []

  const authors = formatAuthors(reference.authors)
  const year = reference.year ? String(reference.year).trim() : ''
  const yearPart = `(${year || 'n.d.'}).`
  parts.push(authors ? `${withFullStop(authors)} ${yearPart}` : yearPart)

  if (reference.title) parts.push(withFullStop(reference.title.trim()))
  if (reference.publisher) parts.push(withFullStop(reference.publisher.trim()))

  const doi = formatDoi(reference.doi?.trim())
  if (doi) parts.push(doi)

  return parts.join(' ')
}

// One line per reference, in the order they were checked.
// Unedited references keep the exact text the user pasted.
export function buildReferenceList(items, edits) {
  return items
    .map((item) => {
      const edit = edits[item.id]
      if (edit) return formatReference(edit)
      return item.rawText || formatReference(item.submitted)
    })
    .filter(Boolean)
    .join('\n')
}
