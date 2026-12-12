import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/audit/log', () => ({ logAction: vi.fn() }))

let role: string | null = 'super_admin'
const insert = vi.fn()
const rpc = vi.fn()
const fakeClient = () => ({
  auth: { getUser: async () => ({ data: { user: role ? { id: 'u1' } : null } }) },
  from: (table: string) => {
    if (table === 'profiles') return { select: () => ({ eq: () => ({ single: async () => ({ data: role ? { role } : null }) }) }) }
    return { insert, select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }
  },
  rpc,
})
vi.mock('@/lib/supabase/bearer', () => ({
  authenticateBearerRequest: vi.fn(async (req: Request) => {
    if (!req.headers.get('authorization')) return { ok: false, error: 'Missing bearer token.', status: 401 }
    return { ok: true, supabase: fakeClient(), userId: 'u1' }
  }),
}))

const reads = vi.hoisted(() => ({
  fetchMonthLedger: vi.fn(async () => ({ rows: [], heads: [] })),
  fetchOverview: vi.fn(async () => ({ collected: 500, receiptCount: 2, outstanding: 90 })),
  fetchFeeHeads: vi.fn(async () => [{ id: 'h1', name: 'Tuition', is_monthly: true, default_amount: 6000, is_active: true }]),
  fetchPayments: vi.fn(async () => []),
  fetchStudentLedger: vi.fn(async () => ({ student: { id: 's' }, heads: [], charges: [], receipts: [] })),
}))
vi.mock('@/lib/fees/ledger', () => reads)
const finance = vi.hoisted(() => ({
  fetchFinanceTotals: vi.fn(async () => ({ income: 10, expenses: 4, net: 6, outstanding: 1, receiptCount: 1, expenseCount: 1 })),
  fetchFinanceByPeriod: vi.fn(async () => []),
  fetchExpenses: vi.fn(async () => []),
  fetchExpenseHeads: vi.fn(async () => []),
  fetchExpenseBreakdown: vi.fn(async () => ({ byHead: [{ label: 'Rent', total: 70, n: 2 }, { label: 'Tea', total: 5, n: 1 }], byPayee: [], byDay: [] })),
}))
vi.mock('@/lib/finance/ledger', () => finance)
vi.mock('@/lib/fees/vouchers', () => ({ fetchVoucherCandidates: vi.fn(async () => []) }))
vi.mock('@/lib/fees/parent', () => ({ fetchMyChildrenFees: vi.fn(async () => []) }))
vi.mock('@/lib/db/fetch-all', () => ({ fetchAllRows: vi.fn(async () => []) }))

import { GET as summaryGET } from '@/app/api/mobile/finance/summary/route'
import { GET as expensesGET, POST as expensesPOST } from '@/app/api/mobile/expenses/route'
import { POST as expenseVoidPOST } from '@/app/api/mobile/expenses/void/route'
import { GET as expenseReportGET } from '@/app/api/mobile/expenses/reports/route'
import { GET as ledgerGET } from '@/app/api/mobile/fees/ledger/route'
import { POST as generatePOST } from '@/app/api/mobile/fees/generate/route'
import { GET as headsGET, POST as headsPOST } from '@/app/api/mobile/fees/heads/route'
import { GET as paymentsGET, POST as paymentsPOST } from '@/app/api/mobile/fees/payments/route'
import { POST as paymentVoidPOST } from '@/app/api/mobile/fees/payments/void/route'
import { POST as chargesPOST } from '@/app/api/mobile/fees/charges/route'
import { GET as studentGET } from '@/app/api/mobile/fees/student/[id]/route'
import { GET as vouchersGET, POST as vouchersPOST } from '@/app/api/mobile/vouchers/route'
import { GET as cardsGET } from '@/app/api/mobile/cards/route'
import { GET as parentFeesGET } from '@/app/api/mobile/parent/fees/route'

const UUID = '3f2b1c0e-4a5d-4e6f-8a7b-9c0d1e2f3a4b'
const get = (url: string, auth = true) => new Request(`http://t${url}`, { headers: auth ? { authorization: 'Bearer tok' } : {} })
const post = (body: unknown, auth = true) => new Request('http://t/x', { method: 'POST', body: JSON.stringify(body), headers: auth ? { authorization: 'Bearer tok', 'content-type': 'application/json' } : {} })

beforeEach(() => { role = 'super_admin'; insert.mockReset(); rpc.mockReset(); Object.values({ ...reads, ...finance }).forEach((f) => f.mockClear()) })

const GETS: [string, () => Promise<Response>][] = [
  ['finance/summary', () => summaryGET(get('/'))],
  ['expenses', () => expensesGET(get('/'))],
  ['expenses/reports', () => expenseReportGET(get('/'))],
  ['fees/ledger', () => ledgerGET(get('/'))],
  ['fees/heads', () => headsGET(get('/'))],
  ['fees/payments', () => paymentsGET(get('/'))],
  ['fees/student/[id]', () => studentGET(get('/'), { params: Promise.resolve({ id: UUID }) })],
  ['vouchers', () => vouchersGET(get('/'))],
  ['cards', () => cardsGET(get('/'))],
]
const POSTS: [string, () => Promise<Response>][] = [
  ['expenses', () => expensesPOST(post({ headName: 'Rent', payee: 'X', amount: 5, spentOn: '2026-01-01', method: 'cash' }))],
  ['expenses/void', () => expenseVoidPOST(post({ expenseId: UUID, reason: 'wrong entry' }))],
  ['fees/generate', () => generatePOST(post({ year: 2026, month: 3, dueDate: '2026-03-10' }))],
  ['fees/heads', () => headsPOST(post({ name: 'Lab', isMonthly: false, defaultAmount: 100, isActive: true }))],
  ['fees/payments', () => paymentsPOST(post({ studentId: UUID, studentName: 'A', chargeId: UUID, amount: 5, paidOn: '2026-01-01', method: 'cash' }))],
  ['fees/payments/void', () => paymentVoidPOST(post({ receiptId: UUID, studentName: 'A', reason: 'dupe' }))],
  ['fees/charges', () => chargesPOST(post({ studentId: UUID, studentName: 'A', headId: UUID, year: 2026, month: 3, amount: 10, dueDate: null }))],
  ['vouchers', () => vouchersPOST(post({ year: 2026, month: 3, dueDate: '2026-03-10', studentIds: [UUID] }))],
]

describe('mobile finance routes — auth and roles', () => {
  it.each(GETS)('GET %s works for a super admin', async (_n, call) => {
    expect((await call()).status).toBe(200)
  })

  it('POST routes without a token are 401', async () => {
    expect((await expensesPOST(post({}, false))).status).toBe(401)
  })

  it.each([
    ['finance/summary', summaryGET], ['expenses', expensesGET], ['fees/ledger', ledgerGET], ['fees/heads', headsGET],
    ['fees/payments', paymentsGET], ['vouchers', vouchersGET], ['cards', cardsGET], ['parent/fees', parentFeesGET],
  ] as const)('GET %s without a token is 401', async (_n, handler) => {
    expect((await handler(get('/', false))).status).toBe(401)
  })

  it.each(['marks_admin', 'attendance_admin', 'admissions_admin', 'parent'])('GET routes refuse %s with 403 and read nothing', async (r) => {
    role = r
    for (const [, call] of GETS) expect((await call()).status).toBe(403)
    expect(reads.fetchMonthLedger).not.toHaveBeenCalled()
    expect(finance.fetchFinanceTotals).not.toHaveBeenCalled()
    expect(finance.fetchExpenseBreakdown).not.toHaveBeenCalled()
  })

  it.each(['marks_admin', 'attendance_admin', 'admissions_admin', 'parent'])('POST routes refuse %s with 403 and write nothing', async (r) => {
    role = r
    for (const [, call] of POSTS) expect((await call()).status).toBe(403)
    expect(insert).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
  })

  it('parent fees are for parents only', async () => {
    role = 'parent'
    expect((await parentFeesGET(get('/'))).status).toBe(200)
    role = 'super_admin'
    expect((await parentFeesGET(get('/'))).status).toBe(403)
  })
})

describe('mobile finance routes — behaviour', () => {
  it('rejects malformed query strings', async () => {
    expect((await summaryGET(get('/?view=week'))).status).toBe(400)
    expect((await expensesGET(get('/?from=yesterday'))).status).toBe(400)
    expect((await paymentsGET(get('/?method=bitcoin'))).status).toBe(400)
    expect((await ledgerGET(get('/?month=13'))).status).toBe(400)
    expect((await studentGET(get('/'), { params: Promise.resolve({ id: 'nope' }) })).status).toBe(400)
  })

  it('rejects invalid POST bodies before touching the database', async () => {
    const res = await paymentsPOST(post({ studentId: 'x' }))
    expect(res.status).toBe(400)
    expect(insert).not.toHaveBeenCalled()
  })

  it('expense totals come from the SQL breakdown, not the list', async () => {
    const body = await (await expensesGET(get('/?from=2026-01-01&to=2026-01-31'))).json()
    expect(body.total).toBe(75)
    expect(body.count).toBe(3)
    expect(finance.fetchExpenseBreakdown).toHaveBeenCalledOnce()
  })

  it('month summary uses the SQL totals over the whole month', async () => {
    const body = await (await summaryGET(get('/?view=month&month=2026-02'))).json()
    expect(finance.fetchFinanceTotals).toHaveBeenCalledWith('2026-02-01', '2026-02-28', expect.anything())
    expect(body.totals.net).toBe(6)
    expect(finance.fetchExpenses).not.toHaveBeenCalled()
  })

  it('fee ledger returns the month rows and the SQL overview', async () => {
    const body = await (await ledgerGET(get('/?year=2026&month=3'))).json()
    expect(reads.fetchOverview).toHaveBeenCalledWith('2026-03-01', '2026-03-31', expect.anything())
    expect(body).toMatchObject({ year: 2026, month: 3, collected: 500, outstanding: 90 })
  })

  it('unknown student ledger is 404', async () => {
    reads.fetchStudentLedger.mockResolvedValueOnce(null as never)
    expect((await studentGET(get('/'), { params: Promise.resolve({ id: UUID }) })).status).toBe(404)
  })
})
