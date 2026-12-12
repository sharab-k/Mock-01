import { NextResponse } from 'next/server'
import { callMobileAction } from '@/lib/api/mobile-handler'
import { recordPaymentAction } from '@/lib/actions/fees'
import { fetchOverview, fetchPayments } from '@/lib/fees/ledger'
import { PaymentsQuery, authenticateRole, badRequest, defaultRange, parseQuery } from '@/lib/api/mobile-finance'

export async function GET(request: Request) {
  const auth = await authenticateRole(request, 'super_admin')
  if (!auth.ok) return auth.response
  const q = parseQuery(request, PaymentsQuery)
  if (!q) return badRequest('Choose a valid date range.')
  const { from, to } = defaultRange(q, new Date().toISOString().slice(0, 10))

  const [payments, overview] = await Promise.all([
    fetchPayments({ from, to, method: q.method ?? null, q: q.q }, auth.supabase),
    fetchOverview(from, to, auth.supabase),
  ])
  return NextResponse.json({ from, to, payments, collected: overview.collected, receiptCount: overview.receiptCount })
}

export async function POST(request: Request) {
  return callMobileAction(request, (body, supabase) =>
    recordPaymentAction(body as Parameters<typeof recordPaymentAction>[0], supabase))
}
