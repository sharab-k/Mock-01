import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CheckSquare, Square } from 'lucide-react-native';

import { ErrorState } from '@/components/error-state';
import { Banner, FeeStatusPill, Loading, MonthNav, screenStyles as s } from '@/components/finance/ui';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { TextField } from '@/components/ui/text-field';
import { Ink, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { downloadPdf, fetchVouchers, generateVouchers } from '@/lib/finance/api';
import { STATUS_LABEL, formatRs, type FeeChargeStatus } from '@/lib/finance/constants';
import { GRADES, sectionsForGrade, type Grade } from '@/lib/students/constants';
import { useAsyncData } from '@/lib/use-async-data';

const BULK_BATCH = 300;
const NONE = 'No voucher yet';

export default function VouchersScreen() {
  const theme = useTheme();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [grade, setGrade] = useState('All');
  const [section, setSection] = useState('All');
  const [status, setStatus] = useState('All');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [dueDate, setDueDate] = useState('');
  const [busy, setBusy] = useState<null | 'generate' | 'print'>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const state = useAsyncData(async () => {
    const r = await fetchVouchers(year, month);
    if (!r.ok) throw new Error(r.error);
    return r.candidates;
  }, [year, month]);

  const candidates = useMemo(() => (state.status === 'ready' ? state.data : []), [state]);
  const due = dueDate || `${year}-${String(month).padStart(2, '0')}-10`;
  const sections = grade === 'All' ? [] : sectionsForGrade(grade as Grade);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const wanted = (Object.keys(STATUS_LABEL) as FeeChargeStatus[]).find((k) => STATUS_LABEL[k] === status);
    return candidates.filter((c) =>
      (grade === 'All' || c.grade === grade) && (section === 'All' || c.section === section)
      && (status === 'All' || (status === NONE ? !c.voucher : c.voucher?.status === wanted))
      && (!q || c.full_name.toLowerCase().includes(q) || c.roll_number.toLowerCase().includes(q) || (c.gr_number ?? '').toLowerCase().includes(q)));
  }, [candidates, grade, section, status, query]);

  const allInViewPicked = filtered.length > 0 && filtered.every((c) => picked.has(c.student_id));
  // Always act on what is ticked, in the order the list shows (class, section, roll).
  const selectedIds = candidates.filter((c) => picked.has(c.student_id)).map((c) => c.student_id);

  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleView = () => setPicked((p) => { const n = new Set(p); for (const c of filtered) { if (allInViewPicked) n.delete(c.student_id); else n.add(c.student_id); } return n; });

  async function generate(): Promise<boolean> {
    const r = await generateVouchers({ year, month, dueDate: due, studentIds: selectedIds });
    if (!r.ok) { setMessage({ tone: 'error', text: r.error }); return false; }
    setMessage({ tone: 'ok', text: `Generated ${r.generated} voucher${r.generated === 1 ? '' : 's'}${r.skipped > 0 ? ` (${r.skipped} skipped — no longer active)` : ''}.` });
    state.reload();
    return true;
  }

  async function onGenerate() {
    setBusy('generate'); setMessage(null);
    await generate();
    setBusy(null);
  }

  async function onPrint() {
    setBusy('print'); setMessage(null);
    if (!(await generate())) { setBusy(null); return; }
    for (let i = 0; i < selectedIds.length; i += BULK_BATCH) {
      const part = selectedIds.length > BULK_BATCH ? `-part-${i / BULK_BATCH + 1}` : '';
      const r = await downloadPdf('/api/vouchers/pdf', `vouchers-${year}-${month}${part}.pdf`, 'Fee vouchers', { year, month, studentIds: selectedIds.slice(i, i + BULK_BATCH) });
      if (!r.ok) { setMessage({ tone: 'error', text: r.error }); break; }
    }
    setBusy(null);
  }

  return (
    <ThemedView style={s.container}>
      <SafeAreaView style={s.container}>
        <View style={s.header}><ScreenHeader title="Fee vouchers" subtitle="Generate and print vouchers. Students who have left are never listed." onBack={() => router.back()} /></View>
        <MonthNav year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); setPicked(new Set()); setDueDate(''); }} />
        {state.status === 'loading' && <Loading />}
        {state.status === 'error' && <ErrorState message={state.error} onRetry={state.reload} />}
        {state.status === 'ready' && (
          <FlatList
            data={filtered}
            keyExtractor={(c) => c.student_id}
            contentContainerStyle={s.content}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={7}
            ListHeaderComponent={
              <View style={{ gap: Spacing.three }}>
                <TextField placeholder="Search by name, roll, or G.R. no…" value={query} onChangeText={setQuery} autoCapitalize="none" />
                <ChipSelect label="Class" options={['All', ...GRADES] as readonly string[]} value={grade} onChange={(g) => { setGrade(g); setSection('All'); }} />
                {sections.length > 0 && <ChipSelect label="Section" options={['All', ...sections] as readonly string[]} value={section} onChange={setSection} />}
                <ChipSelect label="Voucher status" options={['All', NONE, ...Object.values(STATUS_LABEL)] as readonly string[]} value={status} onChange={setStatus} />
                <Card style={{ gap: Spacing.two }}>
                  <ThemedText variant="bodyMedium">{selectedIds.length} student{selectedIds.length === 1 ? '' : 's'} selected</ThemedText>
                  <View style={{ flexDirection: 'row', gap: Spacing.four }}>
                    <Pressable onPress={toggleView} disabled={filtered.length === 0}><ThemedText variant="small" style={{ color: Ink[600] }}>{allInViewPicked ? 'Deselect' : 'Select'} all {filtered.length} shown</ThemedText></Pressable>
                    {selectedIds.length > 0 && <Pressable onPress={() => setPicked(new Set())}><ThemedText variant="small" color="textSecondary">Clear</ThemedText></Pressable>}
                  </View>
                  <TextField label="Due date (YYYY-MM-DD)" value={dueDate || due} onChangeText={setDueDate} autoCapitalize="none" />
                  <View style={s.row}>
                    <View style={{ flex: 1 }}><Button label={busy === 'generate' ? 'Generating…' : 'Generate'} variant="secondary" loading={busy === 'generate'} disabled={busy !== null || selectedIds.length === 0} onPress={onGenerate} /></View>
                    <View style={{ flex: 1.4 }}><Button label={busy === 'print' ? 'Preparing…' : `Generate and print ${selectedIds.length || ''}`} loading={busy === 'print'} disabled={busy !== null || selectedIds.length === 0} onPress={onPrint} /></View>
                  </View>
                </Card>
                {message && <Banner {...message} />}
              </View>
            }
            ListEmptyComponent={<ThemedText color="textSecondary" style={{ textAlign: 'center', marginTop: Spacing.four }}>No students match this filter.</ThemedText>}
            renderItem={({ item: c }) => {
              const on = picked.has(c.student_id);
              return (
                <Pressable onPress={() => toggle(c.student_id)}>
                  <Card style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.three, ...(on ? { backgroundColor: Ink[50], borderColor: Ink[200] } : null) }}>
                    {on ? <CheckSquare size={20} color={Ink[600]} /> : <Square size={20} color={theme.textMuted} />}
                    <View style={{ flex: 1 }}>
                      <ThemedText variant="small">{c.full_name}</ThemedText>
                      <ThemedText variant="mono" color="textMuted" style={{ fontSize: 11 }}>{c.roll_number}{c.gr_number ? ` · GR ${c.gr_number}` : ''} · {c.grade}{c.section}</ThemedText>
                      <ThemedText variant="mono" color="textSecondary" style={{ fontSize: 11 }}>
                        {c.tuition_fee != null ? `Fee ${formatRs(c.tuition_fee)}` : 'Fee not set'}{c.voucher ? ` · #${c.voucher.voucher_no} · owes ${formatRs(c.voucher.outstanding)}` : ''}
                      </ThemedText>
                    </View>
                    {c.voucher ? <FeeStatusPill status={c.voucher.status} /> : <ThemedText variant="small" color="textMuted">None</ThemedText>}
                  </Card>
                </Pressable>
              );
            }}
          />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}
