'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Save, CheckCircle2, AlertCircle, Upload } from 'lucide-react'
import MarksBulkUploadModal from '@/components/dashboard/modules/MarksBulkUploadModal'
import { GRADES, sectionsForGrade, INITIALS } from '@/lib/students/constants'
import { bulkSaveMarksAction, fetchExistingMarksAction } from '@/lib/actions/marks'
import type { EnterRosterStudent } from '@/lib/marks/enter-data'
import type { Subject } from '@/lib/actions/subjects'
import { dateInMonth, recentMonths } from '@/lib/reports/months'

const EXAM_TYPES: { value: 'monthly' | 'half_yearly' | 'final'; label: string }[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'half_yearly', label: 'Half-Yearly' },
  { value: 'final', label: 'Final' },
]

type Props = {
  /** Route prefix for this dashboard's own links — lets Super Admin render the
   *  identical bulk-entry flow within its own shell. */
  basePath?: string
  roster: EnterRosterStudent[]
  /** Every grade's real subject list — the subject picker follows the selected grade. */
  subjects: Subject[]
  /** Opened from a class's mark list ("Edit"): which class, subject and test to show, with its saved marks filled in. */
  initial?: { grade?: string; section?: string; subject?: string; examType?: string; examDate?: string }
}

export default function MarksEnterContent({ basePath = '/marks', roster: fullRoster, subjects, initial }: Props) {
  const startGrade = (GRADES as readonly string[]).includes(initial?.grade ?? '') ? (initial!.grade as (typeof GRADES)[number]) : GRADES[0]
  const startSection = (sectionsForGrade(startGrade) as readonly string[]).includes(initial?.section ?? '') ? (initial!.section as ReturnType<typeof sectionsForGrade>[number]) : sectionsForGrade(startGrade)[0]
  const [grade, setGrade] = useState(startGrade)
  const [section, setSection] = useState(startSection)
  const [subject, setSubject] = useState(initial?.subject ?? '')
  const [maxScore, setMaxScore] = useState('100')
  const todayIso = new Date().toISOString().slice(0, 10)
  const [examDate, setExamDate] = useState(/^\d{4}-\d{2}-\d{2}$/.test(initial?.examDate ?? '') && initial!.examDate! <= todayIso ? initial!.examDate! : todayIso)
  const [examType, setExamType] = useState<'monthly' | 'half_yearly' | 'final'>(EXAM_TYPES.find((e) => e.value === initial?.examType)?.value ?? EXAM_TYPES[0].value)
  const [scores, setScores] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [error, setError] = useState('')
  const [bulkOpen, setBulkOpen] = useState(false)
  const examMonths = useMemo(() => recentMonths(18), [])

  const roster = useMemo(
    () => fullRoster.filter((s) => s.grade === grade && s.section === section),
    [fullRoster, grade, section],
  )

  // Section options depend on grade (9-10 are Boys/Girls, 11-12 are A-D) —
  // reset to the first valid option whenever grade changes.
  const gradeSubjects = useMemo(() => subjects.filter((s) => s.gradeLevel === grade).map((s) => s.name), [subjects, grade])

  useEffect(() => {
    if (!gradeSubjects.includes(subject)) setSubject(gradeSubjects[0] ?? '')
  }, [gradeSubjects, subject])

  useEffect(() => {
    const valid = sectionsForGrade(grade)
    if (!valid.includes(section)) setSection(valid[0])
  }, [grade, section])

  // Pre-fill with whatever is already saved for this class / subject / exam /
  // date — fetched on demand rather than shipping every mark in the school.
  useEffect(() => {
    let cancelled = false
    setScores({})
    setStatus('idle')
    if (!subject || roster.length === 0) return
    void fetchExistingMarksAction({ grade, section, subject, examType, examDate }).then((res) => {
      if (cancelled || !res.ok) return
      const prefill: Record<string, string> = {}
      let recordedMax: number | null = null
      for (const m of res.marks) {
        prefill[m.student_id] = String(m.score)
        recordedMax = m.max_score
      }
      setScores(prefill)
      setMaxScore(String(recordedMax ?? 100))
    })
    return () => { cancelled = true }
  }, [grade, section, roster.length, subject, examType, examDate])

  const setScore = (studentId: string, value: string) => {
    if (value !== '' && (!/^\d{1,4}$/.test(value) || Number(value) > maxScoreNum)) return
    setScores((prev) => ({ ...prev, [studentId]: value }))
    setStatus('idle')
  }

  const maxScoreNum = Number(maxScore) || 0
  const enteredCount = roster.filter((s) => scores[s.id] !== undefined && scores[s.id] !== '').length

  const handleSave = async () => {
    setStatus('saving')
    setError('')

    const entries = roster
      .filter((s) => scores[s.id] !== undefined && scores[s.id] !== '')
      .map((s) => ({ studentId: s.id, studentName: s.full_name, score: Number(scores[s.id]) }))

    const over = entries.find((e) => e.score > maxScoreNum)
    if (over) {
      setError(`${over.studentName}'s score is above the total of ${maxScoreNum}. Raise the total or correct the score.`)
      setStatus('error')
      return
    }

    const outcome = await bulkSaveMarksAction({ subject, examType, maxScore: maxScoreNum, examDate, classLabel: `Grade ${grade}-${section}`, entries })

    if (!outcome.ok) {
      setError(outcome.error)
      setStatus('error')
      return
    }

    setStatus('saved')
    setTimeout(() => setStatus('idle'), 3000)
  }

  return (
    <>
      <div>
        <Link href={basePath} className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-neutral-500 hover:text-ink-700 transition-colors no-underline mb-4 group">
          <ArrowLeft size={13} className="group-hover:-translate-x-0.5 transition-transform" /> Marks
        </Link>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-[20px] font-bold text-neutral-900">Enter Marks</h1>
            <p className="text-[13px] text-neutral-500 mt-0.5">Bulk entry for one class, subject, and exam at a time</p>
          </div>
          <button type="button" onClick={() => setBulkOpen(true)} className="inline-flex items-center gap-2 text-[13px] font-semibold px-3.5 py-2 rounded-xl border border-ink-200 text-ink-700 bg-white hover:bg-ink-50">
            <Upload size={14} /> Bulk upload
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 shadow-1 p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">Grade</label>
          <select value={grade} onChange={(e) => setGrade(e.target.value as typeof grade)} className="w-full text-[13px] border border-neutral-200 rounded-xl px-3 py-2.5 text-neutral-700 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300 cursor-pointer">
            {GRADES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">Section</label>
          <select value={section} onChange={(e) => setSection(e.target.value as typeof section)} className="w-full text-[13px] border border-neutral-200 rounded-xl px-3 py-2.5 text-neutral-700 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300 cursor-pointer">
            {sectionsForGrade(grade).map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">Subject</label>
          <select value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full text-[13px] border border-neutral-200 rounded-xl px-3 py-2.5 text-neutral-700 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300 cursor-pointer">
            {gradeSubjects.length === 0 && <option value="">No subjects for this grade</option>}
            {gradeSubjects.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">Exam Type</label>
          <select value={examType} onChange={(e) => setExamType(e.target.value as typeof examType)} className="w-full text-[13px] border border-neutral-200 rounded-xl px-3 py-2.5 text-neutral-700 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300 cursor-pointer">
            {EXAM_TYPES.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">Exam Month</label>
          <select value={examDate.slice(0, 7)} onChange={(e) => setExamDate(dateInMonth(e.target.value, examDate, todayIso))} className="w-full text-[13px] border border-neutral-200 rounded-xl px-3 py-2.5 text-neutral-700 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300 cursor-pointer">
            {!examMonths.some((m) => m.key === examDate.slice(0, 7)) && <option value={examDate.slice(0, 7)}>{examDate.slice(0, 7)}</option>}
            {examMonths.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">Exam Date</label>
          <input type="date" value={examDate} max={todayIso} onChange={(e) => e.target.value && setExamDate(e.target.value)} className="w-full text-[13px] font-mono border border-neutral-200 rounded-xl px-3 py-2.5 text-neutral-700 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">Total Marks</label>
          <input value={maxScore} onChange={(e) => setMaxScore(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" className="w-full text-[13px] font-mono border border-neutral-200 rounded-xl px-3 py-2.5 text-neutral-700 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300" />
        </div>
      </div>

      {status === 'error' && (
        <div className="flex items-start gap-2.5 bg-danger-bg border border-danger/20 rounded-xl p-3.5">
          <AlertCircle size={14} className="text-danger mt-0.5 shrink-0" />
          <p className="text-[12.5px] text-danger leading-relaxed">{error}</p>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-neutral-200 shadow-1 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <div>
            <h2 className="text-[14px] font-semibold text-neutral-900">Grade {grade}-{section} · {subject} · {EXAM_TYPES.find((e) => e.value === examType)?.label} · {examDate}</h2>
            <p className="text-[11.5px] text-neutral-400 mt-0.5">{enteredCount} of {roster.length} scores entered</p>
          </div>
          <button
            onClick={handleSave}
            disabled={enteredCount === 0 || !subject || maxScoreNum < 1 || status === 'saving'}
            className={`flex items-center gap-2 text-[13px] font-semibold px-3.5 py-2 rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
              status === 'saved' ? 'bg-success-bg text-success' : 'bg-ink-700 text-white hover:bg-ink-800'
            }`}
          >
            {status === 'saved' ? <><CheckCircle2 size={14} /> Saved</> : <><Save size={14} /> {status === 'saving' ? 'Saving…' : 'Save All'}</>}
          </button>
        </div>

        <div className="divide-y divide-neutral-100">
          {roster.map((s) => (
            <div key={s.id} className="flex items-center gap-4 px-5 py-3.5">
              <div className="w-8 h-8 rounded-full bg-ink-100 text-ink-700 flex items-center justify-center font-mono text-[10px] font-bold shrink-0">{INITIALS(s.full_name)}</div>
              <div className="flex-1 min-w-0">
                <span className="block text-[13px] font-medium text-neutral-900 truncate">{s.full_name}</span>
                <span className="block text-[11px] font-mono text-neutral-400">GR {s.gr_number ?? '—'} · {s.roll_number}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  value={scores[s.id] ?? ''}
                  onChange={(e) => setScore(s.id, e.target.value)}
                  placeholder="—"
                  inputMode="numeric"
                  className="w-16 text-center px-2 py-2 border border-neutral-200 rounded-xl text-[13px] font-mono focus:outline-none focus:border-ink-400 focus:ring-2 focus:ring-ink-400/10 transition-all"
                />
                <span className="text-[12px] text-neutral-400 font-mono">/ {maxScoreNum}</span>
              </div>
            </div>
          ))}
          {roster.length === 0 && (
            <div className="px-5 py-10 text-center text-[13px] text-neutral-400">No students in this class.</div>
          )}
        </div>
      </div>
      {bulkOpen && <MarksBulkUploadModal onClose={() => setBulkOpen(false)} />}
    </>
  )
}
