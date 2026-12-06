import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import TextArea from './TextArea.jsx'

describe('TextArea', () => {
  it('is labelled so it can be found by its label', () => {
    render(<TextArea id="refs" label="Reference list" />)
    expect(screen.getByLabelText('Reference list')).toBeInTheDocument()
  })

  it('links the hint for screen readers', () => {
    render(<TextArea id="refs" label="Reference list" hint="One per line." />)
    expect(screen.getByLabelText('Reference list')).toHaveAccessibleDescription('One per line.')
  })

  it('shows an error, marks the box invalid and links the error', () => {
    render(<TextArea id="refs" label="Reference list" hint="One per line." error="Required." />)
    const box = screen.getByLabelText('Reference list')
    expect(box).toHaveAttribute('aria-invalid', 'true')
    expect(box).toHaveAccessibleDescription('One per line. Required.')
    expect(screen.getByText('Required.')).toBeInTheDocument()
  })

  it('is not marked invalid without an error', () => {
    render(<TextArea id="refs" label="Reference list" />)
    expect(screen.getByLabelText('Reference list')).not.toHaveAttribute('aria-invalid')
  })
})
