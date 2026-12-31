import { NextResponse } from 'next/server'
import { z } from 'zod'
import { resolveRequestClient } from '@/lib/supabase/session'
import { fetchClassReportCards } from '@/lib/reports/report-card-data'
import { renderReportCardsPdf } from '@/lib/reports/report-card-pdf'
import { monthLabel } from '@/lib/reports/aggregate'

const Query = z.object({
  grade: z.string().min(1).max(20),
  section: z.string().min(1).max(20),
  period: z.string().regex(/^(all|\d{4}-(0[1-9]|1[0-2]))$/),
  studentId: z.string().uuid().optional(),
})

// One student's report card, or the whole class (one page each). Staff only.
export async function GET(request: Request) {
  const url = new URL(request.url)
  const parsed = Query.safeParse(Object.fromEntries(url.searchParams))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })

  const supabase = await resolveRequestClient(request)
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 })
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['marks_admin', 'super_admin'].includes(profile.role)) return NextResponse.json({ error: 'Not authorized.' }, { status: 403 })

  const { grade, section, period, studentId } = parsed.data
  const { cards } = await fetchClassReportCards(supabase, grade, section, period)
  const chosen = studentId ? cards.filter((c) => c.id === studentId) : cards
  if (chosen.length === 0) return NextResponse.json({ error: 'No students found.' }, { status: 404 })

  const pdf = await renderReportCardsPdf(chosen, { grade, section, periodLabel: period === 'all' ? 'Consolidated (all exams)' : monthLabel(period) })
  const name = `report-card-${grade}${section}-${period}${studentId ? `-${chosen[0].rollNumber}` : ''}.pdf`
  return new NextResponse(new Uint8Array(pdf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `${url.searchParams.get('inline') ? 'inline' : 'attachment'}; filename="${name}"` },
  })
}
