import { NextResponse } from 'next/server'
import { fetchMyChildrenFees } from '@/lib/fees/parent'
import { authenticateRole } from '@/lib/api/mobile-finance'

// A parent's view of their own children's fees (the web's /parent/fees). Scoped by
// parent_student_links and by RLS on the fee tables.
export async function GET(request: Request) {
  const auth = await authenticateRole(request, 'parent')
  if (!auth.ok) return auth.response
  return NextResponse.json({ children: await fetchMyChildrenFees(auth.supabase) })
}
