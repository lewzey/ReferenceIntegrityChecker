import './TextArea.css'

// Text area with a label, optional hint and optional error message.
function TextArea({ id, label, hint, error, className = '', ...rest }) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={`textarea-field ${className}`}>
      <label htmlFor={id} className="textarea-label">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="textarea-hint">
          {hint}
        </p>
      )}
      <textarea
        id={id}
        className={`textarea ${error ? 'textarea-invalid' : ''}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        spellCheck={false}
        {...rest}
      />
      {error && (
        <p id={errorId} className="textarea-error">
          {error}
        </p>
      )}
    </div>
  )
}

export default TextArea
