import { fetchSubjectFilter } from '@/lib/marks/assigned-fetch'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { tierOf, type Tier } from '@/lib/marks/tier'
import { letterGrade } from '@/lib/marks/letter-grade'

const EXAM_LABEL: Record<string, string> = { monthly: 'Monthly', half_yearly: 'Half-Yearly', final: 'Final' }

export type AttStatus = 'Present' | 'Late' | 'Absent' | 'Leave'

export type ChildAcademicData = {
  gradeVal: string
  tier: Tier | null
  attendancePct: number
  avgScore: number
  marks: { subject: string; exam: string; date: string; score: number; max: number; grade: string }[]
  attendance: { day: string; date: string; status: AttStatus; /** First Year's subject-wise records only; '' for whole-day. */ subject: string }[]
  monthlyTrend: { month: string; attendance: number; avgScore: number }[]
}

export function monthBuckets(n: number): { label: string; start: Date; end: Date }[] {
  return Array.from({ length: n }, (_, i) => {
    const offset = n - 1 - i
    const start = new Date()
    start.setUTCDate(1)
    start.setUTCHours(0, 0, 0, 0)
    start.setUTCMonth(start.getUTCMonth() - offset)
    const end = new Date(start)
    end.setUTCMonth(end.getUTCMonth() + 1)
    return { label: start.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), start, end }
  })
}

function inRange(iso: string, start: Date, end: Date): boolean {
  const t = new Date(iso).getTime()
  return t >= start.getTime() && t < end.getTime()
}

// Shared by the parent dashboard's sibling switcher (Phase 5) and every
// student-view screen (Phase 6, reached through the parent's own session for
// one specific linked child) so the two surfaces can never quietly disagree
// on how "attendance %" or "average score" is computed. Runs on the caller's
// own RLS-scoped client — parent_read_linked_children_* policies are what
// actually authorize this read, not application logic.
export async function fetchChildAcademicData(supabase: SupabaseClient<Database>, studentId: string): Promise<ChildAcademicData> {
  const [attendanceRes, marksRes] = await Promise.all([
    supabase.from('attendance_records').select('class_date, status, subject').eq('student_id', studentId).order('class_date', { ascending: false }),
    supabase.from('marks').select('subject, exam_type, score, max_score, exam_date, tests(title)').eq('student_id', studentId).order('exam_date', { ascending: false }),
  ])

  const attRows = attendanceRes.data ?? []
  // Approved leave is excused: shown, but not counted as a day the student could have attended.
  const counted = attRows.filter((r) => r.status !== 'leave')
  const attended = counted.filter((r) => r.status === 'present' || r.status === 'late').length
  const attendancePct = counted.length > 0 ? Math.round((attended / counted.length) * 100) : 0

  const attendance = attRows.slice(0, 5).reverse().map((r) => ({
    day: new Date(`${r.class_date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }),
    date: new Date(`${r.class_date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
    status: (r.status === 'present' ? 'Present' : r.status === 'late' ? 'Late' : r.status === 'leave' ? 'Leave' : 'Absent') as AttStatus,
    subject: r.subject,
  }))

  // The student has been authorised by now: RLS returned their rows.
  const takes = await fetchSubjectFilter(studentId)
  const markRows = (marksRes.data ?? []).filter((m) => takes(m.subject))
  const avgScore = markRows.length > 0 ? Math.round(markRows.reduce((a, m) => a + (m.score / m.max_score) * 100, 0) / markRows.length) : 0
  const marks = markRows.map((m) => ({
    subject: m.subject,
    exam: m.exam_type === 'custom' && m.tests?.title ? m.tests.title : (EXAM_LABEL[m.exam_type] ?? m.exam_type),
    date: new Date(`${m.exam_date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
    score: m.score,
    max: m.max_score,
    grade: letterGrade(m.score, m.max_score),
  }))

  const buckets = monthBuckets(5)
  const monthlyTrend = buckets.map((b) => {
    const attInMonth = attRows.filter((r) => inRange(`${r.class_date}T00:00:00Z`, b.start, b.end))
    const countedInMonth = attInMonth.filter((r) => r.status !== 'leave')
    const attendedInMonth = countedInMonth.filter((r) => r.status === 'present' || r.status === 'late').length
    const attendance = countedInMonth.length > 0 ? Math.round((attendedInMonth / countedInMonth.length) * 100) : 0

    const marksInMonth = markRows.filter((m) => inRange(`${m.exam_date}T00:00:00Z`, b.start, b.end))
    const avgScoreInMonth = marksInMonth.length > 0
      ? Math.round(marksInMonth.reduce((a, m) => a + (m.score / m.max_score) * 100, 0) / marksInMonth.length)
      : 0

    return { month: b.label, attendance, avgScore: avgScoreInMonth }
  })

  return {
    gradeVal: markRows.length > 0 ? letterGrade(avgScore, 100) : '—',
    tier: markRows.length > 0 ? tierOf(avgScore) : null,
    attendancePct,
    avgScore,
    marks,
    attendance,
    monthlyTrend,
  }
}
