import { useEffect, useRef, useState } from 'react'
import './ResultCard.css'
import Button from './Button.jsx'
import StatusBadge from './StatusBadge.jsx'
import { listFields, missingFields } from '../utils/referenceChecks.js'

function Field({ label, children }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children || <span className="result-missing">Not found</span>}</dd>
    </>
  )
}

// One field of the Crossref record, marked if it differs from what was submitted
function RecordField({ label, differs, children }) {
  return (
    <>
      <dt>{label}</dt>
      <dd className={differs ? 'result-differs' : undefined}>
        {children || <span className="result-missing">Not in record</span>}
        {differs && <span className="result-differs-label"> (differs)</span>}
      </dd>
    </>
  )
}

function ResultCard({ item, index, edit, onSave, duplicateOf = [] }) {
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState({})
  const firstInputRef = useRef(null)

  // The user's edit if there is one, otherwise the originally submitted values
  const current = edit ?? item.submitted
  const doi = current?.doi
  const missing = missingFields(current)
  const record = item.retrieved
  const differs = (field) => item.fields?.[field] === 'mismatch'

  // Move focus into the form when edit mode opens
  useEffect(() => {
    if (isEditing) firstInputRef.current?.focus()
  }, [isEditing])

  function startEditing() {
    setDraft({
      title: current?.title ?? '',
      authors: (current?.authors ?? []).join('; '),
      year: current?.year ? String(current.year) : '',
      publisher: current?.publisher ?? '',
      doi: current?.doi ?? '',
    })
    setIsEditing(true)
  }

  function handleChange(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    onSave({
      title: draft.title.trim(),
      authors: draft.authors
        .split(';')
        .map((author) => author.trim())
        .filter(Boolean),
      year: draft.year.trim(),
      publisher: draft.publisher.trim(),
      doi: draft.doi.trim(),
    })
    setIsEditing(false)
  }

  const fieldId = (name) => `ref-${item.id}-${name}`

  return (
    <li className="result-card">
      <div className="result-card-top">
        <span className="result-number">Reference {index + 1}</span>
        <div className="result-tags">
          {missing.length > 0 && <span className="result-tag result-tag-incomplete">Incomplete</span>}
          {duplicateOf.length > 0 && (
            <span className="result-tag result-tag-duplicate">Possible duplicate</span>
          )}
          <StatusBadge status={item.status} />
        </div>
      </div>

      <h3 className="result-title">{current?.title || item.title}</h3>

      {item.message && <p className="result-message">{item.message}</p>}

      {(missing.length > 0 || duplicateOf.length > 0) && (
        <div className="result-notes">
          {missing.length > 0 && <p>Missing {listFields(missing)}.</p>}
          {duplicateOf.length > 0 && (
            <p>Same DOI or title as reference {duplicateOf.join(', ')}.</p>
          )}
        </div>
      )}

      {isEditing ? (
        <form className="result-edit-form" onSubmit={handleSubmit}>
          <div className="result-edit-field">
            <label htmlFor={fieldId('title')}>Title</label>
            <input
              id={fieldId('title')}
              ref={firstInputRef}
              className="result-input"
              value={draft.title}
              onChange={(e) => handleChange('title', e.target.value)}
            />
          </div>

          <div className="result-edit-field">
            <label htmlFor={fieldId('authors')}>Authors</label>
            <input
              id={fieldId('authors')}
              className="result-input"
              value={draft.authors}
              onChange={(e) => handleChange('authors', e.target.value)}
              aria-describedby={fieldId('authors-hint')}
            />
            <span id={fieldId('authors-hint')} className="result-edit-hint">
              Separate authors with a semicolon.
            </span>
          </div>

          <div className="result-edit-field">
            <label htmlFor={fieldId('year')}>Year</label>
            <input
              id={fieldId('year')}
              className="result-input"
              inputMode="numeric"
              value={draft.year}
              onChange={(e) => handleChange('year', e.target.value)}
            />
          </div>

          <div className="result-edit-field">
            <label htmlFor={fieldId('publisher')}>Publication</label>
            <input
              id={fieldId('publisher')}
              className="result-input"
              value={draft.publisher}
              onChange={(e) => handleChange('publisher', e.target.value)}
            />
          </div>

          <div className="result-edit-field">
            <label htmlFor={fieldId('doi')}>DOI</label>
            <input
              id={fieldId('doi')}
              className="result-input"
              value={draft.doi}
              onChange={(e) => handleChange('doi', e.target.value)}
            />
          </div>

          <div className="result-actions">
            <Button type="submit">Save changes</Button>
            <Button variant="secondary" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          {record && <h4 className="result-record-heading">Your reference</h4>}
          <dl className="result-fields">
            <Field label="Authors">{current?.authors?.join('; ')}</Field>
            <Field label="Year">{current?.year}</Field>
            <Field label="Publication">{current?.publisher}</Field>
            <Field label="DOI">
              {doi && (
                <a href={`https://doi.org/${encodeURI(doi)}`} target="_blank" rel="noreferrer">
                  {doi}
                </a>
              )}
            </Field>
          </dl>

          {/* The Crossref record this reference was compared with */}
          {record && (
            <div className="result-record">
              <h4 className="result-record-heading">
                Crossref record
                {item.source?.url && (
                  <>
                    {' · '}
                    <a href={item.source.url} target="_blank" rel="noreferrer">
                      View source
                    </a>
                  </>
                )}
              </h4>
              <dl className="result-fields">
                <RecordField label="Title" differs={differs('title')}>{record.title}</RecordField>
                <RecordField label="Authors" differs={differs('authors')}>
                  {record.authors?.join('; ')}
                </RecordField>
                <RecordField label="Year" differs={differs('year')}>{record.year}</RecordField>
                <RecordField label="Publication" differs={differs('publisher')}>
                  {record.publisher}
                </RecordField>
                <RecordField label="DOI" differs={differs('doi')}>{record.doi}</RecordField>
              </dl>
            </div>
          )}

          <div className="result-actions">
            <Button variant="secondary" onClick={startEditing} aria-label={`Edit reference ${index + 1}`}>
              Edit
            </Button>
          </div>
        </>
      )}
    </li>
  )
}

export default ResultCard