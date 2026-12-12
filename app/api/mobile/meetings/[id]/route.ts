import { NextResponse } from 'next/server'
import { ADMIN_ROLES, UUID_RE, authenticateRole, callRoleAction } from '@/lib/api/mobile-role-handler'
import { deleteMeetingAction, saveMeetingAction } from '@/lib/actions/meetings'
import { dateLabel, fetchMeetingBookings, fetchMeetingWithSlots, timeLabel } from '@/lib/meetings/data'

type Ctx = { params: Promise<{ id: string }> }

// Administration: one meeting, its slots and who booked each (parent names/phones come from the
// service role inside fetchMeetingBookings, only after this role gate).
export async function GET(request: Request, { params }: Ctx) {
  const { id } = await params
  const auth = await authenticateRole(request, ADMIN_ROLES)
  if (!auth.ok) return auth.response
  if (!UUID_RE.test(id)) return NextResponse.json({ error: 'Invalid meeting.' }, { status: 400 })

  const data = await fetchMeetingWithSlots(id, auth.supabase)
  if (!data) return NextResponse.json({ error: 'Meeting not found.' }, { status: 404 })
  const bookings = await fetchMeetingBookings(id, auth.supabase)
  const bySlot = new Map(bookings.map((b) => [b.slot_id, b]))
  return NextResponse.json({
    meeting: data.meeting,
    dateLabel: dateLabel(data.meeting.meeting_date),
    slots: data.slots.map((s) => ({ id: s.id, label: `${timeLabel(s.starts_at)}–${timeLabel(s.ends_at)}`, with_whom: s.with_whom, booking: bySlot.get(s.id) ?? null })),
  })
}

export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params
  return callRoleAction(request, ADMIN_ROLES, (body, supabase) =>
    saveMeetingAction({ ...body, id } as Parameters<typeof saveMeetingAction>[0], supabase),
  )
}

export async function DELETE(request: Request, { params }: Ctx) {
  const { id } = await params
  return callRoleAction(request, ADMIN_ROLES, (_body, supabase) => deleteMeetingAction({ id }, supabase), { hasBody: false })
}
