import MarksEnterContent from '@/components/dashboard/modules/MarksEnterContent'
import { fetchMarksEntryData } from '@/lib/marks/enter-data'
import { fetchSubjects } from '@/lib/actions/subjects'

export default async function SuperAdminEnterMarksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams
  const one = (k: string) => (typeof q[k] === 'string' ? (q[k] as string) : undefined)
  const initial = { grade: one('grade'), section: one('section'), subject: one('subject'), examType: one('type'), examDate: one('date') }
  const [{ roster }, subjects] = await Promise.all([fetchMarksEntryData(), fetchSubjects()])
  return <MarksEnterContent basePath="/super-admin/marks" roster={roster} subjects={subjects} initial={initial} />
}
