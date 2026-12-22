import { describe, expect, it } from 'vitest'
import { feeState, toFeeCategory } from '../category'
import { setFeeCategoryAction } from '@/lib/actions/fees'

describe('feeState', () => {
  it('uses the month flag for a monthly-fee student, defaulting to unpaid', () => {
    expect(feeState('regular', 'paid')).toBe('paid')
    expect(feeState('regular', 'unpaid')).toBe('unpaid')
    expect(feeState('regular', undefined)).toBe('unpaid')
  })

  it('never shows a lump-sum or scholarship student as unpaid', () => {
    expect(feeState('lump_sum', undefined)).toBe('lump_sum')
    expect(feeState('scholarship', 'unpaid')).toBe('scholarship')
  })

  it('treats an unknown value as a monthly fee', () => {
    expect(toFeeCategory(null)).toBe('regular')
    expect(toFeeCategory('half')).toBe('regular')
  })
})

describe('setFeeCategoryAction', () => {
  const input = { studentId: '74d6de02-5e53-4d88-b487-861e60b5f03e', studentName: 'Test', category: 'scholarship' as const }

  function client(role: string | null) {
    return {
      auth: { getUser: async () => ({ data: { user: role ? { id: 'u1' } : null } }) },
      from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { role } }) }) }) }),
    } as never
  }

  it.each(['admissions_admin', 'attendance_admin', 'marks_admin', 'parent', null])('refuses %s', async (role) => {
    expect(await setFeeCategoryAction(input, client(role))).toEqual({ ok: false, error: 'Not authorized.' })
  })

  it('rejects a fee type that does not exist', async () => {
    const res = await setFeeCategoryAction({ ...input, category: 'free' as never }, client('super_admin'))
    expect(res.ok).toBe(false)
  })
})
