// How a student's fee is handled. Shared by web, API routes and server actions.
export const FEE_CATEGORIES = ['regular', 'lump_sum', 'scholarship'] as const
export type FeeCategory = (typeof FEE_CATEGORIES)[number]

export const FEE_CATEGORY_LABEL: Record<FeeCategory, string> = {
  regular: 'Monthly fee',
  lump_sum: 'Lump sum paid',
  scholarship: 'Scholarship / Freeship',
}

/** What a list shows for one month: a lump-sum or scholarship student is never "unpaid". */
export type FeeState = 'paid' | 'unpaid' | 'lump_sum' | 'scholarship'

export const FEE_STATE_LABEL: Record<FeeState, string> = {
  paid: 'Paid',
  unpaid: 'Unpaid',
  lump_sum: 'Lump sum',
  scholarship: 'Scholarship',
}

export function toFeeCategory(value: unknown): FeeCategory {
  return FEE_CATEGORIES.includes(value as FeeCategory) ? (value as FeeCategory) : 'regular'
}

export function feeState(category: unknown, monthStatus: 'paid' | 'unpaid' | null | undefined): FeeState {
  const c = toFeeCategory(category)
  return c === 'regular' ? (monthStatus ?? 'unpaid') : c
}
