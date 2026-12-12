// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

let role: string | null = 'parent'
let authed = true
const UID = '11111111-1111-4111-8111-111111111111'
const ID = '22222222-2222-4222-8222-222222222222'

const fakeSupabase = {
  from: (table: string) => {
    if (table === 'profiles') return { select: () => ({ eq: () => ({ single: async () => ({ data: role ? { role } : null }) }) }) }
    // parent_student_links
    return { select: () => ({ eq: async () => ({ data: [{ students: { id: ID, full_name: 'Ayesha' } }] }) }) }
  },
}

vi.mock('@/lib/supabase/bearer', () => ({
  authenticateBearerRequest: async () => authed
    ? { ok: true, supabase: fakeSupabase, userId: UID }
    : { ok: false, error: 'Invalid or expired session.', status: 401 },
}))

const ok = { ok: true as const }
vi.mock('@/lib/actions/complaints', () => ({ submitComplaintAction: vi.fn(async () => ({ ok: true, complaintNo: 7 })), updateComplaintAction: vi.fn(async () => ok) }))
vi.mock('@/lib/actions/meetings', () => ({
  saveMeetingAction: vi.fn(async () => ({ ok: true, id: ID })), deleteMeetingAction: vi.fn(async () => ok), addSlotsAction: vi.fn(async () => ({ ok: true, created: 3 })),
  deleteSlotAction: vi.fn(async () => ok), bookSlotAction: vi.fn(async () => ok), cancelBookingAction: vi.fn(async () => ok),
}))
vi.mock('@/lib/actions/rules', () => ({
  updateRuleAction: vi.fn(async () => ok), deleteRuleAction: vi.fn(async () => ok), moveRuleAction: vi.fn(async () => ok), setRulesPublishedAction: vi.fn(async () => ok),
}))
vi.mock('@/lib/complaints/data', () => ({
  fetchComplaints: vi.fn(async () => [{ id: ID, subject: 'all' }]), fetchMyComplaints: vi.fn(async () => [{ id: ID, subject: 'mine' }]),
  fetchComplaintDetail: vi.fn(async () => ({ complaint: { id: ID }, history: [] })),
}))
vi.mock('@/lib/meetings/data', () => ({
  fetchMeetings: vi.fn(async () => [{ id: ID, title: 'PTM', meeting_date: '2999-01-01', briefing: null, is_published: true, slotCount: 0, bookedCount: 0 }]),
  fetchMeetingWithSlots: vi.fn(async () => ({ meeting: { id: ID, title: 'PTM', meeting_date: '2999-01-01', briefing: null, is_published: true }, slots: [] })),
  fetchMeetingBookings: vi.fn(async () => []), fetchMyBookings: vi.fn(async () => []),
  dateLabel: (d: string) => d, timeLabel: (d: string) => d,
}))
vi.mock('@/lib/rules/data', () => ({ fetchAllRules: vi.fn(async () => [{ id: ID, title: 'all' }]), fetchPublishedRules: vi.fn(async () => [{ id: ID, title: 'published' }]) }))

import * as complaints from '@/app/api/mobile/complaints/route'
import * as complaint from '@/app/api/mobile/complaints/[id]/route'
import * as meetings from '@/app/api/mobile/meetings/route'
import * as meeting from '@/app/api/mobile/meetings/[id]/route'
import * as slots from '@/app/api/mobile/meetings/[id]/slots/route'
import * as slot from '@/app/api/mobile/meetings/slots/[id]/route'
import * as bookings from '@/app/api/mobile/meetings/bookings/route'
import * as booking from '@/app/api/mobile/meetings/bookings/[id]/route'
import * as rules from '@/app/api/mobile/rules/route'
import * as rule from '@/app/api/mobile/rules/[id]/route'
import * as move from '@/app/api/mobile/rules/[id]/move/route'
import * as published from '@/app/api/mobile/rules/published/route'
import { updateComplaintAction } from '@/lib/actions/complaints'
import { saveMeetingAction } from '@/lib/actions/meetings'

const req = (method: string, body?: unknown, url = 'http://x/api') =>
  new Request(url, { method, headers: { 'content-type': 'application/json', authorization: 'Bearer t' }, body: body === undefined ? undefined : JSON.stringify(body) })
const ctx = { params: Promise.resolve({ id: ID }) }

beforeEach(() => { role = 'parent'; authed = true; vi.clearAllMocks() })

describe('mobile complaints routes', () => {
  it('rejects a missing/invalid session with 401', async () => {
    authed = false
    expect((await complaints.GET(req('GET'))).status).toBe(401)
  })
  it('parent GET returns own complaints and linked kids', async () => {
    const res = await complaints.GET(req('GET'))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.role).toBe('parent')
    expect(json.complaints[0].subject).toBe('mine')
    expect(json.kids).toEqual([{ id: ID, name: 'Ayesha' }])
  })
  it('admin GET returns the filtered list; a bad filter is a 400', async () => {
    role = 'admissions_admin'
    expect((await (await complaints.GET(req('GET', undefined, 'http://x/api?status=pending'))).json()).complaints[0].subject).toBe('all')
    expect((await complaints.GET(req('GET', undefined, 'http://x/api?status=bogus'))).status).toBe(400)
  })
  it('wrong role (marks_admin) is 403 on every complaint endpoint', async () => {
    role = 'marks_admin'
    expect((await complaints.GET(req('GET'))).status).toBe(403)
    expect((await complaints.POST(req('POST', { studentId: ID, subject: 's', details: 'details' }))).status).toBe(403)
    expect((await complaint.GET(req('GET'), ctx)).status).toBe(403)
    expect((await complaint.PATCH(req('PATCH', { status: 'pending' }), ctx)).status).toBe(403)
  })
  it('only a parent can file; an admin gets 403', async () => {
    role = 'super_admin'
    expect((await complaints.POST(req('POST', {}))).status).toBe(403)
    role = 'parent'
    expect((await complaints.POST(req('POST', { studentId: ID, subject: 's', details: 'details' }))).status).toBe(200)
  })
  it('a parent cannot read or update the administration detail', async () => {
    expect((await complaint.GET(req('GET'), ctx)).status).toBe(403)
    expect((await complaint.PATCH(req('PATCH', { status: 'resolved', response: 'x' }), ctx)).status).toBe(403)
    expect(updateComplaintAction).not.toHaveBeenCalled()
  })
  it('admin PATCH injects the path id into the action', async () => {
    role = 'super_admin'
    expect((await complaint.PATCH(req('PATCH', { status: 'pending', id: 'attacker' }), ctx)).status).toBe(200)
    expect(vi.mocked(updateComplaintAction).mock.calls[0]![0]).toMatchObject({ id: ID, status: 'pending' })
  })
  it('rejects a malformed complaint id', async () => {
    role = 'super_admin'
    expect((await complaint.GET(req('GET'), { params: Promise.resolve({ id: 'nope' }) })).status).toBe(400)
  })
})

describe('mobile meetings routes', () => {
  it('parent GET returns upcoming meetings with kids; admin GET returns the list', async () => {
    const p = await (await meetings.GET(req('GET'))).json()
    expect(p.role).toBe('parent')
    expect(p.meetings[0].kids[0].name).toBe('Ayesha')
    role = 'super_admin'
    expect((await (await meetings.GET(req('GET'))).json()).meetings[0].slotCount).toBe(0)
  })
  it('wrong role is 403 for reads and every write', async () => {
    role = 'attendance_admin'
    expect((await meetings.GET(req('GET'))).status).toBe(403)
    expect((await meetings.POST(req('POST', {}))).status).toBe(403)
    expect((await meeting.GET(req('GET'), ctx)).status).toBe(403)
    expect((await bookings.POST(req('POST', {}))).status).toBe(403)
    expect((await booking.DELETE(req('DELETE'), ctx)).status).toBe(403)
  })
  it('a parent cannot create, edit, delete meetings or manage slots', async () => {
    expect((await meetings.POST(req('POST', { title: 't', meetingDate: '2999-01-01', isPublished: true }))).status).toBe(403)
    expect((await meeting.PATCH(req('PATCH', {}), ctx)).status).toBe(403)
    expect((await meeting.DELETE(req('DELETE'), ctx)).status).toBe(403)
    expect((await slots.POST(req('POST', {}), ctx)).status).toBe(403)
    expect((await slot.DELETE(req('DELETE'), ctx)).status).toBe(403)
    expect(saveMeetingAction).not.toHaveBeenCalled()
  })
  it('only a parent can book; admin cannot', async () => {
    expect((await bookings.POST(req('POST', { slotId: ID, studentId: ID }))).status).toBe(200)
    role = 'admissions_admin'
    expect((await bookings.POST(req('POST', { slotId: ID, studentId: ID }))).status).toBe(403)
  })
  it('admin creates (id stripped) and edits (path id) a meeting', async () => {
    role = 'admissions_admin'
    expect((await meetings.POST(req('POST', { id: ID, title: 't', meetingDate: '2999-01-01', isPublished: false }))).status).toBe(200)
    expect(vi.mocked(saveMeetingAction).mock.calls[0]![0].id).toBeUndefined()
    expect((await meeting.PATCH(req('PATCH', { title: 't', meetingDate: '2999-01-01', isPublished: true }), ctx)).status).toBe(200)
    expect(vi.mocked(saveMeetingAction).mock.calls[1]![0].id).toBe(ID)
  })
  it('admin GET detail, add slots, delete slot, cancel booking', async () => {
    role = 'super_admin'
    expect((await (await meeting.GET(req('GET'), ctx)).json()).meeting.title).toBe('PTM')
    expect((await slots.POST(req('POST', { date: '2999-01-01', start: '09:00', end: '10:00', minutes: 10 }), ctx)).status).toBe(200)
    expect((await slot.DELETE(req('DELETE'), ctx)).status).toBe(200)
    expect((await booking.DELETE(req('DELETE'), ctx)).status).toBe(200)
  })
})

describe('mobile rules routes', () => {
  it('parent sees published pictures; admin sees all', async () => {
    expect((await (await rules.GET(req('GET'))).json()).rules[0].title).toBe('published')
    role = 'admissions_admin'
    expect((await (await rules.GET(req('GET'))).json()).rules[0].title).toBe('all')
  })
  it('wrong role is 403', async () => {
    role = 'marks_admin'
    expect((await rules.GET(req('GET'))).status).toBe(403)
    expect((await rule.PATCH(req('PATCH', { title: 't' }), ctx)).status).toBe(403)
  })
  it('a parent cannot edit, delete, move or publish', async () => {
    expect((await rule.PATCH(req('PATCH', { title: 't' }), ctx)).status).toBe(403)
    expect((await rule.DELETE(req('DELETE'), ctx)).status).toBe(403)
    expect((await move.POST(req('POST', { direction: 'up' }), ctx)).status).toBe(403)
    expect((await published.POST(req('POST', { ids: [ID], published: true }))).status).toBe(403)
  })
  it('admin can edit, delete, move and publish', async () => {
    role = 'super_admin'
    expect((await rule.PATCH(req('PATCH', { title: 't' }), ctx)).status).toBe(200)
    expect((await rule.DELETE(req('DELETE'), ctx)).status).toBe(200)
    expect((await move.POST(req('POST', { direction: 'down' }), ctx)).status).toBe(200)
    expect((await published.POST(req('POST', { ids: [ID], published: true }))).status).toBe(200)
  })
  it('rejects a non-object body with 400', async () => {
    role = 'super_admin'
    expect((await published.POST(req('POST', [1]))).status).toBe(400)
  })
})
