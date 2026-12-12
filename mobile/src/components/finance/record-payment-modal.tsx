import { useState } from 'react';

import { Banner, FormModal } from '@/components/finance/ui';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { TextField } from '@/components/ui/text-field';
import { recordPayment } from '@/lib/finance/api';
import { FEE_METHODS, formatRs, todayIso, type FeeMethod } from '@/lib/finance/constants';

export type PayTarget = { studentId: string; studentName: string; chargeId: string; label: string; outstanding: number };

// Mirrors RecordPaymentDialog on the web: defaults to the full outstanding amount, today, cash.
export function RecordPaymentModal({ target, onClose, onDone }: { target: PayTarget | null; onClose: () => void; onDone: (text: string) => void }) {
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState(todayIso());
  const [method, setMethod] = useState<FeeMethod>('cash');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forId, setForId] = useState<string | null>(null);

  // Start each charge from its own outstanding amount.
  if (target && forId !== target.chargeId) {
    setForId(target.chargeId);
    setAmount(String(target.outstanding));
    setError(null);
  }

  async function save() {
    if (!target) return;
    setBusy(true); setError(null);
    const r = await recordPayment({ studentId: target.studentId, studentName: target.studentName, chargeId: target.chargeId, amount: Number(amount), paidOn, method, reference, note });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setForId(null); setReference(''); setNote('');
    onDone(`Receipt #${r.receiptNo} recorded for ${target.studentName}.`);
  }

  return (
    <FormModal visible={!!target} title="Record payment" subtitle={target ? `${target.studentName} · ${target.label} · outstanding ${formatRs(target.outstanding)}` : undefined} onClose={onClose}>
      <TextField label="Amount (Rs)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <TextField label="Paid on (YYYY-MM-DD)" value={paidOn} onChangeText={setPaidOn} autoCapitalize="none" />
      <ChipSelect label="Method" options={FEE_METHODS} value={method} onChange={setMethod} />
      <TextField label="Reference (optional)" value={reference} onChangeText={setReference} />
      <TextField label="Note (optional)" value={note} onChangeText={setNote} />
      {error && <Banner tone="error" text={error} />}
      <Button label="Save payment" loading={busy} onPress={save} />
    </FormModal>
  );
}
