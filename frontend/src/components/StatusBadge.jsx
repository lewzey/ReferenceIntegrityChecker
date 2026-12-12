import './StatusBadge.css'
import { STATUS_LABELS } from '../utils/status.js'

export function StatusBadge({ status }) {
    const statusInfo = STATUS_LABELS[status] || { label: 'Unknown status', icon: 'X' }
    const modifier = STATUS_LABELS[status] ? status : 'unknown'

    return (
        <span className={`status-badge status-badge-${modifier}`}>
            <span className="status-badge-icon" aria-hidden="true">{statusInfo.icon}</span>
            <span className="status-badge-label">{statusInfo.label}</span>
        </span>
    )
}

export default StatusBadge