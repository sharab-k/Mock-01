// Report card arithmetic, free of Supabase so it can be tested.
import { assignedSubjects, subjectFilter, type GradeSubject } from '@/lib/marks/assigned'
import { letterGrade } from '@/lib/marks/letter-grade'

export type CardStudentInput = { id: string; fullName: string; rollNumber: string; grNumber: string | null }
export type CardMark = { studentId: string; subject: string; score: number; maxScore: number; examDate: string; remarks: string | null }
export type CardAbsence = { studentId: string; subject: string; examDate: string; remarks: string | null }

export type CardLine = {
  subject: string
  obtained: number
  total: number
  /** null when there is no score to work from. */
  percentage: number | null
  grade: string
  absences: number
  remarks: string
}
export type ReportCard = CardStudentInput & { lines: CardLine[]; obtained: number; total: number; percentage: number | null; grade: string }

/** 'all' for the consolidated card, or a month as YYYY-MM. */
export type CardPeriod = string

const round1 = (n: number) => Math.round(n * 10) / 10
const key = (name: string) => name.trim().toLowerCase()

export function buildReportCards(input: {
  students: CardStudentInput[]
  subjects: GradeSubject[]
  enrollments: { studentId: string; subjectId: string }[]
  exclusions: { studentId: string; subjectId: string }[]
  marks: CardMark[]
  absences: CardAbsence[]
  period: CardPeriod
}): ReportCard[] {
  const inPeriod = (date: string) => input.period === 'all' || date.startsWith(input.period)
  const marks = input.marks.filter((m) => inPeriod(m.examDate))
  const absences = input.absences.filter((a) => inPeriod(a.examDate))

  return input.students.map((student) => {
    const enrolled = new Set(input.enrollments.filter((e) => e.studentId === student.id).map((e) => e.subjectId))
    const excluded = new Set(input.exclusions.filter((e) => e.studentId === student.id).map((e) => e.subjectId))
    const mine = marks.filter((m) => m.studentId === student.id)
    const missed = absences.filter((a) => a.studentId === student.id)
    const takes = subjectFilter(input.subjects, enrolled, excluded)
    // Assigned subjects, plus any saved under a name the grade's list has never had.
    const names = new Map<string, string>()
    for (const name of [...assignedSubjects(input.subjects, enrolled, excluded), ...[...mine, ...missed].map((x) => x.subject).filter(takes)]) {
      if (!names.has(key(name))) names.set(key(name), name)
    }
    const lines = Array.from(names.values())
      .sort((a, b) => a.localeCompare(b))
      .map((subject): CardLine => {
        const own = mine.filter((m) => key(m.subject) === key(subject))
        const away = missed.filter((a) => key(a.subject) === key(subject))
        const obtained = own.reduce((n, m) => n + m.score, 0)
        const total = own.reduce((n, m) => n + m.maxScore, 0)
        const remarks = [...own, ...away].sort((a, b) => b.examDate.localeCompare(a.examDate)).map((x) => x.remarks?.trim()).filter(Boolean)
        return {
          subject, obtained, total,
          percentage: total > 0 ? round1((obtained / total) * 100) : null,
          grade: total > 0 ? letterGrade(obtained, total) : away.length > 0 ? 'Absent' : '—',
          absences: away.length,
          remarks: remarks[0] ?? '',
        }
      })
    // Absent exams carry no marks either way, so they never pull the percentage down.
    const obtained = lines.reduce((n, l) => n + l.obtained, 0)
    const total = lines.reduce((n, l) => n + l.total, 0)
    return {
      ...student, lines, obtained, total,
      percentage: total > 0 ? round1((obtained / total) * 100) : null,
      grade: total > 0 ? letterGrade(obtained, total) : '—',
    }
  })
}
