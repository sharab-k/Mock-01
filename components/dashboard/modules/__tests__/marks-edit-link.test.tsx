import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/components/dashboard/ExportClassLink', () => ({ default: () => null }))

import MarksClassDetailContent, { type ClassMark } from '../MarksClassDetailContent'

const mark = (over: Partial<ClassMark>): ClassMark => ({
  id: 'm1', student: 'Ayesha Amir', roll: '9G1', gr: 'N 145', subject: 'Physics', exam: 'Monthly', score: 12, max: 20,
  examDate: '2026-05-18', examType: 'monthly', ...over,
})

afterEach(cleanup)

describe('class marks list: opening a test again to edit it', () => {
  it('each saved mark links to the Enter Marks page for that class, subject, exam type and date', () => {
    render(<MarksClassDetailContent grade="9" section="G1" basePath="/super-admin/marks" marks={[mark({})]} />)
    const link = screen.getByRole('link', { name: /Edit Physics marks of 2026-05-18/ })
    const url = new URL(link.getAttribute('href')!, 'http://x')
    expect(url.pathname).toBe('/super-admin/marks/enter')
    expect(Object.fromEntries(url.searchParams)).toEqual({ grade: '9', section: 'G1', subject: 'Physics', type: 'monthly', date: '2026-05-18' })
    expect(screen.getByText('2026-05-18', { selector: 'td span' })).toBeTruthy()
  })

  it('a custom test has no Edit link here (it is edited from its own test page)', () => {
    render(<MarksClassDetailContent grade="9" section="G1" marks={[mark({ examType: 'custom', exam: 'Quiz 1' })]} />)
    expect(screen.queryByRole('link', { name: /^Edit / })).toBeNull()
  })
})
