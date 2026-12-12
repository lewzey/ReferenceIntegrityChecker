import './Layout.css'
import image from '../assets/title_image.jpg';

function Layout({ children }) {
  return (
    <div className="layout">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className="layout-body">
        <aside className="layout-hero" style={{ backgroundImage: `linear-gradient(to top, rgba(38, 48, 35, 0.95), transparent), url(${image})` }}>
          <h1>Reference Integrity Checker</h1>
        </aside>
        <main id="main-content" className="layout-container layout-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  )
}

export default Layout
