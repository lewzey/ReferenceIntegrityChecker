import { useEffect, useRef, useState } from 'react'
import Button from '../components/Button.jsx'
import { normalizeResults } from '../utils/resultsUtils.js' 
import   ResultCard  from '../components/ResultCard.jsx'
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

  function handleSave(id, values) {
    console.log(edits);
    setEdits((prev) => ({ ...prev, [id]: values }))
  }


  return (
    <section className="results" aria-labelledby="results-heading">
      <h1 id="results-heading" ref={headingRef} tabIndex={-1}>
        Results
      </h1>
      <p className="results-summary">
        {results.length} reference{results.length === 1 ? '' : 's'} checked. 
      </p>

      <ol className="results-list">
        {items.map((item, index) => (
          <ResultCard key={item.id} 
          item={item} 
          index={index} 
          edit={edits[item.id]} 
          onSave={(values) => handleSave(item.id, values)} />

        ))}
      </ol>
      <Button variant="secondary" onClick={onBack}>
        Back to my references
      </Button>
    </section>
  )
}
export default ResultsPage


