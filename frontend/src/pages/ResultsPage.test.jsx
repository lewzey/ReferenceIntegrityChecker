import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ResultsPage from './ResultsPage.jsx'

const REFERENCE1 =
  'Hutcheon, L. (2003). Rhetoric and competition: Academic agonistics. Common Knowledge, 9(1), 42–49.'

const REFERENCE2 = 
    'LeCun, Y., Bengio, Y., & Hinton, G. (2015). Deep learning. Nature, 521, 436–444.'

const REFERENCES = [
  {
    id: '1',
    authors: ['Hutcheon, L.'],
    doi: '',
    is_complete: false,
    missing_fields: ['doi'],
    publisher: 'Common Knowledge',
    raw_text: REFERENCE1,
    title: 'Rhetoric and competition: Academic agonistics',
    year: 2003,
  },

  {
    id: '2',
    authors: ['LeCun, Y.', 'Bengio, Y.', 'Hinton, G'],
    doi: '10.1038/nature14539',
    is_complete: true,
    missing_fields: [],
    publisher: 'Nature',
    raw_text: REFERENCE2,
    title: 'Deep learning',
    year: 2015
  },
]

const RESULTS = [
    { referenceId: '1', status: 'confirmed_match', flags: [] },
    { referenceID: '2', status: 'mismatch', flags: [] }
]

function renderPage(props = {}){
    const user= userEvent.setup();
    const onBack = props.onBack ?? vi.fn()
    render(<ResultsPage references={REFERENCES} results={RESULTS} {..props} onBack={onBack} />)
    return { user, onBack }
}

function getCard(n){
    return screen.getAllByRole('listitem')[n-1]
}

