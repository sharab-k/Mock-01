'use client'

import { useMemo, useState } from 'react'
import { AlertCircle, Download } from 'lucide-react'
import { downloadResultFile } from '@/lib/exports/download-result'

type Props = {
  grade: string
  section: string
  /** The grade's subject list. Subjects that only exist on saved marks are added to it. */
  subjects?: string[]
  marks: { subject: string }[]
}

const FIELD = 'w-full text-[13px] border border-neutral-200 rounded-xl px-3 py-2.5 text-neutral-700 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300'
const LABEL = 'block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5'

// Download the result of one test: choose the date, then the subject. Any date can be chosen; if no such exam was
// ever added, a pop-up says so and nothing is downloaded.
export default function ClassResultDownload({ grade, section, subjects: gradeSubjects = [], marks }: Props) {
  const [date, setDate] = useState('')
  const [subject, setSubject] = useState('')
  const [busy, setBusy] = useState(false)
  const [popup, setPopup] = useState<{ title: string; message: string } | null>(null)
  const today = new Date().toISOString().slice(0, 10)

  const subjects = useMemo(
    () => Array.from(new Set([...gradeSubjects, ...marks.map((m) => m.subject)])).sort(),
    [gradeSubjects, marks],
  )
  const ready = date !== '' && subject !== '' && !busy

  const download = async () => {
    setBusy(true)
    const res = await downloadResultFile({ grade, section, subject, date })
    setBusy(false)
    if (!res.ok) setPopup({ title: res.notEnrolled ? 'This exam was not enrolled' : 'Could not download', message: res.error })
  }

  return (
    <div className="bg-white rounded-2xl border border-neutral-200 shadow-1 p-4">
      <h2 className="text-[14px] font-semibold text-neutral-900">Download result</h2>
      <p className="text-[11.5px] text-neutral-400 mt-0.5 mb-3">The whole class&apos;s result for one test, as an Excel file.</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <label>
          <span className={LABEL}>Date</span>
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={`${FIELD} font-mono`} />
        </label>
        <label>
          <span className={LABEL}>Subject</span>
          <select value={subject} onChange={(e) => setSubject(e.target.value)} className={`${FIELD} cursor-pointer`}>
            <option value="">Select a subject</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <button type="button" onClick={download} disabled={!ready} className="inline-flex items-center justify-center gap-2 text-[13px] font-semibold px-3.5 py-2.5 rounded-xl bg-ink-700 text-white hover:bg-ink-800 disabled:opacity-40 disabled:cursor-not-allowed">
          <Download size={14} /> {busy ? 'Preparing…' : 'Download Excel'}
        </button>
      </div>

      {popup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 p-4">
          <div role="alertdialog" aria-modal="true" aria-labelledby="result-popup-title" className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-5 text-center">
            <div className="w-11 h-11 rounded-full bg-danger-bg text-danger flex items-center justify-center mx-auto mb-3">
              <AlertCircle size={20} />
            </div>
            <h3 id="result-popup-title" className="text-[15px] font-semibold text-neutral-900">{popup.title}</h3>
            <p className="text-[13px] text-neutral-500 mt-1.5 leading-relaxed">{popup.message}</p>
            <button type="button" autoFocus onClick={() => setPopup(null)} className="mt-4 w-full text-[13px] font-semibold px-3.5 py-2.5 rounded-xl bg-ink-700 text-white hover:bg-ink-800">OK</button>
          </div>
        </div>
      )}
    </div>
  )
}
