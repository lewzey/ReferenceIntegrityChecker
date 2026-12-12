import { useEffect, useRef, useState } from 'react'
import Button from '../components/Button.jsx'
import { normalizeResults } from '../utils/resultsUtils.js'
import { buildReferenceList, formatReference } from '../utils/referenceList.js'
import   ResultCard  from '../components/ResultCard.jsx'
import './ResultsPage.css'

const EXPECTED_FIELDS = ['title', 'authors', 'year', 'publisher', 'doi']

function isMissing(value) {
  if (Array.isArray(value)) return value.length === 0
  return value === undefined || value === null || String(value).trim() === ''
}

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
    return EXPECTED_FIELDS.some((field) => isMissing(values?.[field]))
  }).length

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

              {trouble > 0 && (
                <p className="results-trouble">
                  {trouble} reference{trouble === 1 ? '' : 's'}{' '}
                  {trouble === 1 ? 'requires' : 'require'} further attention.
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
    </section>
  )
}

export default ResultsPage


