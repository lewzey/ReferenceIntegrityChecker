import { useEffect, useRef } from 'react'
import Button from '../components/Button.jsx'

// Temporary stand-in until Gabriel implements
// Receives the same props the real page will: references, results and onBack.

const STATUS_LABELS = {
  confirmed_match: 'Confirmed match',
  possible_match: 'Possible match',
  mismatch: 'Mismatch',
  not_located: 'Not located',
  verification_unavailable: 'Verification unavailable',
}

function ResultsPlaceholder({ references, results, onBack }) {
  const headingRef = useRef(null)

  useEffect(() => {
    headingRef.current.focus()
  }, [])

  function titleFor(referenceId) {
    const ref = references.find((r) => r.id === referenceId)
    return (ref && ref.title) || `Reference ${referenceId}`
  }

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
        {results.map((result, index) => (
          <li key={result.referenceId || index}>
            <strong>{STATUS_LABELS[result.status] || 'Unknown status'}</strong>:{' '}
            {titleFor(result.referenceId)}
            {Array.isArray(result.flags) && result.flags.length > 0 && ` (${result.flags.join(', ')})`}
          </li>
        ))}
      </ul>

      <Button variant="secondary" onClick={onBack}>
        Back to my references
      </Button>
    </section>
  )
}

export default ResultsPlaceholder
