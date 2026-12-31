'use client'

import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, Save, CheckCircle2, AlertCircle, Upload } from 'lucide-react'
import MarksBulkUploadModal from '@/components/dashboard/modules/MarksBulkUploadModal'
import { GRADES, sectionsForGrade } from '@/lib/students/constants'
import { fetchMarkSheetAction, saveMarkSheetAction } from '@/lib/actions/mark-sheet'
import { EMPTY_ROW, rowState, sameRow, sheetChanges, type SheetRow } from '@/lib/marks/sheet'
import { letterGrade } from '@/lib/marks/letter-grade'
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
  const [rows, setRows] = useState<Record<string, SheetRow>>({})
  const [saved, setSaved] = useState<Record<string, SheetRow>>({})
  const [view, setView] = useState<'all' | 'blank' | 'absent'>('all')
  const [reload, setReload] = useState(0)
  const [notTaking, setNotTaking] = useState<string[]>([])
  const [savedTotal, setSavedTotal] = useState<number | null>(null)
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
    setRows({})
    setSaved({})
    setNotTaking([])
    setSavedTotal(null)
    if (!subject || roster.length === 0) return
    void fetchMarkSheetAction({ grade, section, subject, examType, examDate }).then((res) => {
      if (cancelled || !res.ok) return
      const prefill: Record<string, SheetRow> = {}
      let recordedMax: number | null = null
      for (const e of res.entries) {
        prefill[e.studentId] = { score: e.score === null ? '' : String(e.score), absent: e.absent, remarks: e.remarks }
        recordedMax = e.maxScore ?? recordedMax
      }
      // Keep anyone who already has something saved, so it can still be corrected.
      setNotTaking((res.notTaking ?? []).filter((id) => !prefill[id]))
      setRows(prefill)
      setSaved(prefill)
      setSavedTotal(recordedMax)
      setMaxScore(String(recordedMax ?? 100))
    })
    return () => { cancelled = true }
  }, [grade, section, roster.length, subject, examType, examDate, reload])

  useEffect(() => { setStatus('idle'); setError('') }, [grade, section, subject, examType, examDate])

  const maxScoreNum = Number(maxScore) || 0
  const rowOf = (id: string) => rows[id] ?? EMPTY_ROW
  const patch = (id: string, change: Partial<SheetRow>) => {
    setRows((prev) => ({ ...prev, [id]: { ...(prev[id] ?? EMPTY_ROW), ...change } }))
    setStatus('idle')
  }
  const setScore = (id: string, value: string) => {
    if (value !== '' && (!/^\d{1,4}$/.test(value) || Number(value) > maxScoreNum)) return
    patch(id, { score: value, absent: false })
  }
  // Enter / arrow keys move down the column, like a spreadsheet.
  const moveFocus = (e: KeyboardEvent<HTMLInputElement>, index: number) => {
    const step = e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    document.querySelector<HTMLInputElement>(`input[data-score-index="${index + step}"]`)?.focus()
  }

  const takers = roster.filter((s) => !notTaking.includes(s.id))
  const counts = { entered: 0, absent: 0, blank: 0 }
  for (const s of takers) counts[rowState(rowOf(s.id))]++
  const changes = sheetChanges(takers.map((s) => s.id), saved, rows, savedTotal !== null && maxScoreNum > 0 && maxScoreNum !== savedTotal)
  const changeCount = changes.scores.length + changes.absent.length + changes.cleared.length
  const visible = takers.filter((s) => view === 'all' || rowState(saved[s.id] ?? EMPTY_ROW) === view)

  const handleSave = async () => {
    setError('')
    if (changes.scores.some((e) => e.score > maxScoreNum)) {
      setError(`A score is above the total of ${maxScoreNum}. Raise the total or correct the score.`)
      setStatus('error')
      return
    }
    if (changes.cleared.length > 0 && !window.confirm(`Delete the saved marks of ${changes.cleared.length} student(s)?`)) return
    setStatus('saving')
    const outcome = await saveMarkSheetAction({ grade, section, subject, examType, examDate, maxScore: maxScoreNum, ...changes })
    if (!outcome.ok) {
      setError(outcome.error)
      setStatus('error')
      return
    }
    setStatus('saved')
    setReload((n) => n + 1)
  }

  return (
    <>
      <div>
        <Link href={basePath} className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-neutral-500 hover:text-ink-700 transition-colors no-underline mb-1 group">
          <ArrowLeft size={13} className="group-hover:-translate-x-0.5 transition-transform" /> Marks
        </Link>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-[20px] font-bold text-neutral-900">Enter Marks</h1>
                      </div>
          <button type="button" onClick={() => setBulkOpen(true)} className="inline-flex items-center gap-2 text-[13px] font-semibold px-3.5 py-2 rounded-xl border border-ink-200 text-ink-700 bg-white hover:bg-ink-50">
            <Upload size={14} /> Bulk upload
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-neutral-300 shadow-1 p-2 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        <div>
          <label className="block text-[10.5px] font-semibold text-neutral-900 uppercase tracking-wider mb-0.5">Grade</label>
          <select value={grade} onChange={(e) => setGrade(e.target.value as typeof grade)} className="w-full text-[13px] border border-neutral-200 rounded-lg px-2 py-1 text-neutral-900 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300 cursor-pointer">
            {GRADES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10.5px] font-semibold text-neutral-900 uppercase tracking-wider mb-0.5">Section</label>
          <select value={section} onChange={(e) => setSection(e.target.value as typeof section)} className="w-full text-[13px] border border-neutral-200 rounded-lg px-2 py-1 text-neutral-900 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300 cursor-pointer">
            {sectionsForGrade(grade).map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10.5px] font-semibold text-neutral-900 uppercase tracking-wider mb-0.5">Subject</label>
          <select value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full text-[13px] border border-neutral-200 rounded-lg px-2 py-1 text-neutral-900 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300 cursor-pointer">
            {gradeSubjects.length === 0 && <option value="">No subjects for this grade</option>}
            {gradeSubjects.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10.5px] font-semibold text-neutral-900 uppercase tracking-wider mb-0.5">Exam Type</label>
          <select value={examType} onChange={(e) => setExamType(e.target.value as typeof examType)} className="w-full text-[13px] border border-neutral-200 rounded-lg px-2 py-1 text-neutral-900 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300 cursor-pointer">
            {EXAM_TYPES.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10.5px] font-semibold text-neutral-900 uppercase tracking-wider mb-0.5">Exam Month</label>
          <select value={examDate.slice(0, 7)} onChange={(e) => setExamDate(dateInMonth(e.target.value, examDate, todayIso))} className="w-full text-[13px] border border-neutral-200 rounded-lg px-2 py-1 text-neutral-900 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300 cursor-pointer">
            {!examMonths.some((m) => m.key === examDate.slice(0, 7)) && <option value={examDate.slice(0, 7)}>{examDate.slice(0, 7)}</option>}
            {examMonths.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10.5px] font-semibold text-neutral-900 uppercase tracking-wider mb-0.5">Exam Date</label>
          <input type="date" value={examDate} max={todayIso} onChange={(e) => e.target.value && setExamDate(e.target.value)} className="w-full text-[13px] font-mono border border-neutral-200 rounded-lg px-2 py-1 text-neutral-900 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300" />
        </div>
        <div>
          <label className="block text-[10.5px] font-semibold text-neutral-900 uppercase tracking-wider mb-0.5">Total Marks</label>
          <input value={maxScore} onChange={(e) => setMaxScore(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" className="w-full text-[13px] font-mono border border-neutral-200 rounded-lg px-2 py-1 text-neutral-900 bg-white focus:outline-none focus:ring-1 focus:ring-ink-300" />
        </div>
      </div>

      {status === 'error' && (
        <div className="flex items-start gap-2.5 bg-danger-bg border border-danger/20 rounded-xl p-3.5">
          <AlertCircle size={14} className="text-danger mt-0.5 shrink-0" />
          <p className="text-[12.5px] text-danger leading-relaxed">{error}</p>
        </div>
      )}

      <div className="bg-white rounded-xl border border-neutral-300 shadow-1">
        <div className="sticky top-0 z-10 bg-white rounded-t-xl flex items-center justify-between gap-3 flex-wrap px-3 py-2 border-b border-neutral-300">
          <div>
            <h2 className="text-[13px] font-bold text-neutral-900">Grade {grade}-{section} · {subject} · {EXAM_TYPES.find((e) => e.value === examType)?.label} · {examDate}</h2>
            <p className="text-[12px] text-neutral-900">{counts.entered} entered · {counts.absent} absent · <strong>{counts.blank} not entered</strong></p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {([['all', 'All'], ['blank', 'Not entered'], ['absent', 'Absent']] as const).map(([key, label]) => (
              <button key={key} type="button" onClick={() => setView(key)} aria-pressed={view === key} className={`text-[12px] font-semibold px-2.5 py-1 rounded-lg border ${view === key ? 'bg-ink-700 text-white border-ink-700' : 'bg-white text-neutral-900 border-neutral-300'}`}>{label}</button>
            ))}
            <button
              onClick={handleSave}
              disabled={changeCount === 0 || !subject || maxScoreNum < 1 || status === 'saving'}
              className={`flex items-center gap-2 text-[13px] font-semibold px-3.5 py-1.5 rounded-lg disabled:cursor-not-allowed ${status === 'saved' && changeCount === 0 ? 'bg-success-bg text-success' : 'bg-ink-700 text-white hover:bg-ink-800 disabled:opacity-40'}`}
            >
              {status === 'saved' && changeCount === 0 ? <><CheckCircle2 size={14} /> Saved</> : <><Save size={14} /> {status === 'saving' ? 'Saving…' : changeCount ? `Save ${changeCount} change${changeCount === 1 ? '' : 's'}` : 'Save'}</>}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[12.5px] text-neutral-900 border-collapse">
            <thead>
              <tr className="bg-neutral-100 text-left text-[11px] font-bold uppercase tracking-wider">
                <th className="px-2 py-1.5 w-10">#</th>
                <th className="px-2 py-1.5">Student</th>
                <th className="px-2 py-1.5">Roll</th>
                <th className="px-2 py-1.5 w-32">Marks / {maxScoreNum}</th>
                <th className="px-2 py-1.5 w-16">Grade</th>
                <th className="px-2 py-1.5 w-20">Absent</th>
                <th className="px-2 py-1.5">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((s, index) => {
                const row = rowOf(s.id)
                const state = rowState(row)
                const changed = !sameRow(saved[s.id] ?? EMPTY_ROW, row)
                return (
                  <tr key={s.id} data-state={state} className={`border-b border-neutral-300 ${state === 'absent' ? 'bg-danger-bg' : state === 'entered' ? 'bg-success-bg' : 'bg-neutral-200'}`}>
                    <td className={`px-2 py-0.5 font-mono border-l-4 ${changed ? 'border-l-ink-700' : 'border-l-transparent'}`}>{takers.indexOf(s) + 1}</td>
                    <td className="px-2 py-0.5 font-medium whitespace-nowrap">{s.full_name}</td>
                    <td className="px-2 py-0.5 font-mono whitespace-nowrap">{s.roll_number}</td>
                    <td className="px-2 py-0.5">
                      <div className="flex items-center gap-1">
                        <input
                          aria-label={`Marks for ${s.full_name}`}
                          data-score-index={index}
                          value={row.score}
                          disabled={row.absent}
                          onChange={(e) => setScore(s.id, e.target.value)}
                          onKeyDown={(e) => moveFocus(e, index)}
                          placeholder={row.absent ? 'Abs' : ''}
                          inputMode="numeric"
                          className="w-16 text-center px-1 py-0.5 bg-white border border-neutral-400 rounded-md font-mono text-[13px] font-semibold disabled:bg-neutral-100 focus:outline-none focus:ring-2 focus:ring-ink-600"
                        />
                        <button type="button" onClick={() => setScore(s.id, '0')} aria-label={`Give ${s.full_name} zero`} className="w-6 py-0.5 rounded-md border border-neutral-400 bg-white font-mono font-semibold">0</button>
                      </div>
                    </td>
                    <td className="px-2 py-0.5 font-mono font-bold">{state === 'entered' && maxScoreNum > 0 ? letterGrade(Number(row.score), maxScoreNum) : state === 'absent' ? 'Abs' : ''}</td>
                    <td className="px-2 py-0.5">
                      <button type="button" onClick={() => patch(s.id, row.absent ? { absent: false } : { absent: true, score: '' })} aria-pressed={row.absent} aria-label={`Mark ${s.full_name} absent`} className={`px-2 py-0.5 rounded-md border font-semibold ${row.absent ? 'bg-danger text-white border-danger' : 'bg-white border-neutral-400'}`}>
                        {row.absent ? 'Absent' : 'Abs'}
                      </button>
                    </td>
                    <td className="px-2 py-0.5">
                      <input aria-label={`Remarks for ${s.full_name}`} value={row.remarks} maxLength={200} disabled={state === 'blank'} onChange={(e) => patch(s.id, { remarks: e.target.value })} className="w-full min-w-[120px] px-1.5 py-0.5 bg-white border border-neutral-300 rounded-md disabled:bg-transparent disabled:border-transparent focus:outline-none focus:ring-2 focus:ring-ink-600" />
                    </td>
                  </tr>
                )
              })}
              {visible.length === 0 && (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-[13px]">{takers.length === 0 ? 'No students in this class take this subject.' : 'No students in this view.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {bulkOpen && <MarksBulkUploadModal onClose={() => setBulkOpen(false)} />}
    </>
  )
}
