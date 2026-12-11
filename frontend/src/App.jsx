import Layout from './components/Layout.jsx'
import SubmissionPage from './pages/SubmissionPage.jsx'
import ResultsPage from './pages/ResultsPage.jsx'
import useSessionState from './hooks/useSessionState.js'

// Has the verification results and switches between the two pages.
function App() {
  const [verification, setVerification] = useSessionState('ric:verification', null) // { references, results } or null

  return (
    <Layout>
      {/* Hidden instead of removed, so the user's text and preview are kept */}
      <div hidden={verification !== null}>
        <SubmissionPage onVerified={setVerification} />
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
