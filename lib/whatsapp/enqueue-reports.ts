import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { getLinkedParentsBatch } from '@/lib/notifications/send-notification'

export type ReportScopeChoice = 'week' | 'month'

// Monday of the ISO week containing `d`, as YYYY-MM-DD (UTC).
export function weekKey(d: Date): string {
  const day = (d.getUTCDay() + 6) % 7
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day))
  return monday.toISOString().slice(0, 10)
}

export function periodKey(scope: ReportScopeChoice, now: Date): string {
  return scope === 'week' ? weekKey(now) : now.toISOString().slice(0, 7)
}

// Queues one report message per (linked parent, student). Idempotent: pressing
// "Send" twice in the same week/month queues nothing new (unique dedupe_key).
// Returns how many new messages were queued.
export async function enqueueReports(input: { studentIds: string[]; scope: ReportScopeChoice; createdBy: string; now?: Date }): Promise<number> {
  const now = input.now ?? new Date()
  const period = periodKey(input.scope, now)
  const studentIds = Array.from(new Set(input.studentIds))
  if (studentIds.length === 0) return 0

  const parentsByStudent = await getLinkedParentsBatch(studentIds)
  const admin = createAdminClient()

  const names = new Map<string, string>()
  const optedOut = new Set<string>()
  for (let i = 0; i < studentIds.length; i += 100) {
    const { data, error } = await admin.from('students').select('id, full_name').in('id', studentIds.slice(i, i + 100))
    if (error) throw error
    for (const s of data ?? []) names.set(s.id, s.full_name.trim())
  }

  // whatsapp_opt_out is not in the generated types yet (see outbox-store.ts).
  const untyped = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  const parentIds = Array.from(new Set(Array.from(parentsByStudent.values()).flat().map((p) => p.id)))
  for (let i = 0; i < parentIds.length; i += 100) {
    const { data, error } = await untyped.from('profiles').select('id').in('id', parentIds.slice(i, i + 100)).eq('whatsapp_opt_out', true)
    if (error) throw error
    for (const p of (data ?? []) as { id: string }[]) optedOut.add(p.id)
  }

  const rows = studentIds.flatMap((studentId) =>
    (parentsByStudent.get(studentId) ?? [])
      .filter((p) => !optedOut.has(p.id))
      .map((p) => ({
        kind: 'report',
        parent_id: p.id,
        student_id: studentId,
        phone_raw: p.phone,
        params: { student_name: names.get(studentId) ?? '' },
        report_scope: input.scope,
        report_month: input.scope === 'month' ? period : null,
        dedupe_key: `report:${input.scope}:${period}:${p.id}:${studentId}`,
        created_by: input.createdBy,
      })),
  )
  if (rows.length === 0) return 0

  let queued = 0
  for (let i = 0; i < rows.length; i += 200) {
    const { data, error } = await untyped.from('whatsapp_outbox').upsert(rows.slice(i, i + 200), { onConflict: 'dedupe_key', ignoreDuplicates: true }).select('id')
    if (error) throw error
    queued += data?.length ?? 0
  }
  return queued
}
