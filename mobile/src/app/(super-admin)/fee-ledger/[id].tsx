import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { ErrorState } from '@/components/error-state';
import { RecordPaymentModal, type PayTarget } from '@/components/finance/record-payment-modal';
import { Banner, FeeStatusPill, FormModal, KeyValueRow, Loading, Tile, screenStyles as s } from '@/components/finance/ui';
import { VoidReceiptModal } from '@/components/finance/void-receipt-modal';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { TextField } from '@/components/ui/text-field';
import { Semantic, Spacing } from '@/constants/theme';
import { addCharge, fetchStudentLedger, type FeeHead, type Receipt, type StudentRef } from '@/lib/finance/api';
import { METHOD_LABEL, MONTH_NAMES, formatRs, monthLabel } from '@/lib/finance/constants';
import { useAsyncData } from '@/lib/use-async-data';

export default function StudentFeeLedgerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [pay, setPay] = useState<PayTarget | null>(null);
  const [voiding, setVoiding] = useState<Receipt | null>(null);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const state = useAsyncData(async () => {
    const r = await fetchStudentLedger(id);
    if (!r.ok) throw new Error(r.error);
    return r;
  }, [id]);

  return (
    <ThemedView style={s.container}>
      <SafeAreaView style={s.container}>
        <View style={s.header}>
          <ScreenHeader
            title={state.status === 'ready' ? state.data.student.full_name : 'Fee ledger'}
            subtitle={state.status === 'ready' ? subtitle(state.data.student) : undefined}
            onBack={() => router.back()}
          />
        </View>
        {state.status === 'loading' && <Loading />}
        {state.status === 'error' && <ErrorState message={state.error} onRetry={state.reload} />}
        {state.status === 'ready' && (() => {
          const { student, charges, receipts, heads } = state.data;
          const name = student.full_name;
          const totalDue = charges.reduce((n, c) => n + c.due, 0);
          const totalPaid = charges.reduce((n, c) => n + c.paid, 0);
          const totalOutstanding = charges.reduce((n, c) => n + c.outstanding, 0);
          return (
            <ScrollView contentContainerStyle={s.content}>
              <Button label="Add charge" onPress={() => setAdding(true)} />
              {message && <Banner tone="ok" text={message} />}
              <View style={s.wrap}>
                <Tile label="Charged" value={formatRs(totalDue)} />
                <Tile label="Paid" value={formatRs(totalPaid)} tone="success" />
                <Tile label="Outstanding" value={formatRs(totalOutstanding)} tone={totalOutstanding > 0 ? 'warning' : undefined} />
              </View>

              <Card style={{ gap: Spacing.two }}>
                <ThemedText variant="subtitle">Charges</ThemedText>
                {charges.length === 0 && <ThemedText color="textSecondary">No fees have been charged yet.</ThemedText>}
                {charges.map((c) => (
                  <View key={c.charge_id} style={{ gap: 4 }}>
                    <KeyValueRow left={c.head_name} leftSub={`${monthLabel(c.year, c.month)}${c.due_date ? ` · due ${c.due_date}` : ''}`} right={formatRs(c.due)} rightSub={`Paid ${formatRs(c.paid)}`} />
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.three }}>
                      <FeeStatusPill status={c.status} />
                      {c.outstanding > 0 && (
                        <Pressable onPress={() => setPay({ studentId: student.id, studentName: name, chargeId: c.charge_id, label: `${c.head_name} · ${monthLabel(c.year, c.month)}`, outstanding: c.outstanding })} hitSlop={6}>
                          <ThemedText variant="small" style={{ color: Semantic.success }}>Record payment · {formatRs(c.outstanding)}</ThemedText>
                        </Pressable>
                      )}
                    </View>
                  </View>
                ))}
              </Card>

              <Card style={{ gap: Spacing.two }}>
                <ThemedText variant="subtitle">Receipts</ThemedText>
                {receipts.length === 0 && <ThemedText color="textSecondary">No payments recorded yet.</ThemedText>}
                {receipts.map((r) => (
                  <View key={r.id}>
                    <KeyValueRow left={`#${r.receipt_no} · ${r.paid_on}`} leftSub={`${METHOD_LABEL[r.method]}${r.reference ? ` · ${r.reference}` : ''}`} right={formatRs(r.amount)} rightSub={r.voided_at ? 'Void' : undefined} />
                    {r.voided_at ? (
                      <ThemedText variant="small" color="textMuted">Voided: {r.void_reason}</ThemedText>
                    ) : (
                      <Pressable onPress={() => setVoiding(r)} hitSlop={6}><ThemedText variant="small" style={{ color: Semantic.danger }}>Void receipt</ThemedText></Pressable>
                    )}
                  </View>
                ))}
              </Card>

              <AddChargeModal visible={adding} student={student} heads={heads.filter((h) => h.is_active)} onClose={() => setAdding(false)} onDone={() => { setAdding(false); setMessage('Charge added.'); state.reload(); }} />
              <RecordPaymentModal target={pay} onClose={() => setPay(null)} onDone={(text) => { setPay(null); setMessage(text); state.reload(); }} />
              <VoidReceiptModal receipt={voiding ? { id: voiding.id, receipt_no: voiding.receipt_no, amount: voiding.amount, studentName: name } : null} onClose={() => setVoiding(null)} onDone={() => { setVoiding(null); setMessage('Receipt voided.'); state.reload(); }} />
            </ScrollView>
          );
        })()}
      </SafeAreaView>
    </ThemedView>
  );
}

function subtitle(st: StudentRef): string {
  return `${st.roll_number}${st.gr_number ? ` · GR ${st.gr_number}` : ''} · ${st.grade}${st.section}${st.tuition_fee != null ? ` · monthly fee ${formatRs(st.tuition_fee)}` : ' · no monthly fee set'}${st.monthly_discount > 0 ? ` · discount ${formatRs(st.monthly_discount)}` : ''}`;
}

function AddChargeModal({ visible, student, heads, onClose, onDone }: { visible: boolean; student: StudentRef; heads: FeeHead[]; onClose: () => void; onDone: () => void }) {
  const now = new Date();
  const [headName, setHeadName] = useState('');
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(MONTH_NAMES[now.getMonth()]!);
  const [amount, setAmount] = useState('');
  const [discount, setDiscount] = useState('0');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const head = heads.find((h) => h.name === headName);
  const NONE = 'No month (one-off)';

  function pick(name: string) {
    setHeadName(name);
    const h = heads.find((x) => x.name === name);
    setAmount(String(h?.is_monthly ? (student.tuition_fee ?? '') : (h?.default_amount ?? '')));
    setDiscount(h?.is_monthly ? String(student.monthly_discount) : '0');
    if (h && !h.is_monthly) setMonth(NONE);
    else if (month === NONE) setMonth(MONTH_NAMES[now.getMonth()]!);
  }

  async function save() {
    if (!head) { setError('Choose a fee head.'); return; }
    setBusy(true); setError(null);
    const m = MONTH_NAMES.indexOf(month);
    const r = await addCharge({ studentId: student.id, studentName: student.full_name, headId: head.id, year: Number(year), month: m >= 0 ? m + 1 : null, amount: Number(amount), discount: Number(discount || 0), dueDate: dueDate || null, note });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setNote(''); setDueDate('');
    onDone();
  }

  return (
    <FormModal visible={visible} title="Add charge" subtitle={student.full_name} onClose={onClose}>
      <ChipSelect label="Fee head" options={heads.map((h) => h.name)} value={headName} onChange={pick} />
      <ChipSelect label="Month" options={[NONE, ...MONTH_NAMES]} value={month} onChange={setMonth} />
      <TextField label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" />
      <TextField label="Amount (Rs)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <TextField label="Discount (Rs)" value={discount} onChangeText={setDiscount} keyboardType="decimal-pad" />
      <TextField label="Due date (YYYY-MM-DD, optional)" value={dueDate} onChangeText={setDueDate} autoCapitalize="none" />
      <TextField label="Note (optional)" value={note} onChangeText={setNote} />
      {error && <Banner tone="error" text={error} />}
      <Button label="Add charge" loading={busy} onPress={save} />
    </FormModal>
  );
}
