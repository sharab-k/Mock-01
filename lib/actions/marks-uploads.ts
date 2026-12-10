'use server'

import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { logAction } from '@/lib/audit/log'
import { EXAM_LABEL } from '@/lib/marks/upload-types'
import type { Database } from '@/types/supabase'

export type MarksUploadGroup = {
  examDate: string
  examType: 'monthly' | 'half_yearly' | 'final'
  subject: string
  marksCount: number
  studentsCount: number
}

async function requireMarksCaller(override?: SupabaseClient<Database>) {
  const supabase = override ?? await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { supabase, user: null, authorized: false as const }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  return { supabase, user, authorized: !!profile && ['marks_admin', 'super_admin'].includes(profile.role) }
}

// Past uploads for the side panel, newest exam date first. The grouping is done
// in SQL (marks_upload_groups) — never by reading every mark here.
export async function listMarksUploadsAction(override?: SupabaseClient<Database>) {
  const { supabase, authorized } = await requireMarksCaller(override)
  if (!authorized) return { ok: false as const, error: 'Not authorized.' }
  const { data, error } = await supabase.rpc('marks_upload_groups')
  if (error) return { ok: false as const, error: 'Could not load past uploads.' }
  const uploads: MarksUploadGroup[] = data
    .filter((g): g is typeof g & { exam_type: MarksUploadGroup['examType'] } => g.exam_type !== 'custom')
    .map((g) => ({ examDate: g.exam_date, examType: g.exam_type, subject: g.subject, marksCount: g.marks_count, studentsCount: g.students_count }))
  return { ok: true as const, uploads }
}

const DeleteSchema = z.object({
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  examType: z.enum(['monthly', 'half_yearly', 'final']),
  subject: z.string().min(1).max(100),
})

// Removes one upload (every mark filed for that exam date, type and subject)
// and its edit history. The database refuses any role but marks_admin /
// super_admin (delete_marks_upload + the marks_delete policy).
export async function deleteMarksUploadAction(
  input: z.infer<typeof DeleteSchema>,
  override?: SupabaseClient<Database>,
) {
  const parsed = DeleteSchema.safeParse(input)
  if (!parsed.success) return { ok: false as const, error: 'Invalid upload.' }

  const { supabase, user, authorized } = await requireMarksCaller(override)
  if (!authorized || !user) return { ok: false as const, error: 'Not authorized.' }

  const { examDate, examType, subject } = parsed.data
  const { data, error } = await supabase.rpc('delete_marks_upload', { p_exam_date: examDate, p_exam_type: examType, p_subject: subject })
  if (error) return { ok: false as const, error: error.code === '42501' ? 'Not authorized.' : 'Could not delete this upload. Please try again.' }

  await logAction(supabase, user.id, `Deleted marks upload — ${EXAM_LABEL[examType]} · ${subject} · ${examDate} · ${data} marks removed`)
  return { ok: true as const, deleted: data }
}
