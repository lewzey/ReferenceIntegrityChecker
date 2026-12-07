import './ResultCard.css'


function ResultCard({ item , index}){
    return (
        <li key={item.referenceId || index} className="result-card">
            <div className="result-card-top">
                <span className="result-number">Reference {index + 1}</span>
                <span className={`result-tag ${item.status ? 'result-tag-warn' : ''}`}>
                    {item.status ? 'Needs attention' : 'Ready'}
                </span>
            </div>

            <h3 className="result-title">{item.title || 'No title found'}</h3>

            <dl className="result-fields">
                <Field label="Authors">{item.authors?.join('; ') || 'No authors found'}</Field>
                <Field label="Year">{item.year || 'No year found'}</Field>
                <Field label="Publication">{item.publisher || 'No publication found'}</Field>
                <Field label="DOI">
                    {item.doi && (
                        <a href={`https://doi.org/${encodeURI(item.doi)}`} target="_blank" rel="noreferrer">
                            {item.doi}
                            </a>
                    )}
                </Field>
                </dl>

                {asText(item.raw_text) && (
                    <details className="result-raw">
                        <summary> Show original text</summary>
                        <p>{item.raw_text}</p>
                    </details>
                )}
        </li>
    )
}