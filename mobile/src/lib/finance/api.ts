import type { FeeCategory, FeeState } from '@/lib/fees/category';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { callMobileApi, getMobileApi } from '@/lib/api/client';
import { supabase } from '@/lib/supabase/client';
import type { FeeChargeStatus, FeeMethod } from '@/lib/finance/constants';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

// Response shapes of app/api/mobile/{finance,expenses,fees,vouchers,cards,parent}/** — numbers
// are already numbers, totals are computed by SQL on the server.
export type StudentRef = { id: string; full_name: string; roll_number: string; gr_number: string | null; grade: string; section: string; tuition_fee: number | null; monthly_discount: number; fee_category: FeeCategory };
export type ChargeBalance = { charge_id: string; student_id: string; head_id: string; head_name: string; year: number; month: number | null; due_date: string | null; note: string | null; amount: number; discount: number; due: number; paid: number; outstanding: number; status: FeeChargeStatus };
export type Receipt = { id: string; receipt_no: number; student_id: string; charge_id: string; amount: number; paid_on: string; method: FeeMethod; reference: string | null; note: string | null; voided_at: string | null; void_reason: string | null };
export type FeeHead = { id: string; name: string; is_monthly: boolean; default_amount: number | null; is_active: boolean };
export type PaymentRow = Receipt & { student: { full_name: string; roll_number: string; gr_number: string | null; grade: string; section: string }; head_name: string };
export type ExpenseHead = { id: string; name: string; is_active: boolean };
export type ExpenseRow = { id: string; expense_no: number; head_id: string; head_name: string; payee: string; description: string | null; amount: number; spent_on: string; method: FeeMethod; reference: string | null; voided_at: string | null; void_reason: string | null };
export type FinanceTotals = { income: number; expenses: number; net: number; outstanding: number; receiptCount: number; expenseCount: number };
export type PeriodRow = { period: string; income: number; expenses: number; net: number };
export type BreakdownRow = { label: string; total: number; n: number };
export type VoucherCandidate = { student_id: string; full_name: string; roll_number: string; gr_number: string | null; grade: string; section: string; tuition_fee: number | null; voucher: { id: string; voucher_no: number; due: number; paid: number; outstanding: number; status: FeeChargeStatus; due_date: string } | null };
export type ChildVoucher = { id: string; voucher_no: number; year: number; month: number; due_date: string; outstanding: number; status: FeeChargeStatus };
export type ChildFees = { id: string; full_name: string; roll_number: string; grade: string; section: string; charges: ChargeBalance[]; receipts: Receipt[]; vouchers: ChildVoucher[]; outstanding: number };
export type CardStudent = { id: string; full_name: string; gr_number: string | null; roll_number: string; grade: string; section: string; status: 'Active' | 'Inactive'; card_group: string | null; fee_status: 'paid' | 'unpaid' };

const qs = (params: Record<string, string | number | null | undefined>) => {
  const parts = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
};

export const financeSummary = (p: { view: 'day' | 'month' | 'year'; date?: string; month?: string; year?: string }) =>
  getMobileApi<{ view: 'day' | 'month' | 'year'; unit: 'day' | 'month'; from: string; to: string; totals: FinanceTotals; periods: PeriodRow[]; receipts: PaymentRow[]; expenses: ExpenseRow[] }>(`/api/mobile/finance/summary${qs(p)}`);

export const fetchExpenses = (p: { from: string; to: string; head?: string; q?: string }) =>
  getMobileApi<{ from: string; to: string; heads: ExpenseHead[]; expenses: ExpenseRow[]; total: number; count: number }>(`/api/mobile/expenses${qs(p)}`);
export const recordExpense = (b: { headName: string; payee: string; description?: string; amount: number; spentOn: string; method: FeeMethod; reference?: string }) =>
  callMobileApi<{ expenseNo: number }>('/api/mobile/expenses', b);
export const voidExpense = (b: { expenseId: string; reason: string }) => callMobileApi('/api/mobile/expenses/void', b);
export const expenseReport = (p: { from: string; to: string; head?: string }) =>
  getMobileApi<{ from: string; to: string; heads: ExpenseHead[]; total: number; byHead: BreakdownRow[]; byPayee: BreakdownRow[]; byDay: BreakdownRow[] }>(`/api/mobile/expenses/reports${qs(p)}`);

export const fetchFeeLedger = (year: number, month: number) =>
  getMobileApi<{ year: number; month: number; rows: { student: StudentRef; charge: ChargeBalance | null; state: FeeState }[]; collected: number; receiptCount: number; outstanding: number }>(`/api/mobile/fees/ledger${qs({ year, month })}`);
export const setFeeStatus = (b: { studentId: string; studentName: string; year: number; month: number; status: 'paid' | 'unpaid' }) => callMobileApi('/api/mobile/fees', b);
export const setFeeCategory = (b: { studentId: string; studentName: string; category: FeeCategory }) => callMobileApi('/api/mobile/fees/category', b);
export const generateCharges = (b: { year: number; month: number; dueDate: string }) => callMobileApi<{ created: number }>('/api/mobile/fees/generate', b);
export const fetchFeeHeads = () => getMobileApi<{ heads: FeeHead[] }>('/api/mobile/fees/heads');
export const saveFeeHead = (b: { id?: string; name: string; isMonthly: boolean; defaultAmount: number | null; isActive: boolean }) => callMobileApi('/api/mobile/fees/heads', b);
export const fetchPayments = (p: { from: string; to: string; method?: string; q?: string }) =>
  getMobileApi<{ from: string; to: string; payments: PaymentRow[]; collected: number; receiptCount: number }>(`/api/mobile/fees/payments${qs(p)}`);
export const recordPayment = (b: { studentId: string; studentName: string; chargeId: string; amount: number; paidOn: string; method: FeeMethod; reference?: string; note?: string }) =>
  callMobileApi<{ receiptNo: number }>('/api/mobile/fees/payments', b);
export const voidReceipt = (b: { receiptId: string; studentName: string; reason: string }) => callMobileApi('/api/mobile/fees/payments/void', b);
export const addCharge = (b: { studentId: string; studentName: string; headId: string; year: number; month: number | null; amount: number; discount: number; dueDate: string | null; note?: string }) =>
  callMobileApi('/api/mobile/fees/charges', b);
export const fetchStudentLedger = (id: string) =>
  getMobileApi<{ student: StudentRef; heads: FeeHead[]; charges: ChargeBalance[]; receipts: Receipt[] }>(`/api/mobile/fees/student/${id}`);

export const fetchVouchers = (year: number, month: number) => getMobileApi<{ year: number; month: number; candidates: VoucherCandidate[] }>(`/api/mobile/vouchers${qs({ year, month })}`);
export const generateVouchers = (b: { year: number; month: number; dueDate: string; studentIds: string[] }) =>
  callMobileApi<{ generated: number; skipped: number }>('/api/mobile/vouchers', b);

export const fetchCardStudents = () => getMobileApi<{ students: CardStudent[] }>('/api/mobile/cards');
export const fetchParentFees = () => getMobileApi<{ children: ChildFees[] }>('/api/mobile/parent/fees');

export type DownloadResult = { ok: true } | { ok: false; error: string };

// Fetches a PDF the server builds (the existing /api/finance/report, /api/vouchers/pdf and
// /api/students/cards routes all accept the bearer token), saves it to the cache and opens the
// share sheet — a phone has no <a download>.
export async function downloadPdf(path: string, fileName: string, title: string, post?: unknown): Promise<DownloadResult> {
  if (!API_BASE_URL) return { ok: false, error: 'API base URL is not configured.' };
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { ok: false, error: 'Not signed in.' };
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: post === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${session.access_token}`, ...(post === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: post === undefined ? undefined : JSON.stringify(post),
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as { error?: string; missing?: { name: string }[] } | null;
      // The ID-card route names every student whose group is still unchosen.
      const names = json?.missing?.slice(0, 4).map((m) => m.name).join(', ');
      const more = json?.missing && json.missing.length > 4 ? ` and ${json.missing.length - 4} more` : '';
      return { ok: false, error: json?.error ? `${json.error}${names ? ` (${names}${more})` : ''}` : 'Could not build the PDF. Please try again.' };
    }
    const file = new File(Paths.cache, fileName);
    if (file.exists) file.delete();
    file.create();
    file.write(new Uint8Array(await res.arrayBuffer()));
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: title });
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not download the file. Please check your connection and try again.' };
  }
}
