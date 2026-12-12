import './StatusBadge.css'
import { STATUS_LABELS } from '../utils/status.js'

// The badge that shows the status of a reference
export function StatusBadge({ status }) {
    const statusInfo = STATUS_LABELS[status] || { label: 'Unknown status' }
    const modifier = STATUS_LABELS[status] ? status : 'unknown'

    return (
        <span className={`status-badge status-badge-${modifier}`}>
            <span className="status-badge-label">{statusInfo.label}</span>
        </span>
    )
}

export default StatusBadge