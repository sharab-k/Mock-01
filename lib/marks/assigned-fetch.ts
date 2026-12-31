import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { subjectFilter } from './assigned'

// Call only after the caller has been authorised to read this student: parents cannot read the
// subject tables themselves, so this uses the service-role client.
export async function fetchSubjectFilter(studentId: string): Promise<(subject: string) => boolean> {
  const admin = createAdminClient()
  const { data: student } = await admin.from('students').select('grade_level').eq('id', studentId).maybeSingle()
  if (!student) return () => true
  const [subjects, enrolled, excluded] = await Promise.all([
    admin.from('subjects').select('id, name, type, deleted_at').eq('grade_level', student.grade_level),
    admin.from('student_subject_enrollments').select('subject_id').eq('student_id', studentId),
    admin.from('student_subject_exclusions').select('subject_id').eq('student_id', studentId),
  ])
  return subjectFilter(
    (subjects.data ?? []).map((s) => ({ id: s.id, name: s.name, type: s.type, deleted: !!s.deleted_at })),
    new Set((enrolled.data ?? []).map((r) => r.subject_id)),
    new Set((excluded.data ?? []).map((r) => r.subject_id)),
  )
}
