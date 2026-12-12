import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { ErrorState } from '@/components/error-state';
import { Banner, FeeStatusPill, KeyValueRow, Loading, PdfButton, screenStyles as s } from '@/components/finance/ui';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { downloadPdf, fetchParentFees } from '@/lib/finance/api';
import { METHOD_LABEL, formatRs, monthLabel } from '@/lib/finance/constants';
import { useAsyncData } from '@/lib/use-async-data';
import { useState } from 'react';

export default function ParentFeesScreen() {
  const [error, setError] = useState<string | null>(null);
  const state = useAsyncData(async () => {
    const r = await fetchParentFees();
    if (!r.ok) throw new Error(r.error);
    return r.children;
  }, [], { cacheKey: 'parent-fees' });

  return (
    <ThemedView style={s.container}>
      <SafeAreaView style={s.container}>
        <View style={s.header}><ScreenHeader title="Fees" subtitle="What is due, what has been paid, and your receipts" onBack={() => router.back()} /></View>
        {state.status === 'loading' && <Loading />}
        {state.status === 'error' && <ErrorState message={state.error} onRetry={state.reload} />}
        {state.status === 'ready' && (
          <ScrollView contentContainerStyle={s.content}>
            {error && <Banner tone="error" text={error} />}
            {state.data.length === 0 && <Card><ThemedText color="textSecondary">No children are linked to this account yet.</ThemedText></Card>}
            {state.data.map((c) => (
              <Card key={c.id} style={{ gap: Spacing.two }}>
                <KeyValueRow left={c.full_name} leftSub={`${c.roll_number} · ${c.grade}${c.section}`} right={formatRs(c.outstanding)} rightSub="Outstanding" />
                <ThemedText variant="label" color="textSecondary">Fees</ThemedText>
                {c.charges.length === 0 && <ThemedText color="textSecondary">No fees have been charged yet.</ThemedText>}
                {c.charges.map((ch) => (
                  <View key={ch.charge_id} style={{ gap: 4 }}>
                    <KeyValueRow left={ch.head_name} leftSub={`${monthLabel(ch.year, ch.month)}${ch.due_date ? ` · due ${ch.due_date}` : ''}`} right={formatRs(ch.due)} rightSub={`Paid ${formatRs(ch.paid)}`} />
                    <View style={{ alignSelf: 'flex-start' }}><FeeStatusPill status={ch.status} /></View>
                  </View>
                ))}
                {c.vouchers.length > 0 && <ThemedText variant="label" color="textSecondary">Fee vouchers</ThemedText>}
                {c.vouchers.map((v) => (
                  <View key={v.id} style={{ gap: Spacing.two }}>
                    <KeyValueRow left={`#${v.voucher_no} · ${monthLabel(v.year, v.month)}`} leftSub={`due ${v.due_date}`} right={formatRs(v.outstanding)} />
                    <View style={[s.row, { alignItems: 'center' }]}>
                      <FeeStatusPill status={v.status} />
                      <PdfButton label="Download" onError={setError} run={() => { setError(null); return downloadPdf(`/api/vouchers/pdf?id=${v.id}`, `voucher-${v.voucher_no}.pdf`, `Fee voucher #${v.voucher_no}`); }} />
                    </View>
                  </View>
                ))}
                {c.receipts.length > 0 && <ThemedText variant="label" color="textSecondary">Receipts</ThemedText>}
                {c.receipts.map((r) => (
                  <KeyValueRow key={r.id} left={`#${r.receipt_no} · ${r.paid_on}`} leftSub={METHOD_LABEL[r.method]} right={formatRs(r.amount)} />
                ))}
              </Card>
            ))}
          </ScrollView>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}
