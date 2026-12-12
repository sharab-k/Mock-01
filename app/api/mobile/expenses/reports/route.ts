import { NextResponse } from 'next/server'
import { fetchExpenseBreakdown, fetchExpenseHeads } from '@/lib/finance/ledger'
import { ExpensesQuery, authenticateRole, badRequest, defaultRange, parseQuery } from '@/lib/api/mobile-finance'

// Where the money went over a range: by head, by payee, day by day (all SQL-side).
export async function GET(request: Request) {
  const auth = await authenticateRole(request, 'super_admin')
  if (!auth.ok) return auth.response
  const q = parseQuery(request, ExpensesQuery)
  if (!q) return badRequest('Choose a valid date range.')
  const { from, to } = defaultRange(q, new Date().toISOString().slice(0, 10))
  if (from > to) return badRequest('Choose a valid date range.')

  const [heads, breakdown] = await Promise.all([
    fetchExpenseHeads(auth.supabase),
    fetchExpenseBreakdown(from, to, q.head ?? null, auth.supabase),
  ])
  const total = breakdown.byHead.reduce((n, r) => n + r.total, 0)
  return NextResponse.json({ from, to, heads, total, ...breakdown })
}
