import { NextResponse } from 'next/server'
import { fetchMonthLedger, fetchOverview } from '@/lib/fees/ledger'
import { monthRange } from '@/lib/finance/constants'
import { YearMonthQuery, authenticateRole, badRequest, parseQuery } from '@/lib/api/mobile-finance'

// The month's fee ledger — one row per active student with their Tuition charge — plus the
// month's totals from the fee_overview SQL function (the web's /super-admin/fees).
export async function GET(request: Request) {
  const auth = await authenticateRole(request, 'super_admin')
  if (!auth.ok) return auth.response
  const q = parseQuery(request, YearMonthQuery)
  if (!q) return badRequest('Choose a valid month.')
  const now = new Date()
  const year = q.year ?? now.getFullYear()
  const month = q.month ?? now.getMonth() + 1
  const { from, to } = monthRange(year, month)

  const [{ rows }, overview] = await Promise.all([
    fetchMonthLedger(year, month, auth.supabase),
    fetchOverview(from, to, auth.supabase),
  ])
  return NextResponse.json({ year, month, rows, ...overview })
}
