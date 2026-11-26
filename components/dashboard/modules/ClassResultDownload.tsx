'use client'

import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'

type Props = {
  grade: string
  section: string
  /** The class's saved marks — only their dates and subjects are used, to offer tests that really exist. */
  marks: { subject: string; examDate: string }[]
}

const SELECT = 'w-full text-[13px] border border-neutral-200 rounded-xl px-3 py-2.5 text-neutral-700 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
const LABEL = 'block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5'

// Download the result of one test: choose the date, then the subject held on that date.
export default function ClassResultDownload({ grade, section, marks }: Props) {
  const [date, setDate] = useState('')
  const [subject, setSubject] = useState('')

  const dates = useMemo(() => Array.from(new Set(marks.map((m) => m.examDate))).sort().reverse(), [marks])
  const subjects = useMemo(
    () => Array.from(new Set(marks.filter((m) => m.examDate === date).map((m) => m.subject))).sort(),
    [marks, date],
  )

  if (dates.length === 0) return null
  const ready = date !== '' && subjects.includes(subject)
  const href = `/api/marks/export?${new URLSearchParams({ grade, section, subject, date }).toString()}`
  const button = 'inline-flex items-center justify-center gap-2 text-[13px] font-semibold px-3.5 py-2.5 rounded-xl no-underline'

  return (
    <div className="bg-white rounded-2xl border border-neutral-200 shadow-1 p-4">
      <h2 className="text-[14px] font-semibold text-neutral-900">Download result</h2>
      <p className="text-[11.5px] text-neutral-400 mt-0.5 mb-3">The whole class&apos;s result for one test, as an Excel file.</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <label>
          <span className={LABEL}>Date</span>
          <select value={date} onChange={(e) => { setDate(e.target.value); setSubject('') }} className={`${SELECT} font-mono`}>
            <option value="">Select a date</option>
            {dates.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label>
          <span className={LABEL}>Subject</span>
          <select value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!date} className={SELECT}>
            <option value="">{date ? 'Select a subject' : 'Select a date first'}</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        {ready ? (
          <a href={href} className={`${button} bg-ink-700 text-white hover:bg-ink-800`}>
            <Download size={14} /> Download Excel
          </a>
        ) : (
          <button type="button" disabled className={`${button} bg-ink-700 text-white opacity-40 cursor-not-allowed`}>
            <Download size={14} /> Download Excel
          </button>
        )}
      </div>
    </div>
  )
}
