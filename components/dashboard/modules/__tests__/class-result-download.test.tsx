import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import ClassResultDownload from '../ClassResultDownload'

afterEach(cleanup)
const marks = [
  { subject: 'Physics', examDate: '2026-09-04' }, { subject: 'Urdu', examDate: '2026-09-11' }, { subject: 'Biology', examDate: '2026-09-11' },
]

describe('Download result: date first, then subject', () => {
  it('offers only the subjects held on the chosen date, and the link carries the choice', () => {
    render(<ClassResultDownload grade="11" section="A" marks={marks} />)
    const date = screen.getByLabelText('Date') as HTMLSelectElement
    const subject = screen.getByLabelText('Subject') as HTMLSelectElement
    expect(subject.disabled).toBe(true)
    expect(screen.queryByRole('link', { name: /download excel/i })).toBeNull()
    fireEvent.change(date, { target: { value: '2026-09-11' } })
    expect(Array.from(subject.options).map((o) => o.value)).toEqual(['', 'Biology', 'Urdu'])
    fireEvent.change(subject, { target: { value: 'Urdu' } })
    const url = new URL(screen.getByRole('link', { name: /download excel/i }).getAttribute('href')!, 'http://x')
    expect(url.pathname).toBe('/api/marks/export')
    expect(Object.fromEntries(url.searchParams)).toEqual({ grade: '11', section: 'A', subject: 'Urdu', date: '2026-09-11' })
    // changing the date clears the subject, so an old choice can never be downloaded for the new date
    fireEvent.change(date, { target: { value: '2026-09-04' } })
    expect(screen.queryByRole('link', { name: /download excel/i })).toBeNull()
  })
})
