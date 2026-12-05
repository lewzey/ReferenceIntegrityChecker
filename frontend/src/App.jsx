import Layout from './components/Layout.jsx'
import SubmissionPage from './pages/SubmissionPage.jsx'

// Top-level component. Will switch between the submission and results pages later.
function App() {
  return (
    <Layout>
      <SubmissionPage />
    </Layout>
  )
}

export default App
