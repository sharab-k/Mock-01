'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Download, Printer } from 'lucide-react'
import { GRADES, sectionsForGrade, type Grade } from '@/lib/students/constants'
import type { ReportCard } from '@/lib/reports/report-card'
import { monthLabel } from '@/lib/reports/aggregate'

type Props = { basePath: string; grade: string; section: string; period: string; months: string[]; cards: ReportCard[] }

const FIELD = 'text-[13px] border border-neutral-400 rounded-lg px-2.5 py-1.5 bg-white text-neutral-900 cursor-pointer'
const BUTTON = 'inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-3 py-1.5 rounded-lg border border-neutral-400 bg-white text-neutral-900 hover:bg-neutral-100 no-underline'
const CELL = 'border border-neutral-400 px-2 py-1'
const pct = (v: number | null) => (v === null ? '—' : `${v}%`)

export default function ReportCardsContent({ basePath, grade, section, period, months, cards }: Props) {
  const router = useRouter()
  const [studentId, setStudentId] = useState('')
  const card = cards.find((c) => c.id === studentId)
  const go = (next: { grade?: string; section?: string; period?: string }) => {
    const g = next.grade ?? grade
    const sections = sectionsForGrade(g as Grade) as readonly string[]
    const s = next.section ?? (sections.includes(section) ? section : sections[0])
    router.push(`${basePath}/report-cards?${new URLSearchParams({ grade: g, section: s, period: next.period ?? period })}`)
  }
  const href = (id?: string, inline?: boolean) =>
    `/api/reports/report-card?${new URLSearchParams({ grade, section, period, ...(id ? { studentId: id } : {}), ...(inline ? { inline: '1' } : {}) })}`
  const subjects = Array.from(new Set(cards.flatMap((c) => c.lines.map((l) => l.subject)))).sort()

  const actions = (id?: string) => (
    <span className="inline-flex gap-2">
      <a href={href(id, true)} target="_blank" rel="noreferrer" className={BUTTON}><Printer size={13} /> Print</a>
      <a href={href(id)} className={BUTTON}><Download size={13} /> Download PDF</a>
    </span>
  )

  return (
    <>
      <h1 className="text-[20px] font-bold text-neutral-900">Report Cards</h1>
      <div className="flex items-center gap-2 flex-wrap">
        <select aria-label="Grade" value={grade} onChange={(e) => { setStudentId(''); go({ grade: e.target.value }) }} className={FIELD}>
          {GRADES.map((g) => <option key={g} value={g}>Grade {g}</option>)}
        </select>
        <select aria-label="Section" value={section} onChange={(e) => { setStudentId(''); go({ section: e.target.value }) }} className={FIELD}>
          {sectionsForGrade(grade as Grade).map((s) => <option key={s} value={s}>Section {s}</option>)}
        </select>
        <select aria-label="Period" value={period} onChange={(e) => go({ period: e.target.value })} className={FIELD}>
          <option value="all">Consolidated (all exams)</option>
          {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
        <select aria-label="Student" value={studentId} onChange={(e) => setStudentId(e.target.value)} className={FIELD}>
          <option value="">Whole class ({cards.length})</option>
          {cards.map((c) => <option key={c.id} value={c.id}>{c.fullName} · {c.rollNumber}</option>)}
        </select>
        {cards.length > 0 && actions(card?.id)}
      </div>

      {cards.length === 0 ? (
        <p className="text-[13px] text-neutral-900">No students in this class.</p>
      ) : card ? (
        <div className="bg-white border border-neutral-400 rounded-xl p-4 overflow-x-auto">
          <p className="text-[15px] font-bold text-neutral-900">{card.fullName}</p>
          <p className="text-[12.5px] text-neutral-900 mb-3">Class {grade}-{section} · Roll {card.rollNumber}{card.grNumber ? ` · GR ${card.grNumber}` : ''}</p>
          <table className="w-full min-w-[560px] text-[13px] text-neutral-900 border-collapse">
            <thead><tr className="bg-ink-100 text-left">{['Subject', 'Obtained', 'Total', '%', 'Grade', 'Absent', 'Remarks'].map((h) => <th key={h} className={CELL}>{h}</th>)}</tr></thead>
            <tbody>
              {card.lines.map((l) => (
                <tr key={l.subject}>
                  <td className={`${CELL} font-medium`}>{l.subject}</td>
                  <td className={`${CELL} font-mono`}>{l.total ? l.obtained : '—'}</td>
                  <td className={`${CELL} font-mono`}>{l.total || '—'}</td>
                  <td className={`${CELL} font-mono`}>{pct(l.percentage)}</td>
                  <td className={`${CELL} font-mono font-bold`}>{l.grade}</td>
                  <td className={`${CELL} font-mono`}>{l.absences || ''}</td>
                  <td className={CELL}>{l.remarks}</td>
                </tr>
              ))}
              <tr className="bg-ink-100 font-bold">
                <td className={CELL}>Overall</td>
                <td className={`${CELL} font-mono`}>{card.obtained}</td>
                <td className={`${CELL} font-mono`}>{card.total}</td>
                <td className={`${CELL} font-mono`}>{pct(card.percentage)}</td>
                <td className={`${CELL} font-mono`}>{card.grade}</td>
                <td className={CELL} colSpan={2}>Absent exams are not counted.</td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white border border-neutral-400 rounded-xl overflow-x-auto">
          <table className="w-full text-[12.5px] text-neutral-900 border-collapse">
            <thead>
              <tr className="bg-ink-100 text-left">
                <th className={CELL}>Student</th>
                {subjects.map((s) => <th key={s} className={CELL}>{s}</th>)}
                <th className={CELL}>Total</th><th className={CELL}>%</th><th className={CELL}>Grade</th>
              </tr>
            </thead>
            <tbody>
              {cards.map((c) => (
                <tr key={c.id}>
                  <td className={`${CELL} whitespace-nowrap`}>
                    <button onClick={() => setStudentId(c.id)} className="font-semibold text-ink-700 underline">{c.fullName}</button>
                    <span className="font-mono ml-2">{c.rollNumber}</span>
                  </td>
                  {subjects.map((s) => {
                    const l = c.lines.find((x) => x.subject === s)
                    // Blank: the student does not take this subject.
                    return <td key={s} className={`${CELL} font-mono ${!l ? 'bg-neutral-200' : l.grade === 'Absent' ? 'bg-danger-bg' : ''}`}>{!l ? '' : l.total ? `${l.obtained}/${l.total}` : l.grade}</td>
                  })}
                  <td className={`${CELL} font-mono font-semibold`}>{c.obtained}/{c.total}</td>
                  <td className={`${CELL} font-mono font-semibold`}>{pct(c.percentage)}</td>
                  <td className={`${CELL} font-mono font-bold`}>{c.grade}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
