import { NextResponse } from 'next/server'
import { callMobileAction } from '@/lib/api/mobile-handler'
import { recordExpenseAction } from '@/lib/actions/expenses'
import { fetchExpenseBreakdown, fetchExpenseHeads, fetchExpenses } from '@/lib/finance/ledger'
import { ExpensesQuery, authenticateRole, badRequest, defaultRange, parseQuery } from '@/lib/api/mobile-finance'

export async function GET(request: Request) {
  const auth = await authenticateRole(request, 'super_admin')
  if (!auth.ok) return auth.response
  const q = parseQuery(request, ExpensesQuery)
  if (!q) return badRequest('Choose a valid date range.')
  const { from, to } = defaultRange(q, new Date().toISOString().slice(0, 10))
  const headId = q.head ?? null

  const [heads, expenses, breakdown] = await Promise.all([
    fetchExpenseHeads(auth.supabase),
    fetchExpenses({ from, to, headId, q: q.q }, auth.supabase),
    fetchExpenseBreakdown(from, to, headId, auth.supabase),
  ])
  // The total and count are the SQL breakdown's, not a sum of the (capped) list.
  const total = breakdown.byHead.reduce((n, r) => n + r.total, 0)
  const count = breakdown.byHead.reduce((n, r) => n + r.n, 0)
  return NextResponse.json({ from, to, heads, expenses, total, count })
}

export async function POST(request: Request) {
  return callMobileAction(request, (body, supabase) =>
    recordExpenseAction(body as Parameters<typeof recordExpenseAction>[0], supabase))
}
