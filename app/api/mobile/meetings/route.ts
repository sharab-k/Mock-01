import { NextResponse } from 'next/server'
import { ADMIN_ROLES, PARENT_OR_ADMIN, authenticateRole, callRoleAction } from '@/lib/api/mobile-role-handler'
import { saveMeetingAction } from '@/lib/actions/meetings'
import { dateLabel, fetchMeetingWithSlots, fetchMeetings, fetchMyBookings, timeLabel } from '@/lib/meetings/data'

// Administration: every meeting with slot/booking counts. Parent: the upcoming published meetings
// with their slots and, per child, the booking they already hold (mirrors the web parent page).
export async function GET(request: Request) {
  const auth = await authenticateRole(request, PARENT_OR_ADMIN)
  if (!auth.ok) return auth.response

  const meetings = await fetchMeetings(auth.supabase)
  if (auth.role !== 'parent') return NextResponse.json({ role: auth.role, meetings })

  const today = new Date().toISOString().slice(0, 10)
  const upcoming = meetings.filter((m) => m.meeting_date >= today).sort((a, b) => a.meeting_date.localeCompare(b.meeting_date))
  const [details, mine, links] = await Promise.all([
    Promise.all(upcoming.map((m) => fetchMeetingWithSlots(m.id, auth.supabase))),
    fetchMyBookings(auth.supabase),
    auth.supabase.from('parent_student_links').select('students(id, full_name)').eq('parent_id', auth.userId),
  ])
  const kids = (links.data ?? []).flatMap((l) => (l.students ? [{ id: l.students.id, name: l.students.full_name }] : []))

  const views = details.flatMap((d) => {
    if (!d) return []
    const label = (s: { starts_at: string; ends_at: string }) => `${timeLabel(s.starts_at)}–${timeLabel(s.ends_at)}`
    return [{
      id: d.meeting.id, title: d.meeting.title, dateLabel: dateLabel(d.meeting.meeting_date), briefing: d.meeting.briefing,
      slots: d.slots.map((s) => ({ id: s.id, label: label(s), with_whom: s.with_whom, taken: s.taken })),
      kids: kids.map((k) => {
        const b = mine.find((x) => x.meeting_id === d.meeting.id && x.student_id === k.id)
        const slot = b ? d.slots.find((s) => s.id === b.slot_id) : undefined
        return { id: k.id, name: k.name, booking: b && slot ? { id: b.id, slotLabel: `${label(slot)}${slot.with_whom ? ` · ${slot.with_whom}` : ''}` } : null }
      }),
    }]
  })
  return NextResponse.json({ role: 'parent', meetings: views })
}

// Administration creates a meeting.
export async function POST(request: Request) {
  return callRoleAction(request, ADMIN_ROLES, (body, supabase) =>
    saveMeetingAction({ ...body, id: undefined } as Parameters<typeof saveMeetingAction>[0], supabase),
  )
}
