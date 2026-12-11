import { useEffect, useRef, useState } from 'react'
import Button from '../components/Button.jsx'
import TextArea from '../components/TextArea.jsx'
import Alert from '../components/Alert.jsx'
import PrivacyNotice from '../components/PrivacyNotice.jsx'
import ReferencePreview from '../components/ReferencePreview.jsx'
import exampleBibliography from '../data/exampleBibliography.js'
import { parseReferences, verifyReferences } from '../api/client.js'
import { ApiError } from '../api/ApiError.js'
import {
  MAX_CHARACTERS,
  MAX_REFERENCES,
  splitReferences,
  validateReferences,
} from '../utils/validation.js'
import './SubmissionPage.css'

// Page where user pastes their bibliography and submits it.
// onVerified({ references, results }) sends the results over to the results page.
function SubmissionPage({ onVerified, homeCount = 0 }) {
  const [text, setText] = useState('')
  const [error, setError] = useState(null)
  const [warnings, setWarnings] = useState([])
  const [requestError, setRequestError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [parsedReferences, setParsedReferences] = useState(null) // null = input view, list = preview
  const [isVerifying, setIsVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState(null)
  const inputRef = useRef(null)
  const focusInputNext = useRef(false)

  const referenceCount = splitReferences(text).length
  const overLimit = text.length > MAX_CHARACTERS || referenceCount > MAX_REFERENCES

  // After "Edit references", put the cursor back in the text box once it is shown again
  useEffect(() => {
    if (parsedReferences === null && focusInputNext.current) {
      focusInputNext.current = false
      inputRef.current.focus()
    }
  }, [parsedReferences])

  // Header title was clicked: show the text box again. The text itself is kept.
  useEffect(() => {
    if (homeCount === 0) return
    resetFeedback()
    setParsedReferences(null)
  }, [homeCount])

  function resetFeedback() {
    setError(null)
    setWarnings([])
    setRequestError(null)
    setVerifyError(null)
  }

  async function handleSubmit(event) {
    event.preventDefault() // Just incase form tries to reload a page
    if (isSubmitting) return // Already waiting on the server

    const result = validateReferences(text)
    if (result.error) {
      resetFeedback()
      setError(result.error)
      inputRef.current.focus() 
      return
    }

    resetFeedback()
    setWarnings(result.warnings)
    setIsSubmitting(true)

    try {
      const data = await parseReferences(text)
      setParsedReferences(data.references)
    } catch (err) {
      setRequestError(
        err instanceof ApiError ? err.message : 'Something went wrong. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleChange(event) {
    setText(event.target.value)
    if (error) setError(null) // User is fixing it
  }

  function handleClear() {
    setText('')
    resetFeedback()
  }

  function handleLoadExample() {
    setText(exampleBibliography)
    resetFeedback()
  }

  function handleEdit() {
    resetFeedback()
    focusInputNext.current = true
    setParsedReferences(null) // Text is kept, so the user can change it
  }

  async function handleVerify() {
    if (isVerifying) return // Already checking
    setVerifyError(null)
    setIsVerifying(true)

    try {
      const data = await verifyReferences(parsedReferences)
      onVerified({ references: parsedReferences, results: data.results })
    } catch (err) {
      setVerifyError(
        err instanceof ApiError ? err.message : 'Something went wrong. Please try again.',
      )
    } finally {
      setIsVerifying(false)
    }
  }

  return (
    <div className="submission-page">
      <section className="submission-intro">
        <h1>Check your references</h1>
        <p>
          Paste your bibliography below. Each reference is compared with records from Crossref, and
          you will see which details match, which differ and which are missing.
        </p>
      </section>

      {parsedReferences ? (
        <ReferencePreview
          references={parsedReferences}
          inputWarnings={warnings}
          onEdit={handleEdit}
          onVerify={handleVerify}
          isVerifying={isVerifying}
          verifyError={verifyError}
        />
      ) : (
        <>
          <div className="submission-panel">
            <section className="submission-format" aria-labelledby="format-heading">
              <h2 id="format-heading">Supported format: APA 7th edition (pasted text)</h2>
              <p>
                Copy your reference list from your document and paste it below, with one reference per
                line. References should follow APA 7 style. Other citation styles are not supported yet
                and may not be read correctly.
              </p>
              <p>
                Include the authors, year, title, publication and DOI where you have them. The more
                details a reference has, the more reliably it can be matched.
              </p>
              <details>
                <summary>Show an example APA 7 reference</summary>
                <pre className="submission-sample">
                  {'Smith, J., & Doe, J. (2020). An example title. Journal Name, 12(3), 45–67. https://doi.org/10.1234/example'}
                </pre>
              </details>
            </section>

            <form className="submission-form" onSubmit={handleSubmit}>
              <TextArea
                id="bibliography-input"
                label="Reference list (APA 7)"
                hint="One reference per line. Or load the example to try it out."
                error={error}
                ref={inputRef}
                value={text}
                onChange={handleChange}
                placeholder="Author, A. (Year). Title. Publication. https://doi.org/..."
              />

              <p className={`submission-counts ${overLimit ? 'submission-counts-over' : ''}`}>
                {referenceCount} of {MAX_REFERENCES} references · {text.length.toLocaleString()} of{' '}
                {MAX_CHARACTERS.toLocaleString()} characters
              </p>

              <div className="submission-actions">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Reading references…' : 'Check references'}
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleClear}
                  disabled={text.length === 0 || isSubmitting}
                >
                  Clear
                </Button>
                <Button variant="secondary" onClick={handleLoadExample} disabled={isSubmitting}>
                  Load example
                </Button>
              </div>

              <p className="visually-hidden" role="status">
                {isSubmitting ? 'Reading your references, please wait.' : ''}
              </p>
            </form>
          </div>

          {requestError && (
            <Alert type="error" title="Your references could not be read">
              <p>{requestError}</p>
            </Alert>
          )}

          {warnings.length > 0 && (
            <Alert type="warning" title="Please check these references">
              <ul className="submission-warnings">
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </Alert>
          )}
        </>
      )}

      <PrivacyNotice />
    </div>
  )
}

export default SubmissionPage
