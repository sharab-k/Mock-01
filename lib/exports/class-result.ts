import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchAllRows } from '@/lib/db/fetch-all'
import { letterGrade } from '@/lib/marks/letter-grade'
import type { Database } from '@/types/supabase'

export type ClassResultRow = {
  serial: number
  gr: string
  roll: string
  name: string
  exam: string
  obtained: number | null
  total: number | null
  percentage: string
  grade: string
}

const EXAM_LABEL: Record<string, string> = { monthly: 'Monthly', half_yearly: 'Half-Yearly', final: 'Final' }

/**
 * The result of one test: every active student of a class section with their mark in one subject on one date.
 * A student with no saved mark is still listed ("Not entered"), so the sheet is the whole class. A student with
 * two kinds of exam on the same day and subject gets one row for each. Returns the number of marks found so the
 * caller can tell "nothing was held that day" apart from an empty class.
 */
export async function fetchClassResultRows(
  supabase: SupabaseClient<Database>,
  grade: string,
  section: string,
  subject: string,
  examDate: string,
): Promise<{ rows: ClassResultRow[]; marked: number }> {
  const students = await fetchAllRows((from, to) =>
    supabase
      .from('students')
      .select('id, roll_number, gr_number, full_name')
      .eq('grade_level', grade)
      .eq('section', section)
      .eq('status', 'active')
      .is('deleted_at', null)
      .order('list_sort', { ascending: true })
      .order('id')
      .range(from, to),
  )
  if (students.length === 0) return { rows: [], marked: 0 }

  // Only students who take this subject belong on its sheet; an exam they missed reads "Absent".
  const [{ data: subjectRows }, { data: absences }] = await Promise.all([
    supabase.from('subjects').select('id, type, grade_level').eq('name', subject).eq('grade_level', grade).is('deleted_at', null),
    supabase.from('mark_absences').select('student_id').eq('subject', subject).eq('exam_date', examDate).in('student_id', students.map((s) => s.id)),
  ])
  const chosen = subjectRows?.[0]
  const links = chosen
    ? await supabase.from(chosen.type === 'elected' ? 'student_subject_enrollments' : 'student_subject_exclusions').select('student_id').eq('subject_id', chosen.id)
    : null
  const linked = new Set((links?.data ?? []).map((l) => l.student_id))
  const takes = (id: string) => !chosen || (chosen.type === 'elected' ? linked.has(id) : !linked.has(id))
  const absent = new Set((absences ?? []).map((a) => a.student_id))

  const marks = await fetchAllRows((from, to) =>
    supabase
      .from('marks')
      .select('student_id, exam_type, score, max_score, tests(title)')
      .in('student_id', students.map((s) => s.id))
      .eq('subject', subject)
      .eq('exam_date', examDate)
      .order('id')
      .range(from, to),
  )

  const byStudent = new Map<string, typeof marks>()
  for (const m of marks) byStudent.set(m.student_id, [...(byStudent.get(m.student_id) ?? []), m])

  const rows: ClassResultRow[] = []
  students.filter((s) => takes(s.id) || byStudent.has(s.id)).forEach((s, i) => {
    const base = { serial: i + 1, gr: (s.gr_number ?? '').trim(), roll: s.roll_number, name: s.full_name.trim() }
    const own = byStudent.get(s.id)
    if (!own) {
      rows.push({ ...base, exam: '', obtained: null, total: null, percentage: '', grade: absent.has(s.id) ? 'Absent' : 'Not entered' })
      return
    }
    for (const m of own) {
      rows.push({
        ...base,
        exam: m.exam_type === 'custom' && m.tests?.title ? m.tests.title : (EXAM_LABEL[m.exam_type] ?? m.exam_type),
        obtained: m.score,
        total: m.max_score,
        percentage: `${Math.round((m.score / m.max_score) * 1000) / 10}%`,
        grade: letterGrade(m.score, m.max_score),
      })
    }
  })
  return { rows, marked: marks.length }
}
