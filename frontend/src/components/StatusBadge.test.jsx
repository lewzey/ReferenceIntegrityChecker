import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import StatusBadge from './StatusBadge.jsx'
import { STATUS_LABELS } from '../utils/status.js'

describe('StatusBadgeTesting', () => {
    it('shows the label for every known status badge', () => {
        for (const [status, { label }] of Object.entries(STATUS_LABELS)) {
            const {unmount} = render(<StatusBadge status={status} />)
            expect(screen.getByText(label)).toBeInTheDocument()
            unmount()
        }
    });

    it('shows "Unknown status" for not recognized status', () => {
        render(<StatusBadge status="not-a-recognized-status" />)
        expect(screen.getByText('Unknown status')).toBeInTheDocument()
    });

    it('shows hides the icon from the readers', () => {
        const {container} = render(<StatusBadge status="confirmed_match" />)
        expect(container.querySelector(".status-badge-icon")).toHaveAttribute("aria-hidden", "true")
    });


});
