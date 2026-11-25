import { createClient } from '@/lib/supabase/server'
import { fetchAllRows } from '@/lib/db/fetch-all'

const EXAM_TYPE_LABEL: Record<string, string> = {
  monthly: 'Monthly',
  half_yearly: 'Half-Yearly',
  final: 'Final',
}

export type ClassMark = {
  id: string
  student: string
  roll: string
  gr: string | null
  subject: string
  exam: string
  score: number
  max: number
  /** the day the test was held (YYYY-MM-DD) and its type — together they let a test be opened again for editing */
  examDate: string
  examType: string
}

export async function fetchClassMarks(grade: string, section: string): Promise<ClassMark[]> {
  const supabase = await createClient()

  const { data: students } = await supabase
    .from('students')
    .select('id, roll_number, gr_number, full_name')
    .eq('grade_level', grade)
    .eq('section', section)
    .is('deleted_at', null)
    .eq('status', 'active')
    .order('list_sort', { ascending: true })

  const studentIds = (students ?? []).map((s) => s.id)
  if (studentIds.length === 0) return []

  // A class accumulates far more than 1,000 marks (50 students × subjects × tests),
  // so page through them rather than relying on a single capped request.
  const marks = await fetchAllRows((from, to) =>
    supabase
      .from('marks')
      .select('id, student_id, subject, exam_type, exam_date, score, max_score, tests(title)')
      .in('student_id', studentIds)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to),
  )

  const studentById = new Map((students ?? []).map((s) => [s.id, s]))

  return marks.map((m) => {
    const student = studentById.get(m.student_id)
    return {
      id: m.id,
      student: student?.full_name ?? 'Unknown',
      roll: student?.roll_number ?? '—',
      gr: student?.gr_number ?? null,
      subject: m.subject,
      exam: m.exam_type === 'custom' && m.tests?.title ? m.tests.title : (EXAM_TYPE_LABEL[m.exam_type] ?? m.exam_type),
      score: m.score,
      max: m.max_score,
      examDate: m.exam_date,
      examType: m.exam_type,
    }
  })
}
