import './Layout.css'

function Layout({ children, onHome }) {
  // Go back to the home page without reloading, so the user's work is kept
  function handleHomeClick(event) {
    event.preventDefault()
    onHome?.()
    window.scrollTo?.(0, 0)
  }

  return (
    <div className="layout">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="layout-header">
        <div className="layout-container layout-header-inner">
          <p className="layout-title">
            <a href="/" onClick={handleHomeClick}>
              Reference Integrity Checker
            </a>
          </p>
          <nav aria-label="Main">
            <ul className="layout-nav">
              <li>
                <a href="#main-content">Check references</a>
              </li>
              <li>
                <a href="#privacy">Privacy</a>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <main id="main-content" className="layout-container layout-main" tabIndex={-1}>
        {children}
      </main>

      <footer className="layout-footer">
        <div className="layout-container layout-footer-inner">
          <p>
            Results help you review your citations. They do not prove a reference is genuine or
            fabricated.
          </p>
          <p className="layout-footer-meta">Metadata from Crossref · APA 7</p>
        </div>
      </footer>
    </div>
  )
}

export default Layout
