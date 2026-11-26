import MarksClassDetailContent from '@/components/dashboard/modules/MarksClassDetailContent'
import { fetchClassMarks } from '@/lib/marks/class-detail'
import { fetchSubjects } from '@/lib/actions/subjects'
import { GRADES, sectionsForGrade, type Grade, type Section } from '@/lib/students/constants'

export default async function SuperAdminMarksClassPage({
  params,
}: {
  params: Promise<{ grade: string; section: string }>
}) {
  const { grade, section } = await params
  const isValid = GRADES.includes(grade as Grade) && sectionsForGrade(grade as Grade).includes(section as Section)
  const [marks, subjects] = isValid ? await Promise.all([fetchClassMarks(grade, section), fetchSubjects()]) : [[], []]
  const gradeSubjects = subjects.filter((s) => s.gradeLevel === grade).map((s) => s.name)

  return <MarksClassDetailContent grade={grade} section={section} basePath="/super-admin/marks" marks={marks} gradeSubjects={gradeSubjects} />
}
