// @vitest-environment node
//
// Live: a marks CSV posted to /api/uploads/marks with a real marks_admin JWT —
// the same call the web popup and the phone app make. Needs the dev server.
import { createClient } from '@supabase/supabase-js'
import ExcelJS from 'exceljs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Database } from '@/types/supabase'

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!
const APP = process.env.CARD_TEST_URL ?? 'http://localhost:3000'

const admin = createClient<Database>(URL_, SERVICE, { auth: { autoRefreshToken: false, persistSession: false } })
const runId = Date.now()
const PASSWORD = `Test-${runId}-!Aa1`
const roles = ['marks_admin', 'super_admin', 'parent'] as const
type R = (typeof roles)[number]
const ids = {} as Record<R, string>
const tokens = {} as Record<R, string>
const studentIds: string[] = []
const GR = [`ZT ${runId}1`, `ZT ${runId}2`]
const SUBJECT = `ZZ Test Subject ${runId}`
const month = new Date().toISOString().slice(0, 7)
const otherMonth = month === '2020-01' ? '2020-02' : '2020-01'

const csv = (rows: string[]) => `GR No,Subject,Marks,Total,Exam Date\r\n${rows.join('\r\n')}\r\n`

async function upload(role: R, text: string | null, fields: Record<string, string> = {}) {
  const form = new FormData()
  if (text !== null) form.append('file', new File([text], 'marks.csv', { type: 'text/csv' }))
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  const res = await fetch(`${APP}/api/uploads/marks`, { method: 'POST', body: form, headers: { Authorization: `Bearer ${tokens[role]}` } })
  return { status: res.status, body: (await res.json()) as { mode: string; toSave: number; inserted: number; updated: number; errors: unknown[] } }
}
const stored = async () =>
  (await admin.from('marks').select('student_id, score, max_score, exam_type').eq('subject', SUBJECT).in('student_id', studentIds)).data ?? []

beforeAll(async () => {
  for (const r of roles) {
    const email = `marks-up-${r}-${runId}@jeacademy.test`
    const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true })
    if (error || !data.user) throw error ?? new Error('createUser failed')
    ids[r] = data.user.id
    await admin.from('profiles').insert({ id: data.user.id, role: r, email, full_name: `Marks Up ${r}` })
    const c = createClient<Database>(URL_, ANON, { auth: { autoRefreshToken: false, persistSession: false } })
    const { data: s, error: e2 } = await c.auth.signInWithPassword({ email, password: PASSWORD })
    if (e2 || !s.session) throw e2 ?? new Error('sign in failed')
    tokens[r] = s.session.access_token
  }
  await admin.from('subjects').insert({ name: SUBJECT, grade_level: '9', type: 'compulsory' })
  for (let i = 0; i < 2; i++) {
    const { data, error } = await admin.from('students').insert({
      full_name: `Marks Upload Test ${i}`, roll_number: `ZT${runId}${i}`, registration_number: `ZTR${runId}${i}`,
      program: 'Science', grade_level: '9', section: 'B1', academic_year: 2026, gr_number: GR[i],
    }).select('id').single()
    if (error || !data) throw error ?? new Error('student insert failed')
    studentIds.push(data.id)
  }
}, 60_000)

afterAll(async () => {
  await admin.from('marks').delete().in('student_id', studentIds)
  await admin.from('tests').delete().eq('title', SUBJECT)
  await admin.from('students').delete().in('id', studentIds)
  await admin.from('subjects').delete().eq('name', SUBJECT)
  for (const r of roles) await admin.auth.admin.deleteUser(ids[r])
})

describe('marks CSV upload route (live)', { timeout: 60_000 }, () => {
  const day = `${month}-01`
  const good = () => csv([`${GR[0]},${SUBJECT},17,20,${day}`, `${GR[1].replace(' ', '')},${SUBJECT},12,20,${day}`])

  it('refuses a parent and a missing file', async () => {
    expect((await upload('parent', good(), { examType: 'monthly' })).status).toBe(403)
    expect((await upload('marks_admin', null, { examType: 'monthly' })).status).toBe(400)
    expect((await upload('marks_admin', good(), {})).status).toBe(400)
  })

  it('accepts a real exam month and rejects a malformed one', async () => {
    const ok = await upload('marks_admin', good(), { examType: 'monthly', dryRun: '1', examMonth: month })
    expect(ok.status).toBe(200)
    expect((await upload('marks_admin', good(), { examType: 'monthly', dryRun: '1', examMonth: 'banana' })).status).toBe(400)
  })

  it('a preview finds the marks but writes nothing', async () => {
    const r = await upload('marks_admin', good(), { examType: 'monthly', dryRun: '1' })
    expect(r.status).toBe(200)
    expect(r.body.mode).toBe('preview')
    expect(r.body.toSave).toBe(2)
    expect(r.body.errors).toEqual([])
    expect(await stored()).toHaveLength(0)
  })

  it('saves, then re-uploading corrected marks updates instead of duplicating', async () => {
    const saved = await upload('marks_admin', good(), { examType: 'monthly', examMonth: month })
    expect(saved.status).toBe(200)
    expect(saved.body.mode).toBe('saved')
    expect(saved.body.inserted).toBe(2)
    const rows = await stored()
    expect(rows.map((m) => m.score).sort()).toEqual([12, 17])
    expect(rows.every((m) => m.exam_type === 'monthly' && m.max_score === 20)).toBe(true)

    const again = await upload('marks_admin', csv([`${GR[0]},${SUBJECT},19,20,${day}`]), { examType: 'monthly', examMonth: month })
    expect(again.body.updated).toBe(1)
    expect(again.body.inserted).toBe(0)
    const after = await stored()
    expect(after).toHaveLength(2)
    expect(after.map((m) => m.score).sort()).toEqual([12, 19])
  })

  it('reports bad rows and a date outside the chosen month without saving them', async () => {
    const bad = csv([`NOPE 1,${SUBJECT},10,20,${day}`, `${GR[1]},${SUBJECT},99,20,${day}`, `${GR[1]},${SUBJECT},10,20,${otherMonth}-05`])
    const r = await upload('marks_admin', bad, { examType: 'half_yearly', examMonth: month })
    expect(r.status).toBe(200)
    expect(r.body.toSave).toBe(0)
    expect(r.body.errors.length).toBe(3)
    expect((await stored()).filter((m) => m.exam_type === 'half_yearly')).toHaveLength(0)
  })

  it('a real Excel (.xlsx) file works the same: students are found by GR number and their marks are updated', async () => {
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('Marks')
    ws.addRow(['GR No', 'Student Name', 'Subject', 'Marks', 'Total', 'Exam Date'])
    ws.addRow([GR[0], 'Marks Upload Test 0', SUBJECT, 14, 20, day])
    ws.addRow([GR[1], 'Marks Upload Test 1', SUBJECT, 18, 20, day])
    const file = new File([new Uint8Array(await wb.xlsx.writeBuffer())], 'marks.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const form = new FormData()
    form.append('file', file); form.append('examType', 'monthly'); form.append('examMonth', month)
    const res = await fetch(`${APP}/api/uploads/marks`, { method: 'POST', body: form, headers: { Authorization: `Bearer ${tokens.marks_admin}` } })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { mode: string; saved: number; errors: unknown[] }
    expect(body).toMatchObject({ mode: 'saved', saved: 2, errors: [] })
    const rows = await stored()
    expect(rows).toHaveLength(2)
    expect(rows.map((m) => m.score).sort()).toEqual([14, 18]) // replaced the earlier 12 / 19 for the same student, subject and exam
  })

  it('a student who is no longer active is refused with a clear message, and nothing is saved for them', async () => {
    await admin.from('students').update({ status: 'inactive' }).eq('id', studentIds[1]!)
    try {
      const before = (await stored()).find((m) => m.student_id === studentIds[1])?.score
      const r = await upload('marks_admin', csv([`${GR[1]},${SUBJECT},3,20,${day}`]), { examType: 'monthly', examMonth: month })
      expect(JSON.stringify(r.body)).toMatch(/active student/i)
      expect((await stored()).find((m) => m.student_id === studentIds[1])?.score).toBe(before)
    } finally {
      await admin.from('students').update({ status: 'active' }).eq('id', studentIds[1]!)
    }
  })

  it('an old .xls file is answered with how to convert it, and an over-size file with its size', async () => {
    const send = async (file: File) => {
      const form = new FormData()
      form.append('file', file); form.append('examType', 'monthly')
      const res = await fetch(`${APP}/api/uploads/marks`, { method: 'POST', body: form, headers: { Authorization: `Bearer ${tokens.marks_admin}` } })
      return { status: res.status, body: (await res.json()) as { error?: string } }
    }
    const xls = await send(new File(['not really an xls'], 'results.xls'))
    expect(xls.status).toBe(400)
    expect(xls.body.error).toMatch(/Save As/)
    const big = await send(new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'results.xlsx'))
    expect(big.status).toBe(400)
    expect(big.body.error).toMatch(/limit is 4 MB/)
    const broken = await send(new File(['this is not a zip'], 'results.xlsx'))
    expect(broken.status).toBe(400)
    expect(broken.body.error).toMatch(/Could not read the file/)
  })
})

// The school's result-sheet layout, uploaded by the Super Admin: marks land on the right student, subject and total.
describe('result-sheet upload by the Super Admin (live)', { timeout: 90_000 }, () => {
  const ids2: string[] = []
  const grs = [`ZW ${runId}1`, `ZW ${runId}2`]
  const d = `${month}-01`
  beforeAll(async () => {
    const mk = async (i: number, stream: string) => {
      const { data, error } = await admin.from('students').insert({
        full_name: `Wide Test Student ${i}`, roll_number: `ZW${runId}${i}`, registration_number: `ZWR${runId}${i}`,
        program: 'Science', grade_level: '11', section: 'A', academic_year: 2026, gr_number: grs[i], stream,
      }).select('id').single()
      if (error || !data) throw error ?? new Error('student insert failed')
      ids2.push(data.id)
    }
    await mk(0, 'Pre-Medical'); await mk(1, 'Pre-Engineering')
  })
  afterAll(async () => {
    await admin.from('marks').delete().in('student_id', ids2)
    await admin.from('students').delete().in('id', ids2)
  })

  it('M/B column: biology for the pre-medical student, mathematics for the pre-engineering one; truncated total filled in', async () => {
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('xi a')
    ws.addRow(['Sr #', 'Gr #', 'Name of students', d, d])
    ws.addRow(['', '', '', 'B=35/M=', 'T=20'])
    ws.addRow(['', '', '', 'M/B', 'PHY'])
    ws.addRow([1, grs[0], 'Wide Test Student 0 XI A', 30, 15])
    ws.addRow([2, grs[1], 'Wide Test Student 1', 'NILL', 'O'])
    const form = new FormData()
    form.append('file', new File([new Uint8Array(await wb.xlsx.writeBuffer())], 'result.xlsx'))
    form.append('examType', 'monthly')
    const res = await fetch(`${APP}/api/uploads/marks`, { method: 'POST', body: form, headers: { Authorization: `Bearer ${tokens.super_admin}` } })
    const body = (await res.json()) as { mode: string; saved: number; errors: { message: string }[] }
    expect(res.status).toBe(200)
    expect(body.errors).toEqual([])
    expect(body.saved).toBe(3)
    const { data } = await admin.from('marks').select('student_id, subject, score, max_score').in('student_id', ids2)
    const key = (r: { student_id: string; subject: string }) => `${r.student_id === ids2[0] ? 0 : 1}|${r.subject.toLowerCase()}`
    const got = Object.fromEntries((data ?? []).map((r) => [key(r), `${r.score}/${r.max_score}`]))
    expect(got).toEqual({ '0|biology': '30/35', '0|physics': '15/20', '1|physics': '0/20' })
  })
})

describe('downloading one test\'s class result as Excel (live)', { timeout: 90_000 }, () => {
  const examDate = '2026-03-02'
  const url = (q: Record<string, string>) => `${APP}/api/marks/export?${new URLSearchParams({ grade: '9', section: 'B1', subject: SUBJECT, date: examDate, ...q })}`
  const get = (role: R | null, q: Record<string, string> = {}) => fetch(url(q), role ? { headers: { Authorization: `Bearer ${tokens[role]}` } } : undefined)

  beforeAll(async () => {
    const { error } = await admin.from('marks').insert({ student_id: studentIds[0], subject: SUBJECT, exam_type: 'monthly', term: '2026', exam_date: examDate, score: 17, max_score: 20, recorded_by: ids.marks_admin })
    if (error) throw error
  })

  it.each(['marks_admin', 'super_admin'] as const)('%s gets the whole class, with the mark on the right student', async (role) => {
    const res = await get(role)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toMatch(/result-9-B1-.*2026-03-02\.xlsx/)
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(await res.arrayBuffer())
    const ws = wb.worksheets[0]
    const header = (ws.getRow(1).values as string[]).slice(1)
    const rows: Record<string, unknown>[] = []
    ws.eachRow((row, n) => { if (n > 1) rows.push(Object.fromEntries(header.map((h, i) => [h, row.getCell(i + 1).value]))) })
    const mine = rows.find((r) => r['Student Name'] === 'Marks Upload Test 0')
    expect(mine).toMatchObject({ Subject: SUBJECT, 'Exam Date': examDate, 'Obtained Marks': 17, 'Total Marks': 20, Percentage: '85%' })
    // a classmate with no mark for this test is still on the sheet
    expect(rows.find((r) => r['Student Name'] === 'Marks Upload Test 1')).toMatchObject({ Grade: 'Not entered' })
  })

  it('refuses a parent and a visitor, bad input, and a date with no marks', async () => {
    expect((await get('parent')).status).toBe(403)
    expect((await get(null)).status).toBe(401)
    expect((await get('marks_admin', { date: '2026-02-31' })).status).toBe(400)
    expect((await get('marks_admin', { section: 'Z9' })).status).toBe(400)
    const none = await get('marks_admin', { date: '2026-03-03' })
    expect(none.status).toBe(404)
    expect(((await none.json()) as { error: string }).error).toMatch(/exam was ever added/)
  })
})
