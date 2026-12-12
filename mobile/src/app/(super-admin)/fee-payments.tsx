import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, type Href } from 'expo-router';

import { ErrorState } from '@/components/error-state';
import { Banner, KeyValueRow, Loading, Tile, screenStyles as s } from '@/components/finance/ui';
import { VoidReceiptModal } from '@/components/finance/void-receipt-modal';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { TextField } from '@/components/ui/text-field';
import { Ink, Semantic, Spacing } from '@/constants/theme';
import { fetchPayments, type PaymentRow } from '@/lib/finance/api';
import { FEE_METHODS, ISO_DATE, METHOD_LABEL, formatRs, todayIso } from '@/lib/finance/constants';
import { useAsyncData } from '@/lib/use-async-data';

const ANY = 'Any method';

export default function FeePaymentsScreen() {
  const today = todayIso();
  const [fromInput, setFromInput] = useState(`${today.slice(0, 7)}-01`);
  const [toInput, setToInput] = useState(today);
  const [range, setRange] = useState({ from: fromInput, to: toInput });
  const [method, setMethod] = useState(ANY);
  const [q, setQ] = useState('');
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [voiding, setVoiding] = useState<PaymentRow | null>(null);

  const methodKey = FEE_METHODS.find((m) => METHOD_LABEL[m] === method);
  const state = useAsyncData(async () => {
    const r = await fetchPayments({ ...range, method: methodKey, q });
    if (!r.ok) throw new Error(r.error);
    return r;
  }, [range.from, range.to, methodKey, q]);

  function apply() {
    if (!ISO_DATE.test(fromInput) || !ISO_DATE.test(toInput) || fromInput > toInput) { setMessage({ tone: 'error', text: 'Enter a valid range as YYYY-MM-DD.' }); return; }
    setMessage(null);
    setRange({ from: fromInput, to: toInput });
  }

  return (
    <ThemedView style={s.container}>
      <SafeAreaView style={s.container}>
        <View style={s.header}><ScreenHeader title="Payments" subtitle="Every receipt, newest first" onBack={() => router.back()} /></View>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={s.row}>
            <View style={{ flex: 1 }}><TextField label="From" value={fromInput} onChangeText={setFromInput} autoCapitalize="none" /></View>
            <View style={{ flex: 1 }}><TextField label="To" value={toInput} onChangeText={setToInput} autoCapitalize="none" /></View>
          </View>
          <ChipSelect label="Method" options={[ANY, ...FEE_METHODS.map((m) => METHOD_LABEL[m])] as readonly string[]} value={method} onChange={setMethod} />
          <TextField placeholder="Search student, roll, G.R. or receipt no." value={q} onChangeText={setQ} autoCapitalize="none" />
          <Button label="Apply" variant="secondary" onPress={apply} />
          {message && <Banner {...message} />}

          {state.status === 'loading' && <Loading />}
          {state.status === 'error' && <ErrorState message={state.error} onRetry={state.reload} />}
          {state.status === 'ready' && (
            <>
              <View style={s.wrap}>
                <Tile label="Collected" value={formatRs(state.data.collected)} tone="success" />
                <Tile label="Receipts" value={String(state.data.receiptCount)} />
              </View>
              {(methodKey || q) && <ThemedText variant="small" color="textMuted">Totals cover the whole date range, before the method / search filter.</ThemedText>}
              <Card style={{ gap: Spacing.one }}>
                {state.data.payments.length === 0 && <ThemedText color="textSecondary">No payments in this range.</ThemedText>}
                {state.data.payments.map((p) => (
                  <View key={p.id}>
                    <Pressable onPress={() => router.push(`/fee-ledger/${p.student_id}` as Href)}>
                      <KeyValueRow
                        left={p.student.full_name}
                        leftSub={`#${p.receipt_no} · ${p.paid_on} · ${p.head_name} · ${METHOD_LABEL[p.method]}`}
                        right={formatRs(p.amount)}
                        rightSub={p.voided_at ? 'Void' : undefined}
                      />
                    </Pressable>
                    {p.voided_at ? (
                      <ThemedText variant="small" color="textMuted">Voided: {p.void_reason}</ThemedText>
                    ) : (
                      <Pressable onPress={() => setVoiding(p)} hitSlop={6}><ThemedText variant="small" style={{ color: Semantic.danger }}>Void receipt</ThemedText></Pressable>
                    )}
                  </View>
                ))}
              </Card>
              <ThemedText variant="small" style={{ color: Ink[600] }}>Showing up to 500 receipts.</ThemedText>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
      <VoidReceiptModal receipt={voiding} onClose={() => setVoiding(null)} onDone={() => { setVoiding(null); setMessage({ tone: 'ok', text: 'Receipt voided.' }); state.reload(); }} />
    </ThemedView>
  );
}
