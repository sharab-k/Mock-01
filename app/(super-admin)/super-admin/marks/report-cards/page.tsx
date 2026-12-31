import ReportCardsContent from '@/components/dashboard/modules/ReportCardsContent'
import { createClient } from '@/lib/supabase/server'
import { fetchClassReportCards } from '@/lib/reports/report-card-data'
import { GRADES, sectionsForGrade, type Grade } from '@/lib/students/constants'

export default async function ReportCardsPage({ searchParams }: { searchParams: Promise<{ grade?: string; section?: string; period?: string }> }) {
  const q = await searchParams
  const grade = (GRADES as readonly string[]).includes(q.grade ?? '') ? (q.grade as Grade) : GRADES[0]
  const sections = sectionsForGrade(grade) as readonly string[]
  const section = sections.includes(q.section ?? '') ? q.section! : sections[0]
  const period = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.period ?? '') ? q.period! : 'all'
  const { cards, months } = await fetchClassReportCards(await createClient(), grade, section, period)
  return <ReportCardsContent basePath="/super-admin/marks" grade={grade} section={section} period={period} months={months} cards={cards} />
}
