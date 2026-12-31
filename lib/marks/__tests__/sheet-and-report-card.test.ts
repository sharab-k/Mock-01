import { describe, expect, it } from 'vitest'
import { sheetChanges, EMPTY_ROW } from '../sheet'
import { subjectFilter, type GradeSubject } from '../assigned'
import { buildReportCards } from '@/lib/reports/report-card'
import { renderReportCardsPdf } from '@/lib/reports/report-card-pdf'

const subjects: GradeSubject[] = [
  { id: 'm', name: 'Mathematics', type: 'compulsory', deleted: false },
  { id: 'b', name: 'Biology', type: 'elected', deleted: false },
  { id: 'c', name: 'Computer Science', type: 'elected', deleted: false },
]

describe('sheetChanges', () => {
  it('sends only changed rows and never turns absent into zero', () => {
    const saved = { a: { ...EMPTY_ROW, score: '5' }, b: { ...EMPTY_ROW, score: '7' }, c: { ...EMPTY_ROW, score: '8' } }
    const rows = { a: saved.a, b: { score: '', absent: true, remarks: '' }, c: EMPTY_ROW, d: { ...EMPTY_ROW, score: '0' } }
    expect(sheetChanges(['a', 'b', 'c', 'd', 'e'], saved, rows)).toEqual({
      scores: [{ studentId: 'd', score: 0, remarks: '' }],
      absent: [{ studentId: 'b', remarks: '' }],
      cleared: ['c'],
    })
  })
})

describe('a corrected total', () => {
  it('rewrites every saved score, leaving absent and blank rows alone', () => {
    const saved = { a: { ...EMPTY_ROW, score: '40' }, b: { score: '', absent: true, remarks: '' } }
    expect(sheetChanges(['a', 'b', 'c'], saved, saved, true)).toEqual({ scores: [{ studentId: 'a', score: 40, remarks: '' }], absent: [], cleared: [] })
  })
})

describe('report card subject names', () => {
  it('matches spelling loosely and keeps marks saved under an unlisted name', () => {
    const [card] = buildReportCards({
      students: [{ id: 's', fullName: 'Test Student', rollNumber: '11-A-001', grNumber: null }],
      subjects, enrollments: [], exclusions: [], absences: [], period: 'all',
      marks: [
        { studentId: 's', subject: 'mathematics ', score: 40, maxScore: 50, examDate: '2026-08-10', remarks: null },
        { studentId: 's', subject: 'Drawing', score: 8, maxScore: 10, examDate: '2026-08-10', remarks: null },
        { studentId: 's', subject: 'Biology', score: 0, maxScore: 50, examDate: '2026-08-10', remarks: null },
      ],
    })
    expect(card.lines.map((l) => [l.subject, l.obtained, l.total])).toEqual([['Drawing', 8, 10], ['Mathematics', 40, 50]])
  })
})

describe('report cards', () => {
  const cards = buildReportCards({
    students: [{ id: 's', fullName: 'Test Student', rollNumber: '11-A-001', grNumber: null }],
    subjects,
    enrollments: [{ studentId: 's', subjectId: 'b' }],
    exclusions: [],
    marks: [
      { studentId: 's', subject: 'Mathematics', score: 40, maxScore: 50, examDate: '2026-08-10', remarks: 'Good' },
      { studentId: 's', subject: 'Computer Science', score: 0, maxScore: 50, examDate: '2026-08-10', remarks: null },
      { studentId: 's', subject: 'Mathematics', score: 10, maxScore: 50, examDate: '2026-09-10', remarks: null },
    ],
    absences: [{ studentId: 's', subject: 'Biology', examDate: '2026-08-11', remarks: null }],
    period: '2026-08',
  })

  it('lists assigned subjects only and leaves absences out of the percentage', () => {
    expect(cards[0].lines.map((l) => [l.subject, l.grade === 'Absent', l.percentage])).toEqual([
      ['Biology', true, null],
      ['Mathematics', false, 80],
    ])
    expect(cards[0].percentage).toBe(80)
  })

  it('hides unassigned subjects from portals but keeps unknown names', () => {
    const takes = subjectFilter(subjects, new Set(['b']), new Set())
    expect([takes('Biology'), takes('Computer Science'), takes('Old Upload Subject')]).toEqual([true, false, true])
  })

  it('renders a PDF even with characters the font cannot draw', async () => {
    const bytes = await renderReportCardsPdf([{ ...cards[0], fullName: 'Ali علي' }], { grade: '11', section: 'A', periodLabel: 'August 2026' })
    expect(bytes.length).toBeGreaterThan(1000)
  })
})
