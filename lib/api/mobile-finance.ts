import 'server-only'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { authenticateBearerRequest } from '@/lib/supabase/bearer'
import { FEE_METHODS } from '@/lib/fees/constants'
import { firstOfMonth, monthRange } from '@/lib/finance/constants'
import type { Database } from '@/types/supabase'

export type RoleAuth =
  | { ok: true; supabase: SupabaseClient<Database>; userId: string }
  | { ok: false; response: NextResponse }

// Bearer-authenticates and requires one role. The fetch functions in lib/fees and
// lib/finance have no role check of their own (RLS decides what a non-admin sees,
// which for these tables is nothing useful), so every GET route states it here.
export async function authenticateRole(request: Request, role: 'super_admin' | 'parent'): Promise<RoleAuth> {
  const auth = await authenticateBearerRequest(request)
  if (!auth.ok) return { ok: false, response: NextResponse.json({ error: auth.error }, { status: auth.status }) }
  const { data: profile } = await auth.supabase.from('profiles').select('role').eq('id', auth.userId).single()
  if (profile?.role !== role) return { ok: false, response: NextResponse.json({ error: 'Not authorized.' }, { status: 403 }) }
  return { ok: true, supabase: auth.supabase, userId: auth.userId }
}

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
export const uuid = z.string().uuid()

export function badRequest(message = 'Invalid request.') {
  return NextResponse.json({ error: message }, { status: 400 })
}

/** Reads the query string through a Zod schema; null when it does not fit. */
export function parseQuery<S extends z.ZodTypeAny>(request: Request, schema: S): z.infer<S> | null {
  const raw = Object.fromEntries(new URL(request.url).searchParams.entries())
  const parsed = schema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

export const YearMonthQuery = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
})

export const DateRangeQuery = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  q: z.string().max(100).optional(),
})

export const PaymentsQuery = DateRangeQuery.extend({ method: z.enum(FEE_METHODS).optional() })
export const ExpensesQuery = DateRangeQuery.extend({ head: uuid.optional() })

export const SummaryQuery = z.object({
  view: z.enum(['day', 'month', 'year']).optional(),
  date: isoDate.optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  year: z.string().regex(/^\d{4}$/).optional(),
})

/** Same range rules as the web finance page. */
export function resolveSummaryRange(q: z.infer<typeof SummaryQuery>, todayIso: string) {
  const view = q.view ?? 'day'
  if (view === 'month') {
    const [y, m] = (q.month ?? todayIso.slice(0, 7)).split('-').map(Number) as [number, number]
    if (m < 1 || m > 12) return null
    return { view, unit: 'day' as const, ...monthRange(y, m) }
  }
  if (view === 'year') {
    const y = q.year ?? todayIso.slice(0, 4)
    return { view, unit: 'month' as const, from: `${y}-01-01`, to: `${y}-12-31` }
  }
  const date = q.date ?? todayIso
  return { view, unit: 'day' as const, from: date, to: date }
}

export const defaultRange = (q: { from?: string; to?: string }, todayIso: string) => ({
  from: q.from ?? firstOfMonth(todayIso),
  to: q.to ?? todayIso,
})
