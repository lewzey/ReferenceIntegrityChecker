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
    { referenceId: '1', status: 'confirmed_match', flags: [], message: 'Matched a Crossref record.' },
    { referenceId: '2', status: 'mismatch', flags: [], message: 'The year differs from the Crossref record.'}
]

function renderPage(props = {}){
    const user= userEvent.setup();
    const onBack = props.onBack ?? vi.fn()
    render(<ResultsPage references={REFERENCES} results={RESULTS} {...props} onBack={onBack} />)
    return { user, onBack }
}

function getCard(n){
    return screen.getAllByRole('listitem')[n-1]
}


// Opens card n's form, replaces the title, and saves
async function editTitle(user, n, newTitle) {
  await user.click(screen.getByRole('button', { name: `Edit reference ${n}` }))
  const titleBox = within(getCard(n)).getByLabelText('Title')
  await user.clear(titleBox)
  await user.type(titleBox, newTitle)
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
}

describe('ResultsPage rendering', () => {
    it('gives every reference its own card', () =>{
        renderPage()

        expect(screen.getAllByRole('listitem')).toHaveLength(2)
        expect(
            within(getCard(1)).getByRole('heading', { name: 'Rhetoric and competition: Academic agonistics' }),
        ).toBeInTheDocument()
        expect(within(getCard(2)).getByRole('heading', { name: 'Deep learning' })).toBeInTheDocument()
    });

    it('every card shows its status', () =>{
        renderPage()

        expect(within(getCard(1)).getByText('Confirmed match')).toBeInTheDocument()
        expect(within(getCard(1)).queryByText('Mismatch')).not.toBeInTheDocument()

        expect(within(getCard(2)).getByText('Mismatch')).toBeInTheDocument()
        expect(within(getCard(2)).queryByText('Confirmed match')).not.toBeInTheDocument()
    });

    it('still shows a card when no reference matches the result', () => {
        renderPage({ results: [{ referenceId: '99', status: 'not_located', flags: [], message: '' }] })

        expect(screen.getAllByRole('listitem')).toHaveLength(1)
        expect(within(getCard(1)).getByRole('heading', { name: 'Reference 99' })).toBeInTheDocument()
        expect(within(getCard(1)).getByText('Not located')).toBeInTheDocument()
    });

    it('shows each card its own message', () => {
        renderPage()

        expect(within(getCard(1)).getByText('Matched a Crossref record.')).toBeInTheDocument()
        expect(within(getCard(1)).queryByText('The year differs from the Crossref record.')).not.toBeInTheDocument()

        expect(within(getCard(2)).getByText('The year differs from the Crossref record.')).toBeInTheDocument()
        expect(within(getCard(2)).queryByText('Matched a Crossref record.')).not.toBeInTheDocument()
    });

    it('moves focus to the Results heading when it opens', () => {
        renderPage()

        expect(screen.getByRole('heading', { name: 'Results' })).toHaveFocus()
    });
});

describe ("Results page editing", () => {
    it("opens the specific cards's form when Edit button is clicked", async () =>{
        const { user } = renderPage()

        await user.click(screen.getByRole('button', {name: "Edit reference 1"}))

        expect(within(getCard(1)).getByLabelText('Title')).toBeInTheDocument()
        expect(within(getCard(2)).queryByLabelText('Title')).not.toBeInTheDocument()
        expect(within(getCard(2)).getByRole('button', { name: 'Edit reference 2' })).toBeInTheDocument()
    });

     it('shows the new values after saving', async () => {
        const { user } = renderPage()

        await user.click(screen.getByRole('button', { name: 'Edit reference 1' }))
        const card = within(getCard(1))
        await user.clear(card.getByLabelText('Title'))
        await user.type(card.getByLabelText('Title'), 'Changed title')
        await user.clear(card.getByLabelText('Year'))
        await user.type(card.getByLabelText('Year'), '2004')
        await user.click(screen.getByRole('button', { name: 'Save changes' }))

        expect(card.getByRole('heading', { name: 'Changed title' })).toBeInTheDocument()
        expect(card.getByText('2004')).toBeInTheDocument()
        expect(card.queryByLabelText('Title')).not.toBeInTheDocument() // the form closed
    });

    it('the edited values saved after pressing edit again', async () => {
        const { user } = renderPage()

        await editTitle(user, 1, 'Changed title')
        await user.click(screen.getByRole('button', { name: 'Edit reference 1' }))

        expect(within(getCard(1)).getByLabelText('Title')).toHaveValue('Changed title')
    });

    it('keeps several edits at once', async () => {
        const { user } = renderPage()

        await editTitle(user, 1, 'First changed')
        await editTitle(user, 2, 'Second changed')

        expect(within(getCard(1)).getByRole('heading', { name: 'First changed' })).toBeInTheDocument()
        expect(within(getCard(2)).getByRole('heading', { name: 'Second changed' })).toBeInTheDocument()
    });

    it('cancel changes nothing', async () => {
        const { user } = renderPage()

        await user.click(screen.getByRole('button', { name: 'Edit reference 1' }))
        await user.type(within(getCard(1)).getByLabelText('Title'), ' extra words')
        await user.click(screen.getByRole('button', { name: 'Cancel' }))

        expect(
        within(getCard(1)).getByRole('heading', { name: 'Rhetoric and competition: Academic agonistics' }),
        ).toBeInTheDocument()
        expect(within(getCard(1)).queryByLabelText('Title')).not.toBeInTheDocument()
    });    

});

describe('ResultsPage navigation', () => {
    it('calls onBack when the Back button is clicked', async () => {
        const { user, onBack } = renderPage()

        await user.click(screen.getByRole('button', { name: 'Back to my references' }))

        expect(onBack).toHaveBeenCalledTimes(1)
    });
});