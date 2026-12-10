import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
const logAction = vi.fn()
vi.mock('@/lib/audit/log', () => ({ logAction: (...a: unknown[]) => logAction(...a) }))

import { deleteMarksUploadAction } from '../marks-uploads'

function client(role: string | null, rpcResult: { data: number | null; error: { code: string } | null }) {
  const rpc = vi.fn().mockResolvedValue(rpcResult)
  const supabase = {
    auth: { getUser: async () => ({ data: { user: role ? { id: 'u1' } : null } }) },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: role ? { role } : null }) }) }) }),
    rpc,
  } as unknown as SupabaseClient<Database>
  return { supabase, rpc }
}

const input = { examDate: '2026-11-02', examType: 'monthly' as const, subject: 'Physics' }

beforeEach(() => logAction.mockReset())

describe('deleteMarksUploadAction', () => {
  it.each(['marks_admin', 'super_admin'])('lets %s delete and writes one audit entry', async (role) => {
    const { supabase, rpc } = client(role, { data: 42, error: null })
    const r = await deleteMarksUploadAction(input, supabase)
    expect(r).toEqual({ ok: true, deleted: 42 })
    expect(rpc).toHaveBeenCalledWith('delete_marks_upload', { p_exam_date: '2026-11-02', p_exam_type: 'monthly', p_subject: 'Physics' })
    expect(logAction).toHaveBeenCalledTimes(1)
    expect(logAction.mock.calls[0][2]).toBe('Deleted marks upload — Monthly · Physics · 2026-11-02 · 42 marks removed')
  })

  it.each(['attendance_admin', 'parent', 'admissions_admin'])('refuses %s without touching the database', async (role) => {
    const { supabase, rpc } = client(role, { data: 1, error: null })
    expect(await deleteMarksUploadAction(input, supabase)).toEqual({ ok: false, error: 'Not authorized.' })
    expect(rpc).not.toHaveBeenCalled()
    expect(logAction).not.toHaveBeenCalled()
  })

  it('refuses a signed-out caller', async () => {
    const { supabase, rpc } = client(null, { data: 1, error: null })
    expect((await deleteMarksUploadAction(input, supabase)).ok).toBe(false)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('reports a database refusal and logs nothing', async () => {
    const { supabase } = client('marks_admin', { data: null, error: { code: '42501' } })
    expect(await deleteMarksUploadAction(input, supabase)).toEqual({ ok: false, error: 'Not authorized.' })
    expect(logAction).not.toHaveBeenCalled()
  })

  it('rejects malformed input', async () => {
    const { supabase, rpc } = client('marks_admin', { data: 1, error: null })
    expect((await deleteMarksUploadAction({ ...input, examDate: 'yesterday' }, supabase)).ok).toBe(false)
    expect(rpc).not.toHaveBeenCalled()
  })
})
