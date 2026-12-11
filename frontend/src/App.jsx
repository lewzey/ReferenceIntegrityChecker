import { useState } from 'react'
import Layout from './components/Layout.jsx'
import SubmissionPage from './pages/SubmissionPage.jsx'
import ResultsPage from './pages/ResultsPage.jsx' 

// Has the verification results and switches between the two pages.
function App() {
  const [verification, setVerification] = useState(null) // { references, results } or null
  const [homeCount, setHomeCount] = useState(0) // Goes up each time the header title is clicked

  // Header title: back to the main page (text box), keeping the pasted text
  function handleHome() {
    setVerification(null)
    setHomeCount((count) => count + 1)
  }

  return (
    <Layout onHome={handleHome}>
      {/* Hidden instead of removed, so the user's text and preview are kept */}
      <div hidden={verification !== null}>
        <SubmissionPage onVerified={setVerification} homeCount={homeCount} />
      </div>

      {verification && (
        <ResultsPage
          references={verification.references}
          results={verification.results}
          onBack={() => setVerification(null)}
        />
      )}
    </Layout>
  )
}

export default App
