import { NextResponse } from 'next/server'
import { z } from 'zod'
import { ADMIN_ROLES, authenticateRole, callRoleAction } from '@/lib/api/mobile-role-handler'
import { submitComplaintAction } from '@/lib/actions/complaints'
import { COMPLAINT_STATUSES } from '@/lib/complaints/constants'
import { fetchComplaints, fetchMyComplaints } from '@/lib/complaints/data'

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const FilterSchema = z.object({
  status: z.enum(COMPLAINT_STATUSES).optional(),
  from: iso.optional(),
  to: iso.optional(),
  q: z.string().trim().max(100).optional(),
})

// Parent: their own complaints plus the children they can file about. Administration: the full list
// with the web's filters. Anyone else is refused.
export async function GET(request: Request) {
  const auth = await authenticateRole(request, ['parent', ...ADMIN_ROLES])
  if (!auth.ok) return auth.response

  if (auth.role === 'parent') {
    const [complaints, links] = await Promise.all([
      fetchMyComplaints(auth.supabase),
      auth.supabase.from('parent_student_links').select('students(id, full_name)').eq('parent_id', auth.userId),
    ])
    const kids = (links.data ?? []).flatMap((l) => (l.students ? [{ id: l.students.id, name: l.students.full_name }] : []))
    return NextResponse.json({ role: 'parent', complaints, kids })
  }

  const params = new URL(request.url).searchParams
  const parsed = FilterSchema.safeParse({
    status: params.get('status') || undefined,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
    q: params.get('q') || undefined,
  })
  if (!parsed.success) return NextResponse.json({ error: 'Invalid filter.' }, { status: 400 })
  const complaints = await fetchComplaints(parsed.data, auth.supabase)
  return NextResponse.json({ role: auth.role, complaints, kids: [] })
}

// Parent files a complaint for one of their own children.
export async function POST(request: Request) {
  return callRoleAction(request, ['parent'], (body, supabase) =>
    submitComplaintAction(body as Parameters<typeof submitComplaintAction>[0], supabase),
  )
}
