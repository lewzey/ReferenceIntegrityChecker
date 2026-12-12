import { describe, expect, it } from 'vitest'
import { normalizeResults } from './resultsUtils.js'

const references = [
    {id: 1, 
    title: 'Reference One', 
    authors: ['Author A'], 
    year: 2020, 
    publisher: 'Publisher A', 
    doi: '10.1234/ref1'
    },
]

const result = {
    referenceId: 1,
    status: 'confirmed_match',
    flags: ['incomplete'],
    message: 'The DOI and details match a Crossref record.',
    retrieved: {
        authors: ['Author A'],
        title: 'Reference One',
        year: 2020,
        publisher: 'Publisher A',
        doi: '10.1234/ref1'
    },
    source:{
        name: 'Crossref',
        url: 'https://doi.org/10.1234/ref1'
    },
    fields: {
        title: 'match',
        authors: 'match', 
    },
}

describe('normalizeResults', () => { 
    it ('a normal result with a matching reference', () => {
        const normalized = normalizeResults(result, references);
        expect(normalized.id).toBe('1');
        expect(normalized.title).toBe('Reference One');
        expect(normalized.status).toBe('confirmed_match');
        expect(normalized.submitted).toEqual({
            doi: '10.1234/ref1',
            title: 'Reference One',
            authors: ['Author A'],
            year: 2020,
            publisher: 'Publisher A',
        });
    });

    it ('a result with no matching reference', () => {
        let updatedResult = {...result, referenceId: 99};
        const noMatchResult = normalizeResults(updatedResult, references);
        expect(noMatchResult.title).toBe('Reference 99');
        expect(noMatchResult.submitted).toBe(null);
    });

    it ("a result with no flags", () => {
        const {flags, ...noFlagResult} = result;
        const normalized = normalizeResults(noFlagResult, references);
        expect(normalized.flags).toEqual([]);
    });

});

