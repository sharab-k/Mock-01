import { useState } from 'react';

import { Banner, FormModal } from '@/components/finance/ui';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { voidReceipt, type PaymentRow } from '@/lib/finance/api';
import { formatRs } from '@/lib/finance/constants';

export function VoidReceiptModal({ receipt, onClose, onDone }: { receipt: { id: string; receipt_no: number; amount: number; studentName: string } | PaymentRow | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = receipt ? ('student' in receipt ? receipt.student.full_name : receipt.studentName) : '';

  async function confirm() {
    if (!receipt) return;
    setBusy(true); setError(null);
    const r = await voidReceipt({ receiptId: receipt.id, studentName: name, reason });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setReason('');
    onDone();
  }

  return (
    <FormModal visible={!!receipt} title="Void receipt" subtitle={receipt ? `#${receipt.receipt_no} · ${name} · ${formatRs(receipt.amount)}. The receipt stays on record, marked void, and the amount becomes outstanding again.` : undefined} onClose={onClose}>
      <TextField label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. entered twice, wrong student" />
      {error && <Banner tone="error" text={error} />}
      <Button label="Void receipt" variant="danger" loading={busy} onPress={confirm} />
    </FormModal>
  );
}
