import './ResultCard.css'
import  StatusBadge  from './StatusBadge.jsx'

function Field({ label, children }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children || <span className="preview-missing">Not found</span>}</dd>
    </>
  )
}

function ResultCard({ item , index}){
    return (
        <li className="result-card">
            <div className="result-card-top">
                <span className="result-number">Reference {index + 1}</span>
                <StatusBadge status={item.status} />
            </div>

            <h3 className="result-title">{item.title || 'No title found'}</h3>

            <dl className="result-fields">
                <Field label="Authors">{item.submitted?.authors.join('; ')}</Field>
                <Field label="Year">{item.submitted?.year }</Field>
                <Field label="Publication">{item.submitted?.publisher }</Field>
                <Field label="DOI">
                    {item.submitted?.doi && (
                        <a href={`https://doi.org/${encodeURI(item.submitted?.doi)}`} target="_blank" rel="noreferrer">
                            {item.submitted?.doi}
                            </a>
                    )}
                </Field>
                </dl>
        </li>
    )
}

export default ResultCard