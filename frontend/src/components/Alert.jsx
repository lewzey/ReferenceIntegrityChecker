import './Alert.css'

// Message box. type is "error", "warning", "info" or "success".
// Errors use role="alert" so screen readers announce them straight away.
function Alert({ type = 'info', title, children }) {
  const role = type === 'error' ? 'alert' : 'status'

  return (
    <div className={`alert alert-${type}`} role={role}>
      {title && <p className="alert-title">{title}</p>}
      {children}
    </div>
  )
}

export default Alert
