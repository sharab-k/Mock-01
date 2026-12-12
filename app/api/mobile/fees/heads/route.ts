import { NextResponse } from 'next/server'
import { callMobileAction } from '@/lib/api/mobile-handler'
import { saveFeeHeadAction } from '@/lib/actions/fees'
import { fetchFeeHeads } from '@/lib/fees/ledger'
import { authenticateRole } from '@/lib/api/mobile-finance'

export async function GET(request: Request) {
  const auth = await authenticateRole(request, 'super_admin')
  if (!auth.ok) return auth.response
  return NextResponse.json({ heads: await fetchFeeHeads(auth.supabase) })
}

export async function POST(request: Request) {
  return callMobileAction(request, (body, supabase) =>
    saveFeeHeadAction(body as Parameters<typeof saveFeeHeadAction>[0], supabase))
}
