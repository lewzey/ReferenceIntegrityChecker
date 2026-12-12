export function normalizeResults(result, references) {
    let matchReference = references.find(r => String(r.id) === String(result.referenceId));
        return {
            id: String(result.referenceId),
            title: matchReference ?.title || `Reference ${result.referenceId}`,
            status: result.status,
            flags: Array.isArray(result.flags) ? result.flags : [],
            message: result.message ?? '',
            source: result.source ?? null,
            fields: result.fields ?? {},
            retrieved: result.retrieved ?? null,
            rawText: matchReference?.raw_text ?? '',
            submitted: matchReference 
            ?{
                title: matchReference.title,
                authors: matchReference.authors,
                year: matchReference.year,
                publisher: matchReference.publisher,
                doi:matchReference.doi,
            }
            :null,
        };
}