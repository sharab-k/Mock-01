import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, type Href } from 'expo-router';

import { ErrorState } from '@/components/error-state';
import { Banner, FormModal, KeyValueRow, Loading, Tile, screenStyles as s } from '@/components/finance/ui';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { TextField } from '@/components/ui/text-field';
import { Semantic, Spacing } from '@/constants/theme';
import { fetchExpenses, recordExpense, voidExpense, type ExpenseRow } from '@/lib/finance/api';
import { FEE_METHODS, ISO_DATE, METHOD_LABEL, formatRs, todayIso, type FeeMethod } from '@/lib/finance/constants';
import { useAsyncData } from '@/lib/use-async-data';

const ALL = 'Every head';

export default function ExpensesScreen() {
  const today = todayIso();
  const [fromInput, setFromInput] = useState(`${today.slice(0, 7)}-01`);
  const [toInput, setToInput] = useState(today);
  const [range, setRange] = useState({ from: fromInput, to: toInput });
  const [head, setHead] = useState(ALL);
  const [q, setQ] = useState('');
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [voiding, setVoiding] = useState<ExpenseRow | null>(null);

  const state = useAsyncData(async () => {
    const r = await fetchExpenses({ ...range, q });
    if (!r.ok) throw new Error(r.error);
    return r;
  }, [range.from, range.to, q]);

  function apply() {
    if (!ISO_DATE.test(fromInput) || !ISO_DATE.test(toInput) || fromInput > toInput) { setMessage({ tone: 'error', text: 'Enter a valid range as YYYY-MM-DD.' }); return; }
    setMessage(null);
    setRange({ from: fromInput, to: toInput });
  }

  return (
    <ThemedView style={s.container}>
      <SafeAreaView style={s.container}>
        <View style={s.header}><ScreenHeader title="Expenses" subtitle="What the school has spent" onBack={() => router.back()} /></View>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={s.row}>
            <View style={{ flex: 1 }}><Button label="Record expense" onPress={() => setAdding(true)} /></View>
            <View style={{ flex: 1 }}><Button label="Reports" variant="secondary" onPress={() => router.push('/expense-reports' as Href)} /></View>
          </View>
          <View style={s.row}>
            <View style={{ flex: 1 }}><TextField label="From" value={fromInput} onChangeText={setFromInput} autoCapitalize="none" /></View>
            <View style={{ flex: 1 }}><TextField label="To" value={toInput} onChangeText={setToInput} autoCapitalize="none" /></View>
          </View>
          <TextField placeholder="Search payee, narration, head or no." value={q} onChangeText={setQ} autoCapitalize="none" />
          <Button label="Apply" variant="secondary" onPress={apply} />
          {message && <Banner {...message} />}

          {state.status === 'loading' && <Loading />}
          {state.status === 'error' && <ErrorState message={state.error} onRetry={state.reload} />}
          {state.status === 'ready' && (() => {
            const d = state.data;
            const heads = [ALL, ...d.heads.map((h) => h.name)];
            const rows = d.expenses.filter((x) => head === ALL || x.head_name === head);
            return (
              <>
                <ChipSelect label="Head" options={heads} value={heads.includes(head) ? head : ALL} onChange={setHead} />
                <View style={s.wrap}>
                  <Tile label="Total spent" value={formatRs(d.total)} />
                  <Tile label="Expenses" value={String(d.count)} />
                </View>
                <Card style={{ gap: Spacing.one }}>
                  {rows.length === 0 && <ThemedText color="textSecondary">No expenses in this range.</ThemedText>}
                  {rows.map((x) => (
                    <View key={x.id}>
                      <KeyValueRow
                        left={`${x.head_name} — ${x.payee}`}
                        leftSub={`#${x.expense_no} · ${x.spent_on} · ${METHOD_LABEL[x.method]}${x.description ? ` · ${x.description}` : ''}`}
                        right={formatRs(x.amount)}
                        rightSub={x.voided_at ? 'Void' : undefined}
                      />
                      {x.voided_at ? (
                        <ThemedText variant="small" color="textMuted">Voided: {x.void_reason}</ThemedText>
                      ) : (
                        <Pressable onPress={() => setVoiding(x)} hitSlop={6}><ThemedText variant="small" style={{ color: Semantic.danger }}>Void</ThemedText></Pressable>
                      )}
                    </View>
                  ))}
                </Card>
              </>
            );
          })()}
        </ScrollView>
      </SafeAreaView>

      <AddExpenseModal
        visible={adding}
        knownHeads={state.status === 'ready' ? state.data.heads.map((h) => h.name) : []}
        onClose={() => setAdding(false)}
        onDone={(text) => { setAdding(false); setMessage({ tone: 'ok', text }); state.reload(); }}
      />
      <VoidExpenseModal
        expense={voiding}
        onClose={() => setVoiding(null)}
        onDone={() => { setVoiding(null); setMessage({ tone: 'ok', text: 'Expense voided.' }); state.reload(); }}
      />
    </ThemedView>
  );
}

function AddExpenseModal({ visible, knownHeads, onClose, onDone }: { visible: boolean; knownHeads: string[]; onClose: () => void; onDone: (text: string) => void }) {
  const [headName, setHeadName] = useState('');
  const [payee, setPayee] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [spentOn, setSpentOn] = useState(todayIso());
  const [method, setMethod] = useState<FeeMethod>('cash');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true); setError(null);
    const r = await recordExpense({ headName, payee, description, amount: Number(amount), spentOn, method, reference });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    onDone(`Expense #${r.expenseNo} recorded.`);
    setHeadName(''); setPayee(''); setDescription(''); setAmount(''); setReference('');
  }

  return (
    <FormModal visible={visible} title="Record expense" onClose={onClose}>
      <TextField label="Head (choose or type a new one)" value={headName} onChangeText={setHeadName} />
      {knownHeads.length > 0 && <ChipSelect options={knownHeads} value={knownHeads.includes(headName) ? headName : ''} onChange={setHeadName} />}
      <TextField label="Paid to" value={payee} onChangeText={setPayee} />
      <TextField label="Narration (optional)" value={description} onChangeText={setDescription} />
      <TextField label="Amount (Rs)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <TextField label="Date (YYYY-MM-DD)" value={spentOn} onChangeText={setSpentOn} autoCapitalize="none" />
      <ChipSelect label="Method" options={FEE_METHODS} value={method} onChange={setMethod} />
      <TextField label="Reference (optional)" value={reference} onChangeText={setReference} />
      {error && <Banner tone="error" text={error} />}
      <Button label="Save expense" loading={busy} onPress={save} />
    </FormModal>
  );
}

function VoidExpenseModal({ expense, onClose, onDone }: { expense: ExpenseRow | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (!expense) return;
    setBusy(true); setError(null);
    const r = await voidExpense({ expenseId: expense.id, reason });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setReason('');
    onDone();
  }

  return (
    <FormModal visible={!!expense} title="Void expense" subtitle={expense ? `#${expense.expense_no} · ${expense.payee} · ${formatRs(expense.amount)}. It stays on record, marked void.` : undefined} onClose={onClose}>
      <TextField label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. entered twice" />
      {error && <Banner tone="error" text={error} />}
      <Button label="Void expense" variant="danger" loading={busy} onPress={confirm} />
    </FormModal>
  );
}
