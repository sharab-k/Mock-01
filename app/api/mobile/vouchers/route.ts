import { NextResponse } from 'next/server'
import { callMobileAction } from '@/lib/api/mobile-handler'
import { generateVouchersAction } from '@/lib/actions/fees'
import { fetchVoucherCandidates } from '@/lib/fees/vouchers'
import { YearMonthQuery, authenticateRole, badRequest, parseQuery } from '@/lib/api/mobile-finance'

// Voucher PDFs themselves come from the existing /api/vouchers/pdf (it accepts a bearer token).
export async function GET(request: Request) {
  const auth = await authenticateRole(request, 'super_admin')
  if (!auth.ok) return auth.response
  const q = parseQuery(request, YearMonthQuery)
  if (!q) return badRequest('Choose a valid month.')
  const now = new Date()
  const year = q.year ?? now.getFullYear()
  const month = q.month ?? now.getMonth() + 1
  return NextResponse.json({ year, month, candidates: await fetchVoucherCandidates(year, month, auth.supabase) })
}

export async function POST(request: Request) {
  return callMobileAction(request, (body, supabase) =>
    generateVouchersAction(body as Parameters<typeof generateVouchersAction>[0], supabase))
}
