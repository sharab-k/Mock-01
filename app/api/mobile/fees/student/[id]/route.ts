import { NextResponse } from 'next/server'
import { fetchStudentLedger } from '@/lib/fees/ledger'
import { authenticateRole, badRequest, uuid } from '@/lib/api/mobile-finance'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateRole(request, 'super_admin')
  if (!auth.ok) return auth.response
  const { id } = await params
  if (!uuid.safeParse(id).success) return badRequest('Invalid student.')
  const ledger = await fetchStudentLedger(id, auth.supabase)
  if (!ledger) return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
  return NextResponse.json(ledger)
}
