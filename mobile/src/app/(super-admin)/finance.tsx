import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, type Href } from 'expo-router';

import { ErrorState } from '@/components/error-state';
import { Banner, KeyValueRow, Loading, PdfButton, Tile, screenStyles as s } from '@/components/finance/ui';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { downloadPdf, financeSummary } from '@/lib/finance/api';
import { METHOD_LABEL, MONTH_NAMES, formatRs, todayIso } from '@/lib/finance/constants';
import { useAsyncData } from '@/lib/use-async-data';

const VIEWS = ['Daily', 'Monthly', 'Yearly'] as const;
const VIEW_KEY = { Daily: 'day', Monthly: 'month', Yearly: 'year' } as const;

export default function FinanceScreen() {
  const [view, setView] = useState<(typeof VIEWS)[number]>('Daily');
  const today = todayIso();
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [year, setYear] = useState(today.slice(0, 4));
  const [applied, setApplied] = useState({ view: 'day' as 'day' | 'month' | 'year', date: today, month: today.slice(0, 7), year: today.slice(0, 4) });
  const [pdfError, setPdfError] = useState<string | null>(null);

  const state = useAsyncData(async () => {
    const r = await financeSummary(applied);
    if (!r.ok) throw new Error(r.error);
    return r;
  }, [applied.view, applied.date, applied.month, applied.year]);

  const show = () => setApplied({ view: VIEW_KEY[view], date, month, year });
  const input = view === 'Daily' ? { label: 'Date (YYYY-MM-DD)', value: date, set: setDate } : view === 'Monthly' ? { label: 'Month (YYYY-MM)', value: month, set: setMonth } : { label: 'Year (YYYY)', value: year, set: setYear };

  return (
    <ThemedView style={s.container}>
      <SafeAreaView style={s.container}>
        <View style={s.header}><ScreenHeader title="Income and expense" subtitle="What came in, what went out, and the balance" onBack={() => router.back()} /></View>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <ChipSelect options={VIEWS} value={view} onChange={setView} />
          <TextField label={input.label} value={input.value} onChangeText={input.set} autoCapitalize="none" keyboardType="numbers-and-punctuation" />
          <Button label="Show" onPress={show} />
          <View style={s.row}>
            <Button label="Expenses" variant="ghost" onPress={() => router.push('/expenses' as Href)} />
            <Button label="Fees" variant="ghost" onPress={() => router.push('/fees' as Href)} />
          </View>

          {state.status === 'loading' && <Loading />}
          {state.status === 'error' && <ErrorState message={state.error} onRetry={state.reload} />}
          {state.status === 'ready' && (() => {
            const d = state.data;
            const label = d.view === 'day' ? d.from : d.view === 'month' ? `${MONTH_NAMES[Number(d.from.slice(5, 7)) - 1]} ${d.from.slice(0, 4)}` : d.from.slice(0, 4);
            return (
              <>
                <ThemedText variant="small" color="textSecondary">Showing {label}</ThemedText>
                {pdfError && <Banner tone="error" text={pdfError} />}
                <PdfButton
                  label="Download PDF"
                  onError={setPdfError}
                  run={() => { setPdfError(null); return downloadPdf(`/api/finance/report?kind=summary&unit=${d.unit}&from=${d.from}&to=${d.to}`, `income-expense-${d.from}-${d.to}.pdf`, 'Income and expense report'); }}
                />
                <View style={s.wrap}>
                  <Tile label="Income collected" value={formatRs(d.totals.income)} tone="success" />
                  <Tile label="Expenses" value={formatRs(d.totals.expenses)} />
                  <Tile label="Net balance" value={formatRs(d.totals.net)} tone={d.totals.net < 0 ? 'danger' : undefined} />
                  <Tile label="Outstanding fees" value={formatRs(d.totals.outstanding)} tone={d.totals.outstanding > 0 ? 'warning' : undefined} />
                </View>

                {d.view !== 'day' && (
                  <Card style={{ gap: Spacing.one }}>
                    <ThemedText variant="subtitle">{d.unit === 'month' ? 'Month by month' : 'Day by day'}</ThemedText>
                    {d.periods.length === 0 && <ThemedText color="textSecondary">No income or expenses in this period.</ThemedText>}
                    {d.periods.map((p) => (
                      <KeyValueRow
                        key={p.period}
                        left={d.unit === 'month' ? `${MONTH_NAMES[Number(p.period.slice(5, 7)) - 1]} ${p.period.slice(0, 4)}` : p.period}
                        leftSub={`In ${formatRs(p.income)} · Out ${formatRs(p.expenses)}`}
                        right={formatRs(p.net)}
                      />
                    ))}
                  </Card>
                )}

                {d.view === 'day' && (
                  <>
                    <Card style={{ gap: Spacing.one }}>
                      <ThemedText variant="subtitle">Fees received · {d.totals.receiptCount}</ThemedText>
                      {d.totals.receiptCount === 0 && <ThemedText color="textSecondary">No fees received this day.</ThemedText>}
                      {d.receipts.map((r) => (
                        <KeyValueRow key={r.id} left={r.student.full_name} leftSub={`#${r.receipt_no} · ${r.student.grade}${r.student.section} · ${METHOD_LABEL[r.method]}`} right={formatRs(r.amount)} />
                      ))}
                    </Card>
                    <Card style={{ gap: Spacing.one }}>
                      <ThemedText variant="subtitle">Expenses · {d.totals.expenseCount}</ThemedText>
                      {d.totals.expenseCount === 0 && <ThemedText color="textSecondary">No expenses this day.</ThemedText>}
                      {d.expenses.map((x) => (
                        <KeyValueRow key={x.id} left={`${x.head_name} — ${x.payee}`} leftSub={`#${x.expense_no}${x.description ? ` · ${x.description}` : ''}`} right={formatRs(x.amount)} />
                      ))}
                    </Card>
                  </>
                )}
              </>
            );
          })()}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}
