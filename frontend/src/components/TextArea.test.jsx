import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import TextArea from './TextArea.jsx'

describe('TextArea', () => {
    it('is a plain box, no hint or error', () => {
        render(<TextArea id="refs" label="Reference list" />)
        const box = screen.getByLabelText('Reference list')
        expect(box).not.toHaveAccessibleDescription()
        expect(box).not.toHaveAttribute('aria-invalid')
        expect(box).not.toHaveAttribute('aria-describedby')
    })

    it('links the hint for screen readers', () => {
        render(<TextArea id="refs" label="Reference list" hint="One per line." />)
        const box = screen.getByLabelText('Reference list')
        expect(box).toHaveAccessibleDescription('One per line.')
    })

    it('links the error for screen readers', () => {
        render(<TextArea id="refs" label="Reference list" error="Please paste at least one reference." />)
        const box = screen.getByLabelText('Reference list')
        expect(box).toHaveAccessibleDescription('Please paste at least one reference.')
        expect(box).toHaveAttribute('aria-invalid', 'true')
    })

    it('links both hint and error for screen readers', () => {
        render(<TextArea id="refs" label="Reference list" hint="One per line." error="Please paste at least one reference." />)
        const box = screen.getByLabelText('Reference list')
        expect(box).toHaveAccessibleDescription('One per line. Please paste at least one reference.')
        expect(box).toHaveAttribute('aria-describedby', 'refs-hint refs-error')
        expect(box).toHaveAttribute('aria-invalid', 'true')
    })
})