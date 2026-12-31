import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchAllRows } from '@/lib/db/fetch-all'
import type { Database } from '@/types/supabase'
import { buildReportCards, type CardPeriod, type ReportCard } from './report-card'

/** A whole class's report cards for one month or all exams. Runs on the caller's client, so RLS applies. */
export async function fetchClassReportCards(
  supabase: SupabaseClient<Database>,
  grade: string,
  section: string,
  period: CardPeriod,
): Promise<{ cards: ReportCard[]; months: string[] }> {
  const students = await fetchAllRows((from, to) =>
    supabase.from('students').select('id, full_name, roll_number, gr_number')
      .eq('grade_level', grade).eq('section', section).eq('status', 'active').is('deleted_at', null)
      .order('list_sort', { ascending: true }).order('id').range(from, to))
  if (students.length === 0) return { cards: [], months: [] }
  const ids = students.map((s) => s.id)

  const [subjects, enrollments, exclusions, marks, absences] = await Promise.all([
    supabase.from('subjects').select('id, name, type, deleted_at').eq('grade_level', grade),
    fetchAllRows((from, to) => supabase.from('student_subject_enrollments').select('student_id, subject_id').in('student_id', ids).order('student_id').order('subject_id').range(from, to)),
    fetchAllRows((from, to) => supabase.from('student_subject_exclusions').select('student_id, subject_id').in('student_id', ids).order('student_id').order('subject_id').range(from, to)),
    fetchAllRows((from, to) => supabase.from('marks').select('student_id, subject, score, max_score, exam_date, remarks').in('student_id', ids).order('id').range(from, to)),
    fetchAllRows((from, to) => supabase.from('mark_absences').select('student_id, subject, exam_date, remarks').in('student_id', ids).order('id').range(from, to)),
  ])

  const months = Array.from(new Set([...marks, ...absences].map((m) => m.exam_date.slice(0, 7)))).sort().reverse()
  const cards = buildReportCards({
    students: students.map((s) => ({ id: s.id, fullName: s.full_name.trim(), rollNumber: s.roll_number, grNumber: s.gr_number?.trim() || null })),
    subjects: (subjects.data ?? []).map((s) => ({ id: s.id, name: s.name, type: s.type, deleted: !!s.deleted_at })),
    enrollments: enrollments.map((e) => ({ studentId: e.student_id, subjectId: e.subject_id })),
    exclusions: exclusions.map((e) => ({ studentId: e.student_id, subjectId: e.subject_id })),
    marks: marks.map((m) => ({ studentId: m.student_id, subject: m.subject, score: m.score, maxScore: m.max_score, examDate: m.exam_date, remarks: m.remarks })),
    absences: absences.map((a) => ({ studentId: a.student_id, subject: a.subject, examDate: a.exam_date, remarks: a.remarks ?? null })),
    period,
  })
  return { cards, months }
}
