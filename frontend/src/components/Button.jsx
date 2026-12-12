import './Button.css'

// Shared button for throughout application
function Button({ variant = 'primary', type = 'button', className = '', children, ...rest }) {
  return (
    <button type={type} className={`btn btn-${variant} ${className}`} {...rest}>
      {children}
    </button>
  )
}

export default Button
