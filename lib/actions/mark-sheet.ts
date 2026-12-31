'use server'

import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { logAction } from '@/lib/audit/log'
import { refuseInactiveStudents } from '@/lib/students/inactive-guard'
import { queueGradeAlerts } from '@/lib/notifications/send-notification'
import { termForDate } from '@/lib/marks/term'
import type { Database } from '@/types/supabase'

type Db = SupabaseClient<Database>

async function requireMarksCaller(supabaseOverride?: Db) {
  const supabase = supabaseOverride ?? await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { supabase, userId: null, authorized: false as const }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  return { supabase, userId: user.id, authorized: !!profile && ['marks_admin', 'super_admin'].includes(profile.role) }
}

const EXAM_LABEL = { monthly: 'Monthly', half_yearly: 'Half-Yearly', final: 'Final' } as const
const examType = z.enum(['monthly', 'half_yearly', 'final'])
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const remarks = z.string().max(200)

const SheetKey = z.object({
  grade: z.string().min(1).max(20),
  section: z.string().min(1).max(20),
  subject: z.string().min(1).max(100),
  examType,
  examDate: isoDate,
})

export type SavedSheetEntry = { studentId: string; score: number | null; maxScore: number | null; absent: boolean; remarks: string }

/** Everything already saved for one class, subject, exam and date. */
export async function fetchMarkSheetAction(input: z.infer<typeof SheetKey>, supabaseOverride?: Db) {
  const parsed = SheetKey.safeParse(input)
  if (!parsed.success) return { ok: false as const, error: 'Invalid request.' }
  const { supabase, authorized } = await requireMarksCaller(supabaseOverride)
  if (!authorized) return { ok: false as const, error: 'Not authorized.' }
  const { grade, section, subject, examType: type, examDate } = parsed.data

  const { data: students } = await supabase.from('students').select('id').eq('grade_level', grade).eq('section', section).is('deleted_at', null)
  const ids = (students ?? []).map((s) => s.id)
  if (ids.length === 0) return { ok: true as const, entries: [] as SavedSheetEntry[], notTaking: [] as string[] }

  // Who in this class does not take the subject: they are left off the sheet.
  const { data: chosen } = await supabase.from('subjects').select('id, type').eq('grade_level', grade).eq('name', subject).is('deleted_at', null).maybeSingle()
  let notTaking: string[] = []
  if (chosen) {
    const elected = chosen.type === 'elected'
    const links = await supabase.from(elected ? 'student_subject_enrollments' : 'student_subject_exclusions').select('student_id').eq('subject_id', chosen.id).in('student_id', ids)
    if (links.error) return { ok: false as const, error: 'Could not load who takes this subject.' }
    const linked = new Set((links.data ?? []).map((l) => l.student_id))
    notTaking = ids.filter((id) => linked.has(id) !== elected)
  }

  const [marks, absences] = await Promise.all([
    supabase.from('marks').select('student_id, score, max_score, remarks').eq('subject', subject).eq('exam_type', type).eq('exam_date', examDate).is('test_id', null).in('student_id', ids),
    supabase.from('mark_absences').select('student_id, remarks').eq('subject', subject).eq('exam_type', type).eq('exam_date', examDate).is('test_id', null).in('student_id', ids),
  ])
  if (marks.error || absences.error) return { ok: false as const, error: 'Could not load saved marks.' }

  const entries: SavedSheetEntry[] = [
    ...(marks.data ?? []).map((m) => ({ studentId: m.student_id, score: m.score, maxScore: m.max_score, absent: false, remarks: m.remarks ?? '' })),
    ...(absences.data ?? []).map((a) => ({ studentId: a.student_id, score: null, maxScore: null, absent: true, remarks: a.remarks ?? '' })),
  ]
  return { ok: true as const, entries, notTaking }
}

const SaveSchema = SheetKey.extend({
  maxScore: z.number().int().min(1).max(1000),
  scores: z.array(z.object({ studentId: z.string().uuid(), score: z.number().int().min(0), remarks })).max(500),
  absent: z.array(z.object({ studentId: z.string().uuid(), remarks })).max(500),
  cleared: z.array(z.string().uuid()).max(500),
})

/**
 * Saves the changed rows of one sheet. A score replaces any "absent" for that student,
 * "absent" replaces any score, and a cleared row removes both. Edited scores keep
 * their history.
 */
export async function saveMarkSheetAction(input: z.infer<typeof SaveSchema>, supabaseOverride?: Db) {
  const parsed = SaveSchema.safeParse(input)
  if (!parsed.success) return { ok: false as const, error: 'Invalid marks sheet.' }
  const { supabase, userId, authorized } = await requireMarksCaller(supabaseOverride)
  if (!authorized || !userId) return { ok: false as const, error: 'Not authorized.' }

  const { grade, section, subject, examType: type, examDate, maxScore, scores, absent, cleared } = parsed.data
  const today = new Date().toISOString().slice(0, 10)
  if (examDate > today) return { ok: false as const, error: 'Exam date cannot be in the future.' }
  if (scores.some((s) => s.score > maxScore)) return { ok: false as const, error: 'A score is above the total marks.' }

  const inactive = await refuseInactiveStudents(supabase, [...scores, ...absent].map((e) => e.studentId))
  if (inactive) return { ok: false as const, error: inactive }

  const failed = { ok: false as const, error: 'Could not save the marks. Please try again.' }
  const term = termForDate(examDate)
  const ids = [...scores.map((s) => s.studentId), ...absent.map((a) => a.studentId), ...cleared]
  if (ids.length === 0) return { ok: true as const, saved: 0 }

  const { data: existing, error: readError } = await supabase.from('marks').select('id, student_id, score')
    .eq('subject', subject).eq('exam_type', type).eq('exam_date', examDate).is('test_id', null).in('student_id', ids)
  if (readError) return failed
  const byStudent = new Map((existing ?? []).map((m) => [m.student_id, m]))

  const inserts = scores.filter((s) => !byStudent.has(s.studentId))
  if (inserts.length > 0) {
    const { error } = await supabase.from('marks').insert(inserts.map((s) => ({
      student_id: s.studentId, subject, exam_type: type, term, exam_date: examDate, score: s.score, max_score: maxScore, remarks: s.remarks || null, recorded_by: userId,
    })))
    if (error) return failed
  }

  const updates = scores.filter((s) => byStudent.has(s.studentId))
  const results = await Promise.all(updates.map((s) => supabase.from('marks').update({ score: s.score, max_score: maxScore, remarks: s.remarks || null }).eq('id', byStudent.get(s.studentId)!.id)))
  if (results.some((r) => r.error)) return failed
  const edited = updates.filter((s) => byStudent.get(s.studentId)!.score !== s.score)
  if (edited.length > 0) {
    const { error } = await supabase.from('marks_edit_history').insert(edited.map((s) => ({
      mark_id: byStudent.get(s.studentId)!.id, previous_score: byStudent.get(s.studentId)!.score, new_score: s.score, edited_by: userId,
    })))
    if (error) return failed
  }

  // A score ends an "absent"; "absent" and a cleared row remove the score.
  const noAbsence = [...scores.map((s) => s.studentId), ...cleared]
  if (noAbsence.length > 0) {
    const { error } = await supabase.from('mark_absences').delete().eq('subject', subject).eq('exam_type', type).eq('exam_date', examDate).is('test_id', null).in('student_id', noAbsence)
    if (error) return failed
  }
  const removeMarks = [...absent.map((a) => a.studentId), ...cleared].flatMap((id) => byStudent.get(id)?.id ?? [])
  if (removeMarks.length > 0) {
    const { error } = await supabase.from('marks').delete().in('id', removeMarks)
    if (error) return failed
  }
  if (absent.length > 0) {
    const { error: clearError } = await supabase.from('mark_absences').delete().eq('subject', subject).eq('exam_type', type).eq('exam_date', examDate).is('test_id', null).in('student_id', absent.map((a) => a.studentId))
    if (clearError) return failed
    const { error } = await supabase.from('mark_absences').insert(absent.map((a) => ({
      student_id: a.studentId, subject, exam_type: type, term, exam_date: examDate, remarks: a.remarks || null, recorded_by: userId,
    })))
    if (error) return failed
  }

  // Parents hear about new and changed scores only.
  const changed = [...inserts, ...edited]
  if (changed.length > 0) {
    const { data: names } = await supabase.from('students').select('id, full_name').in('id', changed.map((c) => c.studentId))
    const nameOf = new Map((names ?? []).map((n) => [n.id, n.full_name]))
    await queueGradeAlerts(changed.map((c) => ({ studentId: c.studentId, studentName: nameOf.get(c.studentId) ?? '—', subject, examLabel: EXAM_LABEL[type], score: c.score, maxScore })), userId)
  }

  await logAction(supabase, userId, `Marks sheet — ${subject} ${EXAM_LABEL[type]} · Grade ${grade}-${section} · ${examDate} · ${scores.length} scores, ${absent.length} absent, ${cleared.length} removed`)
  return { ok: true as const, saved: scores.length + absent.length + cleared.length }
}

const TestSheetSchema = z.object({
  testId: z.string().uuid(),
  absent: z.array(z.string().uuid()).max(500),
  /** Students whose score or "absent" is to be removed. */
  cleared: z.array(z.string().uuid()).max(500),
})

/** The non-score half of saving a class test: who was absent, and what was removed. */
export async function saveTestAbsencesAction(input: z.infer<typeof TestSheetSchema>, supabaseOverride?: Db) {
  const parsed = TestSheetSchema.safeParse(input)
  if (!parsed.success) return { ok: false as const, error: 'Invalid request.' }
  const { supabase, userId, authorized } = await requireMarksCaller(supabaseOverride)
  if (!authorized || !userId) return { ok: false as const, error: 'Not authorized.' }
  const { testId, absent, cleared } = parsed.data
  const failed = { ok: false as const, error: 'Could not save the absences. Please try again.' }

  const { data: test } = await supabase.from('tests').select('title, test_date, subjects(name)').eq('id', testId).single()
  if (!test) return { ok: false as const, error: 'Test not found.' }

  const remove = [...absent, ...cleared]
  if (remove.length > 0) {
    const marks = await supabase.from('marks').delete().eq('test_id', testId).in('student_id', remove)
    const absences = await supabase.from('mark_absences').delete().eq('test_id', testId).in('student_id', remove)
    if (marks.error || absences.error) return failed
  }
  if (absent.length > 0) {
    const { error } = await supabase.from('mark_absences').insert(absent.map((studentId) => ({
      student_id: studentId, subject: test.subjects?.name ?? '—', exam_type: 'custom' as const, term: termForDate(test.test_date), exam_date: test.test_date, test_id: testId, recorded_by: userId,
    })))
    if (error) return failed
  }
  if (remove.length > 0) await logAction(supabase, userId, `Test sheet — ${test.title} · ${absent.length} absent, ${cleared.length} removed`)
  return { ok: true as const }
}
