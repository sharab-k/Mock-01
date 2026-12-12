import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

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
import { downloadPdf, expenseReport, type BreakdownRow } from '@/lib/finance/api';
import { ISO_DATE, formatRs, todayIso } from '@/lib/finance/constants';
import { useAsyncData } from '@/lib/use-async-data';

const ALL = 'Every head';

function Breakdown({ title, rows }: { title: string; rows: BreakdownRow[] }) {
  return (
    <Card style={{ gap: Spacing.one }}>
      <ThemedText variant="subtitle">{title}</ThemedText>
      {rows.length === 0 && <ThemedText color="textSecondary">Nothing in this range.</ThemedText>}
      {rows.map((r) => <KeyValueRow key={r.label} left={r.label} leftSub={`${r.n} expense${r.n === 1 ? '' : 's'}`} right={formatRs(r.total)} />)}
    </Card>
  );
}

export default function ExpenseReportsScreen() {
  const today = todayIso();
  const [fromInput, setFromInput] = useState(`${today.slice(0, 7)}-01`);
  const [toInput, setToInput] = useState(today);
  const [range, setRange] = useState({ from: fromInput, to: toInput });
  const [headName, setHeadName] = useState(ALL);
  const [error, setError] = useState<string | null>(null);

  const state = useAsyncData(async () => {
    const r = await expenseReport(range);
    if (!r.ok) throw new Error(r.error);
    return r;
  }, [range.from, range.to]);

  const headId = state.status === 'ready' ? state.data.heads.find((h) => h.name === headName)?.id : undefined;

  // The head filter narrows the PDF (the web runs its report with a head too); the on-screen
  // breakdown is for the whole range, re-run per head below.
  const filtered = useAsyncData(async () => {
    if (!headId) return null;
    const r = await expenseReport({ ...range, head: headId });
    if (!r.ok) throw new Error(r.error);
    return r;
  }, [range.from, range.to, headId]);

  function run() {
    if (!ISO_DATE.test(fromInput) || !ISO_DATE.test(toInput) || fromInput > toInput) { setError('Enter a valid range as YYYY-MM-DD.'); return; }
    setError(null);
    setRange({ from: fromInput, to: toInput });
  }

  return (
    <ThemedView style={s.container}>
      <SafeAreaView style={s.container}>
        <View style={s.header}><ScreenHeader title="Expense reports" subtitle="Where the money went — by head, payee and day" onBack={() => router.back()} /></View>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={s.row}>
            <View style={{ flex: 1 }}><TextField label="From" value={fromInput} onChangeText={setFromInput} autoCapitalize="none" /></View>
            <View style={{ flex: 1 }}><TextField label="To" value={toInput} onChangeText={setToInput} autoCapitalize="none" /></View>
          </View>
          <Button label="Run" onPress={run} />
          {error && <Banner tone="error" text={error} />}

          {state.status === 'loading' && <Loading />}
          {state.status === 'error' && <ErrorState message={state.error} onRetry={state.reload} />}
          {state.status === 'ready' && (() => {
            const heads = [ALL, ...state.data.heads.map((h) => h.name)];
            const d = headId && filtered.status === 'ready' && filtered.data ? filtered.data : state.data;
            return (
              <>
                <ChipSelect label="Head" options={heads} value={headName} onChange={setHeadName} />
                <View style={s.wrap}><Tile label={`Total spent · ${d.from} to ${d.to}`} value={formatRs(d.total)} /></View>
                <PdfButton
                  label="Download PDF"
                  onError={setError}
                  run={() => { setError(null); return downloadPdf(`/api/finance/report?kind=expenses&from=${d.from}&to=${d.to}${headId ? `&head=${headId}` : ''}`, `expenses-${d.from}-${d.to}.pdf`, 'Expense report'); }}
                />
                <Breakdown title="By head" rows={d.byHead} />
                <Breakdown title="By payee" rows={d.byPayee} />
                <Breakdown title="Day by day" rows={d.byDay} />
              </>
            );
          })()}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}
