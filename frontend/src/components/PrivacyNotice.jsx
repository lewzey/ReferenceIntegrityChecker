import './PrivacyNotice.css'

// Tells users how their bibliography is handled.
function PrivacyNotice() {
  return (
    <section id="privacy" className="privacy-notice" aria-labelledby="privacy-heading">
      <details>
        <summary className="summary">Privacy Notice</summary>
        <ul>
          <li>Your bibliography is processed only while your request is running.</li>
          <li>It is not saved to a database or written to log files.</li>
          <li>
            To look up each reference, its details (such as title, authors and DOI) are sent to{' '}
            <a href="https://www.crossref.org/" target="_blank" rel="noreferrer">
              Crossref
            </a>
            , a public bibliographic metadata service.
          </li>
          <li>
            Your text is kept only in this browser tab, so it survives a refresh. It is
            cleared when you close the tab.
          </li>
        </ul>
        <p>Do not paste confidential information you do not want shared with Crossref.</p>
      </details>
    </section>
  )
}

export default PrivacyNotice
