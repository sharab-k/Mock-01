import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, type Href } from 'expo-router';
import { Banknote, CheckCircle2, Wallet } from 'lucide-react-native';

import { ErrorState } from '@/components/error-state';
import { RecordPaymentModal, type PayTarget } from '@/components/finance/record-payment-modal';
import { Banner, FeeStatusPill, Loading, MonthNav, screenStyles as s } from '@/components/finance/ui';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { StatCard } from '@/components/ui/stat-card';
import { StatusPill } from '@/components/ui/status-pill';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { fetchFeeLedger, generateCharges, setFeeStatus } from '@/lib/finance/api';
import { FEE_STATE_LABEL } from '@/lib/fees/category';
import { FEE_STATUS_OPTIONS, MONTH_NAMES, formatRs, STATUS_LABEL, type FeeChargeStatus } from '@/lib/finance/constants';
import { GRADES } from '@/lib/students/constants';
import { useAsyncData } from '@/lib/use-async-data';

const NO_CHARGE = 'No charge';

export default function FeesScreen() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [query, setQuery] = useState('');
  const [grade, setGrade] = useState('All');
  const [status, setStatus] = useState('All');
  const [pay, setPay] = useState<PayTarget | null>(null);
  const [dueDate, setDueDate] = useState('');
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const [marking, setMarking] = useState<string | null>(null);

  const state = useAsyncData(async () => {
    const r = await fetchFeeLedger(year, month);
    if (!r.ok) throw new Error(r.error);
    return r;
  }, [year, month]);

  const rows = useMemo(() => (state.status === 'ready' ? state.data.rows : []), [state]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(({ student: st, charge, state: fee }) =>
      (!q || st.full_name.toLowerCase().includes(q) || st.roll_number.toLowerCase().includes(q) || (st.gr_number ?? '').toLowerCase().includes(q))
      && (grade === 'All' || st.grade === grade)
      && (status === 'All'
        || (status === NO_CHARGE ? !charge && (fee === 'paid' || fee === 'unpaid')
          : status === FEE_STATE_LABEL.lump_sum || status === FEE_STATE_LABEL.scholarship || status === FEE_STATE_LABEL.paid ? FEE_STATE_LABEL[fee] === status
          : status === FEE_STATE_LABEL.unpaid ? fee === 'unpaid' && (!charge || charge.status === 'unpaid')
          : charge?.status === (Object.keys(STATUS_LABEL) as FeeChargeStatus[]).find((k) => STATUS_LABEL[k] === status))));
  }, [rows, query, grade, status]);

  const billable = rows.filter((r) => r.state === 'paid' || r.state === 'unpaid');
  const paidCount = billable.filter((r) => r.state === 'paid').length;
  const noCharge = billable.filter((r) => !r.charge).length;
  const due = dueDate || `${year}-${String(month).padStart(2, '0')}-10`;

  async function mark(studentId: string, studentName: string, next: 'paid' | 'unpaid') {
    setMarking(studentId); setMessage(null);
    const r = await setFeeStatus({ studentId, studentName, year, month, status: next });
    setMarking(null);
    if (!r.ok) { setMessage({ tone: 'error', text: r.error }); return; }
    state.reload();
  }

  function confirmMark(studentId: string, studentName: string, next: 'paid' | 'unpaid') {
    if (next === 'paid') { mark(studentId, studentName, next); return; }
    Alert.alert('Mark unpaid?', `Any receipts for ${studentName} this month will be voided.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Mark unpaid', style: 'destructive', onPress: () => mark(studentId, studentName, next) },
    ]);
  }

  async function generate() {
    setGenerating(true); setMessage(null);
    const r = await generateCharges({ year, month, dueDate: due });
    setGenerating(false);
    if (!r.ok) { setMessage({ tone: 'error', text: r.error }); return; }
    setMessage({ tone: 'ok', text: r.created > 0 ? `Created ${r.created} tuition charge${r.created === 1 ? '' : 's'} for ${MONTH_NAMES[month - 1]}.` : 'Every student with a fee set already has this month’s charge.' });
    state.reload();
  }

  return (
    <ThemedView style={s.container}>
      <SafeAreaView style={s.container}>
        <View style={s.header}><ScreenHeader title="Fees" subtitle="Monthly tuition, payments and what is still owed" onBack={() => router.back()} /></View>
        <MonthNav year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); }} />

        {state.status === 'loading' && <Loading />}
        {state.status === 'error' && <ErrorState message={state.error} onRetry={state.reload} />}
        {state.status === 'ready' && (
          <FlatList
            data={filtered}
            keyExtractor={(r) => r.student.id}
            contentContainerStyle={s.content}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={7}
            ListHeaderComponent={
              <View style={{ gap: Spacing.three }}>
                <View style={s.wrap}>
                  <StatCard icon={Banknote} label="Collected" value={formatRs(state.data.collected)} delta={{ value: `${state.data.receiptCount} receipt${state.data.receiptCount === 1 ? '' : 's'}`, direction: 'flat' }} />
                  <StatCard icon={Wallet} label="Total outstanding" value={formatRs(state.data.outstanding)} />
                  <StatCard icon={CheckCircle2} label="Paid this month" value={`${paidCount} / ${billable.length}`} />
                </View>
                <View style={s.wrap}>
                  <Button label="Payments" variant="secondary" size="sm" onPress={() => router.push('/fee-payments' as Href)} />
                  <Button label="Fee heads" variant="secondary" size="sm" onPress={() => router.push('/fee-heads' as Href)} />
                  <Button label="Vouchers" variant="secondary" size="sm" onPress={() => router.push('/vouchers' as Href)} />
                  <Button label="Income & expense" variant="secondary" size="sm" onPress={() => router.push('/finance' as Href)} />
                  <Button label="ID cards" variant="secondary" size="sm" onPress={() => router.push('/cards' as Href)} />
                </View>
                {noCharge > 0 && (
                  <Card style={{ gap: Spacing.two }}>
                    <ThemedText variant="bodyMedium">{noCharge} student{noCharge === 1 ? ' has' : 's have'} no {MONTH_NAMES[month - 1]} charge yet</ThemedText>
                    <ThemedText variant="small" color="textSecondary">Creates the tuition charge from each student’s monthly fee, less their discount. Students with no fee set are skipped.</ThemedText>
                    <TextField label="Due date (YYYY-MM-DD)" value={dueDate || due} onChangeText={setDueDate} autoCapitalize="none" />
                    <Button label="Generate charges" loading={generating} onPress={generate} />
                  </Card>
                )}
                {message && <Banner {...message} />}
                <TextField placeholder="Search by name, roll, or G.R. no…" value={query} onChangeText={setQuery} autoCapitalize="none" />
                <ChipSelect label="Grade" options={['All', ...GRADES] as readonly string[]} value={grade} onChange={setGrade} />
                <ChipSelect label="Status" options={Array.from(new Set(['All', ...FEE_STATUS_OPTIONS.map((k) => STATUS_LABEL[k]), FEE_STATE_LABEL.lump_sum, FEE_STATE_LABEL.scholarship, NO_CHARGE])) as readonly string[]} value={status} onChange={setStatus} />
              </View>
            }
            ListEmptyComponent={<ThemedText color="textSecondary" style={{ textAlign: 'center', marginTop: Spacing.four }}>No students match this filter.</ThemedText>}
            renderItem={({ item: { student: st, charge, state: fee } }) => (
              <Card style={{ gap: Spacing.two }}>
                <Pressable onPress={() => router.push(`/fee-ledger/${st.id}` as Href)} style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.three }}>
                  <Avatar name={st.full_name} size={32} />
                  <View style={{ flex: 1 }}>
                    <ThemedText variant="small">{st.full_name}</ThemedText>
                    <ThemedText variant="mono" color="textMuted" style={{ fontSize: 11 }}>{st.roll_number}{st.gr_number ? ` · GR ${st.gr_number}` : ''} · {st.grade}{st.section}</ThemedText>
                  </View>
                  {charge && (fee === 'paid' || fee === 'unpaid')
                    ? <FeeStatusPill status={charge.status} />
                    : <StatusPill tone={fee === 'unpaid' ? 'danger' : fee === 'scholarship' ? 'neutral' : 'success'} label={FEE_STATE_LABEL[fee]} />}
                </Pressable>
                {charge && (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <ThemedText variant="mono" color="textSecondary" style={{ fontSize: 12 }}>Due {formatRs(charge.due)} · Paid {formatRs(charge.paid)}</ThemedText>
                    <ThemedText variant="mono" style={{ fontSize: 12, fontWeight: '700' as const }}>Owes {formatRs(charge.outstanding)}</ThemedText>
                  </View>
                )}
                {(fee === 'paid' || fee === 'unpaid') && (
                  <Button label={fee === 'paid' ? 'Mark unpaid' : 'Mark paid'} variant="secondary" size="sm" loading={marking === st.id} onPress={() => confirmMark(st.id, st.full_name, fee === 'paid' ? 'unpaid' : 'paid')} />
                )}
                {charge && charge.outstanding > 0 && (
                  <Button label="Record payment" variant="secondary" size="sm" onPress={() => setPay({ studentId: st.id, studentName: st.full_name, chargeId: charge.charge_id, label: `${charge.head_name} · ${MONTH_NAMES[month - 1]} ${year}`, outstanding: charge.outstanding })} />
                )}
              </Card>
            )}
          />
        )}
      </SafeAreaView>
      <RecordPaymentModal target={pay} onClose={() => setPay(null)} onDone={(text) => { setPay(null); setMessage({ tone: 'ok', text }); state.reload(); }} />
    </ThemedView>
  );
}
