import { NextResponse } from 'next/server'
import { GRADES, sectionsForGrade, type Grade } from '@/lib/students/constants'
import { requireExportRole, xlsxResponse } from '@/lib/exports/auth'
import { fetchClassResultRows } from '@/lib/exports/class-result'
import { XLSX_MIME, buildWorkbook } from '@/lib/exports/workbook'
import { logAction } from '@/lib/audit/log'

export const runtime = 'nodejs'

// The result of one test as an Excel sheet: one class section, one subject, one date.
export async function GET(request: Request) {
  const auth = await requireExportRole(request, ['super_admin', 'marks_admin'])
  if (!auth.ok) return auth.response

  const url = new URL(request.url)
  const grade = url.searchParams.get('grade') ?? ''
  const section = url.searchParams.get('section') ?? ''
  const subject = (url.searchParams.get('subject') ?? '').trim()
  const date = url.searchParams.get('date') ?? ''
  if (!GRADES.includes(grade as Grade) || !sectionsForGrade(grade as Grade).includes(section as never)) {
    return NextResponse.json({ error: 'Choose a valid class and section.' }, { status: 400 })
  }
  const realDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().startsWith(date)
  if (!realDate || !subject || subject.length > 100) {
    return NextResponse.json({ error: 'Choose a date and a subject.' }, { status: 400 })
  }

  const { rows, marked } = await fetchClassResultRows(auth.supabase, grade, section, subject, date)
  if (marked === 0) return NextResponse.json({ error: `No ${subject} exam was ever added for Grade ${grade}-${section} on ${date}. Check the date and the subject.` }, { status: 404 })

  const bytes = await buildWorkbook({
    title: `Result - ${grade} ${section} - ${subject} - ${date}`,
    sheetName: `${grade} ${section} ${subject}`,
    columns: [
      { header: 'Sr', key: 'serial', width: 6, align: 'center' },
      { header: 'GR Number', key: 'gr', width: 14 },
      { header: 'Roll No', key: 'roll', width: 14 },
      { header: 'Student Name', key: 'name', width: 32 },
      { header: 'Class', key: 'className', width: 10, align: 'center' },
      { header: 'Subject', key: 'subject', width: 18 },
      { header: 'Exam', key: 'exam', width: 13 },
      { header: 'Exam Date', key: 'date', width: 13, align: 'center' },
      { header: 'Obtained Marks', key: 'obtained', width: 11, align: 'center' },
      { header: 'Total Marks', key: 'total', width: 10, align: 'center' },
      { header: 'Percentage', key: 'percentage', width: 12, align: 'center' },
      { header: 'Grade', key: 'grade', width: 12, align: 'center' },
    ],
    rows: rows.map((r) => ({ ...r, className: `${grade} ${section}`, subject, date })),
  })

  await logAction(auth.supabase, auth.userId, `Exported result - Grade ${grade} ${section} · ${subject} · ${date} · ${marked} marks`)
  const safe = `${grade}-${section}-${subject}-${date}`.replace(/[^A-Za-z0-9-]+/g, '_')
  return xlsxResponse(bytes, `result-${safe}.xlsx`, XLSX_MIME)
}
