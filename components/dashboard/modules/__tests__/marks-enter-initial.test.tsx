import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const fetchExisting = vi.fn()
vi.mock('@/lib/actions/mark-sheet', () => ({
  saveMarkSheetAction: vi.fn(),
  fetchMarkSheetAction: (...a: unknown[]) => fetchExisting(...a),
}))
vi.mock('@/components/dashboard/modules/MarksBulkUploadModal', () => ({ default: () => null }))

import MarksEnterContent from '../MarksEnterContent'

afterEach(() => { cleanup(); fetchExisting.mockReset() })

const roster = [{ id: 's1', full_name: 'Ayesha Amir', gr_number: 'N 145', roll_number: '9G1', grade: '9', section: 'G1' }]
const subjects = [{ id: 'p', name: 'Physics', gradeLevel: '9' }, { id: 'e', name: 'English', gradeLevel: '9' }]

describe('Enter Marks opened from a class\'s "Edit" link', () => {
  it('opens on that class, subject, exam type and date and fills in the saved marks', async () => {
    fetchExisting.mockResolvedValue({ ok: true, entries: [{ studentId: 's1', score: 12, maxScore: 20, absent: false, remarks: '' }] })
    render(<MarksEnterContent roster={roster as never} subjects={subjects as never} initial={{ grade: '9', section: 'G1', subject: 'Physics', examType: 'half_yearly', examDate: '2026-05-18' }} />)
    await waitFor(() => expect(fetchExisting).toHaveBeenCalledWith({ grade: '9', section: 'G1', subject: 'Physics', examType: 'half_yearly', examDate: '2026-05-18' }))
    await waitFor(() => expect((screen.getByLabelText('Marks for Ayesha Amir') as HTMLInputElement).value).toBe('12'))
    expect((screen.getByDisplayValue('2026-05-18') as HTMLInputElement).type).toBe('date')
  })
})
