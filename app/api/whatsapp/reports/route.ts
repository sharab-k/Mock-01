import { NextResponse } from 'next/server'
import { z } from 'zod'
import { resolveRequestClient } from '@/lib/supabase/session'
import { enqueueReports } from '@/lib/whatsapp/enqueue-reports'

const BodySchema = z.object({
  scope: z.enum(['week', 'month']),
  studentIds: z.array(z.string().uuid()).min(1).max(2000),
})

// The staff "Send weekly/monthly report" button posts here. It only QUEUES the
// messages (fast, idempotent); the cron worker delivers them at a steady pace.
export async function POST(request: Request) {
  const supabase = await resolveRequestClient(request)
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 })

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['marks_admin', 'attendance_admin', 'super_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Not authorized.' }, { status: 403 })
  }

  const parsed = BodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })

  const queued = await enqueueReports({ ...parsed.data, createdBy: user.id })
  return NextResponse.json({ ok: true, queued })
}
