import { useEffect, useRef, useState } from 'react'
import Button from '../components/Button.jsx'
import { normalizeResults } from '../utils/resultsUtils.js'
import { buildReferenceList, formatReference } from '../utils/referenceList.js'
import   ResultCard  from '../components/ResultCard.jsx'
import { findDuplicates, missingFields } from '../utils/referenceChecks.js'
import './ResultsPage.css'

// Receives the same props the real page will: references, results and onBack.

function ResultsPage({ references, results, onBack }) {
  const headingRef = useRef(null)

  useEffect(() => {
    headingRef.current.focus()
  }, [])
/*
  function titleFor(referenceId) {
    const ref = references.find((r) => r.id === referenceId)
    return (ref && ref.title) || `Reference ${referenceId}`
  }
    */
  const items = results.map((result) => normalizeResults(result, references));
  const [edits, setEdits] = useState({})
  const [copyStatus, setCopyStatus] = useState(null) // null, 'copied' or 'failed'
  // The editable bibliography starts as the formatted list and is then the user's to change
  const [referenceText, setReferenceText] = useState(() => buildReferenceList(items, edits))

  const total = items.length
  const matched = items.filter((item) => item.status === 'confirmed_match').length

  const trouble = items.filter((item) => {
    const values = edits[item.id] ?? item.submitted // the user's edit if there is one
    return missingFields(values).length > 0
  }).length

  // References with the same DOI or title, using the user's edits
  const duplicates = findDuplicates(
    items.map((item) => ({ id: item.id, values: edits[item.id] ?? item.submitted })),
  )
  const duplicateCount = Object.keys(duplicates).length

  // Shows how many references have each problem
  const countOf = (status) => items.filter((item) => item.status === status).length
  const breakdown = [
    {
      count: countOf('mismatch'),
      text: (n) => `${n === 1 ? 'differs' : 'differ'} from the Crossref record. Check the details.`,
      label: (n) => (n === 1 ? 'mismatch' : 'mismatches'),
    },
    {
      count: countOf('possible_match'),
      text: () => 'found, but not every detail could be confirmed.',
      label: (n) => (n === 1 ? 'possible match' : 'possible matches'),
    },
    {
      count: countOf('not_located'),
      text: (n) =>
        `not found in Crossref. This does not mean ${n === 1 ? 'it is' : 'they are'} fabricated, Crossref does not index everything.`,
      label: () => '',
    },
    {
      count: countOf('verification_unavailable'),
      text: () => 'could not be checked. Add a title and authors, or a DOI, and try again.',
      label: () => '',
    },
  ].filter((line) => line.count > 0)

  // The line one reference currently contributes to the reference list
  function lineFor(item, itemEdits) {
    const edit = itemEdits[item.id]
    if (edit) return formatReference(edit)
    return item.rawText || formatReference(item.submitted)
  }

  function handleSave(id, values) {
    const item = items.find((i) => i.id === id)
    const oldLine = item ? lineFor(item, edits) : ''
    const newLine = formatReference(values)

    // Swap only that reference's line, so manual edits to the textbox are kept.
    // If the user has already rewritten that line by hand, their text wins.
    if (oldLine && newLine) {
      setReferenceText((text) => {
        const lines = text.split('\n')
        const at = lines.indexOf(oldLine)
        if (at === -1) return text
        lines[at] = newLine
        return lines.join('\n')
      })
    }

    setEdits((prev) => ({ ...prev, [id]: values }))
    setCopyStatus(null) // The list has changed since it was last copied
  }

  function handleTextChange(event) {
    setReferenceText(event.target.value)
    setCopyStatus(null)
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(referenceText)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed') // Clipboard blocked or not available
    }
  }

  // Saves the reference list, including edits, as a text file
  function handleDownload() {
    const file = new Blob([referenceText], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = 'references.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="results" aria-labelledby="results-heading">
      <div className="results-workspace">

        {/* Left side — Verification results */}
        <div className="results-content">

          <div className="results-heading">
            <h1 id="results-heading" ref={headingRef} tabIndex={-1}>
              Results
            </h1>

            <p className="results-summary">
              {results.length} reference{results.length === 1 ? '' : 's'} checked.
            </p>
          </div>

          {total > 0 && (
            <div className="results-tally">
              <span className="results-tally-label">
                Verification summary
              </span>

              <div className="results-tally-count">
                <strong>{matched} / {total}</strong>
                <span>references matched</span>
              </div>

              <div
                className="results-progress"
                role="progressbar"
                aria-label="References matched"
                aria-valuenow={matched}
                aria-valuemin={0}
                aria-valuemax={total}
              >
                <div
                  className="results-progress-fill"
                  style={{ width: `${(matched / total) * 100}%` }}
                />
              </div>

              {breakdown.length > 0 && (
                <div className="results-breakdown">
                  {breakdown.map((line) => (
                    <p key={line.text(line.count)}>
                      <strong>{`${line.count} ${line.label(line.count)}`.trim()}</strong>{' '}
                      {line.text(line.count)}
                    </p>
                  ))}
                </div>
              )}

              {trouble > 0 && (
                <p className="results-trouble">
                  {trouble} reference{trouble === 1 ? ' is' : 's are'} missing details such as
                  the year, publication or DOI.
                </p>
              )}

              {duplicateCount > 0 && (
                <p className="results-trouble">
                  {duplicateCount} reference{duplicateCount === 1 ? '' : 's'} may be listed more
                  than once.
                </p>
              )}
            </div>
          )}

          <ol className="results-list">
            {items.map((item, index) => (
              <ResultCard
                key={item.id}
                item={item}
                index={index}
                edit={edits[item.id]}
                duplicateOf={duplicates[item.id]}
                onSave={(values) => handleSave(item.id, values)}
              />
            ))}
          </ol>

        </div>

        {/* Right side — Reference editor */}
        <aside className="results-editor">

          <div className="results-heading">
            <h2>Your references</h2>

            <p className="results-editor-description">
              Review and edit your reference list.
            </p>
          </div>

          <div className="results-editor-panel">
            <label htmlFor="results-bibliography">
              Reference list (APA 7)
            </label>

            <textarea
              id="results-bibliography"
              className="results-textarea"
              value={referenceText}
              onChange={handleTextChange}
            />
          </div>

          <div className="results-actions">
            <Button onClick={handleCopy}>
              Copy reference list
            </Button>

            <Button variant="secondary" onClick={handleDownload}>
              Download as .txt
            </Button>

            <Button variant="secondary" onClick={onBack}>
              Back to my references
            </Button>
          </div>

          <p className="results-copy-status" role="status">
            {copyStatus === 'copied' &&
              'Reference list copied, including your edits.'}

            {copyStatus === 'failed' &&
              'Your browser blocked copying. Please try again.'}
          </p>

        </aside>
      </div>

      {/* Footer for the results page */}
      <footer className="results-footer">
        <p>
          Results help you review your citations. They do not prove a reference is genuine or
          fabricated.
        </p>
        <p className="results-footer-meta">Metadata from Crossref · APA 7</p>
      </footer>
    </section>
  )
}

export default ResultsPage


