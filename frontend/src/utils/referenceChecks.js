// Checks for incomplete and duplicate references on the results page

export const EXPECTED_FIELDS = ['title', 'authors', 'year', 'publisher', 'doi'] //every reference should have these fields

export const FIELD_NAMES = {
  title: 'title',
  authors: 'authors',
  year: 'year',
  publisher: 'publication',
  doi: 'DOI',
}

export function isMissing(value) { // check if a value is missing from the expected fields
  if (Array.isArray(value)) return value.length === 0
  return value === undefined || value === null || String(value).trim() === '' // 
}

// Which expected fields a reference is missing
export function missingFields(values) {
  return EXPECTED_FIELDS.filter((field) => isMissing(values?.[field])) //go through every field and only keep the ones that are missing
}

// "the year and DOI", "the title, year and DOI"
export function listFields(fields) {
  const names = fields.map((field) => FIELD_NAMES[field] ?? field) //convert the field names to their display names
  if (names.length <= 1) return `the ${names.join('')}` 
  return `the ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

function simplify(text) { //simplify the string to compare two values easier, 
  return String(text ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

// Finds references with the same DOI or the same title
// entries is [{ id, values }], returns { id: [other reference numbers] }
export function findDuplicates(entries) {
  const duplicates = {}

  entries.forEach((a, i) => { // checks the first input
    entries.forEach((b, j) => { // with the second input 
      if (i === j) return // skip comparing the same reference 
      const doiA = simplify(a.values?.doi) // simplify the DOIs 
      const titleA = simplify(a.values?.title) // simplify the titles
      const sameDoi = doiA && doiA === simplify(b.values?.doi) // check if DOIs are the same
      const sameTitle = titleA && titleA === simplify(b.values?.title) // check if titles are the same
      if (sameDoi || sameTitle) {
        duplicates[a.id] = [...(duplicates[a.id] ?? []), j + 1]
      }
    })
  })

  return duplicates
}
