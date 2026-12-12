// Mirrors lib/fees/constants.ts on the web — only what the phone screens need.
export const FEE_METHODS = ['cash', 'bank_transfer', 'cheque', 'online', 'other'] as const;
export type FeeMethod = (typeof FEE_METHODS)[number];

export const METHOD_LABEL: Record<FeeMethod, string> = {
  cash: 'Cash',
  bank_transfer: 'Bank transfer',
  cheque: 'Cheque',
  online: 'Online',
  other: 'Other',
};

export type FeeChargeStatus = 'paid' | 'unpaid' | 'partially_paid' | 'overdue';

export const STATUS_LABEL: Record<FeeChargeStatus, string> = {
  paid: 'Paid',
  unpaid: 'Unpaid',
  partially_paid: 'Partially paid',
  overdue: 'Overdue',
};

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function monthLabel(year: number, month: number | null): string {
  return month ? `${MONTH_NAMES[month - 1]} ${year}` : String(year);
}

/** "Rs 6,000" — whole rupees when there are no paisa, two decimals otherwise. */
export function formatRs(value: number): string {
  const whole = Number.isInteger(value);
  return `Rs ${value.toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export const FEE_STATUS_OPTIONS: readonly FeeChargeStatus[] = ['paid', 'unpaid', 'partially_paid', 'overdue'];
