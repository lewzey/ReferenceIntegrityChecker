import { useEffect, useRef, useState } from 'react'
import Button from '../components/Button.jsx'
import { normalizeResults } from '../utils/resultsUtils.js'
import { buildReferenceList } from '../utils/referenceList.js'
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

  const total = items.length
  const matched = items.filter((item) => item.status === 'confirmed_match').length
  
  const trouble = items.filter((item) => {
    const values = edits[item.id] ?? item.submitted // the user's edit if there is one
    return EXPECTED_FIELDS.some((field) => isMissing(values?.[field]))
  }).length

  function handleSave(id, values) {
    setEdits((prev) => ({ ...prev, [id]: values }))
    setCopyStatus(null) // The list has changed since it was last copied
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(buildReferenceList(items, edits))
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed') // Clipboard blocked or not available
    }
  }


  return (
    <section className="results" aria-labelledby="results-heading">
      <h1 id="results-heading" ref={headingRef} tabIndex={-1}>
        Results
      </h1>
      <p className="results-summary">
        {results.length} reference{results.length === 1 ? '' : 's'} checked. 
      </p>
      {total > 0 && (
      <div className="results-tally">
        <p>
          {matched} of {total} reference{total === 1 ? '' : 's'} matched.
        </p>
        {trouble > 0 && (
          <p className="results-trouble">
            Trouble finding {trouble} reference{trouble === 1 ? '' : 's'}: some details are missing.
          </p>
        )}
      </div>
      )}
      
      <ol className="results-list">
        {items.map((item, index) => (
          <ResultCard key={item.id} 
          item={item} 
          index={index} 
          edit={edits[item.id]} 
          onSave={(values) => handleSave(item.id, values)} />

        ))}
      </ol>

      <div className="results-actions">
        <Button onClick={handleCopy}>Copy reference list</Button>
        <Button variant="secondary" onClick={onBack}>
          Back to my references
        </Button>
      </div>

      <p className="results-copy-status" role="status">
        {copyStatus === 'copied' && 'Reference list copied, including your edits.'}
        {copyStatus === 'failed' &&
          'Your browser blocked copying. Please try again, or select and copy the references manually.'}
      </p>
    </section>
  )
}
export default ResultsPage


