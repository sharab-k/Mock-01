import { NextResponse } from 'next/server'
import { ADMIN_ROLES, UUID_RE, authenticateRole, callRoleAction } from '@/lib/api/mobile-role-handler'
import { updateComplaintAction } from '@/lib/actions/complaints'
import { fetchComplaintDetail } from '@/lib/complaints/data'

type Ctx = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Ctx) {
  const { id } = await params
  const auth = await authenticateRole(request, ADMIN_ROLES)
  if (!auth.ok) return auth.response
  if (!UUID_RE.test(id)) return NextResponse.json({ error: 'Invalid complaint.' }, { status: 400 })
  const detail = await fetchComplaintDetail(id, auth.supabase)
  if (!detail) return NextResponse.json({ error: 'Complaint not found.' }, { status: 404 })
  return NextResponse.json(detail)
}

export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params
  return callRoleAction(request, ADMIN_ROLES, (body, supabase) =>
    updateComplaintAction({ ...body, id } as Parameters<typeof updateComplaintAction>[0], supabase),
  )
}
