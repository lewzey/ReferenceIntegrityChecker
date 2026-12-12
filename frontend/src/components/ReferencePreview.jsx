import { useEffect, useRef } from 'react'
import Alert from './Alert.jsx'
import Button from './Button.jsx'
import './ReferencePreview.css'
// Shows what info was able to be parsed from the reference list sent

// Server data may be missing or the wrong type, so we are reading it defensively
function asText(value) {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
}

function asList(value) {
  return Array.isArray(value) ? value.map(asText).filter(Boolean) : []
}

// Names shown to the user for the parser's missing_fields
const FIELD_NAMES = {
  authors: 'authors',
  title: 'title',
  year: 'year',
  publisher: 'publication',
  doi: 'DOI',
}

// ["year", "doi"] becomes ["Missing: year, DOI."]
function warningsFor(ref) {
  const missing = asList(ref.missing_fields).map((field) => FIELD_NAMES[field] || field)
  return missing.length > 0 ? [`Missing: ${missing.join(', ')}.`] : []
}

function Field({ label, children }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children || <span className="preview-missing">Not found</span>}</dd>
    </>
  )
}

// Shows what was read from each reference before it is checked.
function ReferencePreview({
  references,
  inputWarnings = [],
  onEdit,
  onVerify,
  isVerifying = false,
  verifyError = null,
}) {
  const headingRef = useRef(null)

  useEffect(() => {
    headingRef.current.focus() // Keyboard and screen reader users start at the results
  }, [])

  const count = references.length
  const needsAttention = references.filter((ref) => warningsFor(ref).length > 0).length

  return (
    <section className="preview" aria-labelledby="preview-heading">
      <div className="preview-header">
        <div>
          <h2 id="preview-heading" ref={headingRef} tabIndex={-1}>
            {count} reference{count === 1 ? '' : 's'} found
          </h2>
          {count > 0 && (
            <p className="preview-summary">
              {needsAttention === 0
                ? 'All references have their main details.'
                : `${needsAttention} ${needsAttention === 1 ? 'needs' : 'need'} attention. You can still check them, or edit your list first.`}
            </p>
          )}
        </div>
        <div className="preview-actions">
          <Button onClick={onVerify} disabled={count === 0 || isVerifying}>
            {isVerifying ? 'Checking with Crossref…' : 'Check against Crossref'}
          </Button>
          <Button variant="secondary" onClick={onEdit} disabled={isVerifying}>
            Edit references
          </Button>
        </div>
      </div>

      <p className="preview-note">
        Checking sends each reference's title, authors, year, publication and DOI to Crossref.
      </p>

      {isVerifying && (
        <Alert type="info" title="Checking your references">
          <p>
            Looking up {count} reference{count === 1 ? '' : 's'} on Crossref. Long lists can take
            up to a minute.
          </p>
        </Alert>
      )}

      {verifyError && (
        <Alert type="error" title="Your references could not be checked">
          <p>{verifyError} Your list has not been lost, so you can try again.</p>
        </Alert>
      )}

      {inputWarnings.length > 0 && (
        <Alert type="warning" title="Please check these references">
          <ul className="preview-warnings">
            {inputWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </Alert>
      )}

      {count === 0 && (
        <Alert type="warning" title="No references could be read">
          <p>Check that each reference is on its own line and follows APA 7 style.</p>
        </Alert>
      )}

      {count > 0 && (
        <ol className="preview-list">
          {references.map((ref, index) => {
            const authors = asList(ref.authors)
            const warnings = warningsFor(ref)
            const doi = asText(ref.doi)
            const title = asText(ref.title)

            return (
              <li key={asText(ref.id) || index} className="preview-item">
                <details>
                  <summary className="preview-item-summary">
                    <span className="preview-number">
                      {index + 1}.
                    </span>

                    <div className="preview-reference">
                      <span className="preview-title">
                        {title || 'No title found'}
                      </span>

                      <span className="preview-meta">
                        {authors.join('; ') || 'Unknown author'}
                        {' · '}
                        {asText(ref.year) || 'Unknown year'}
                      </span>
                    </div>

                    <span
                      className={`preview-tag ${
                        warnings.length ? 'preview-tag-warn' : ''
                      }`}
                    >
                      {warnings.length ? 'Needs attention' : 'Ready'}
                    </span>
                  </summary>

                  <div className="preview-item-content">
                    <dl className="preview-fields">
                      <Field label="Authors">
                        {authors.join('; ')}
                      </Field>

                      <Field label="Year">
                        {asText(ref.year)}
                      </Field>

                      <Field label="Publication">
                        {asText(ref.publisher)}
                      </Field>

                      <Field label="DOI">
                        {doi && (
                          <a
                            href={`https://doi.org/${encodeURI(doi)}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {doi}
                          </a>
                        )}
                      </Field>
                    </dl>

                    {warnings.length > 0 && (
                      <ul className="preview-warnings">
                        {warnings.map((warning) => (
                          <li key={warning}>{warning}</li>
                        ))}
                      </ul>
                    )}

                    {asText(ref.raw_text) && (
                      <details className="preview-raw">
                        <summary>Show original text</summary>
                        <p>{asText(ref.raw_text)}</p>
                      </details>
                    )}
                  </div>
                </details>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

export default ReferencePreview
