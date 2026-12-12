import { NextResponse } from 'next/server'
import { fetchPayments } from '@/lib/fees/ledger'
import { fetchExpenses, fetchFinanceByPeriod, fetchFinanceTotals } from '@/lib/finance/ledger'
import { SummaryQuery, authenticateRole, badRequest, parseQuery, resolveSummaryRange } from '@/lib/api/mobile-finance'

// Income and expense for a day / month / year (the web's /super-admin/finance). Totals come
// from the finance_totals / finance_by_period SQL functions; the day lists are capped lists.
export async function GET(request: Request) {
  const auth = await authenticateRole(request, 'super_admin')
  if (!auth.ok) return auth.response
  const q = parseQuery(request, SummaryQuery)
  const range = q && resolveSummaryRange(q, new Date().toISOString().slice(0, 10))
  if (!range) return badRequest('Choose a valid date.')

  const day = range.view === 'day'
  const [totals, periods, receipts, expenses] = await Promise.all([
    fetchFinanceTotals(range.from, range.to, auth.supabase),
    fetchFinanceByPeriod(range.from, range.to, range.unit, auth.supabase),
    day ? fetchPayments({ from: range.from, to: range.to }, auth.supabase) : Promise.resolve([]),
    day ? fetchExpenses({ from: range.from, to: range.to }, auth.supabase) : Promise.resolve([]),
  ])
  return NextResponse.json({
    view: range.view, unit: range.unit, from: range.from, to: range.to, totals, periods,
    receipts: receipts.filter((r) => !r.voided_at),
    expenses: expenses.filter((x) => !x.voided_at),
  })
}
