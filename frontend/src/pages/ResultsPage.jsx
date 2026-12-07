import { useEffect, useRef } from 'react'
import Button from '../components/Button.jsx'
import { normalizeResults } from '../utils/resultsUtils.js' 

// Receives the same props the real page will: references, results and onBack.

const STATUS_LABELS = {
  confirmed_match: 'Confirmed match',
  possible_match: 'Possible match',
  mismatch: 'Mismatch',
  not_located: 'Not located',
  verification_unavailable: 'Verification unavailable',
}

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

  return (
    <section aria-labelledby="results-heading">
      <h1 id="results-heading" ref={headingRef} tabIndex={-1}>
        Results
      </h1>
      <p>
        {results.length} reference{results.length === 1 ? '' : 's'} checked. The full results page
        is being built separately.
      </p>

      <ul>
        {items.map((item, index) => (
          <li key={item.referenceId || index}>
            <strong>{STATUS_LABELS[item.status] || 'Unknown status'}</strong>:{' '}
            {item.title}
            {Array.isArray(item.flags) && item.flags.length > 0 && ` (${item.flags.join(', ')})`}
          </li>
        ))}
      </ul>

      <Button variant="secondary" onClick={onBack}>
        Back to my references
      </Button>
    </section>
  )
}

export default ResultsPage
