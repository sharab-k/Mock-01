import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CheckSquare, Square } from 'lucide-react-native';

import { ErrorState } from '@/components/error-state';
import { Banner, FormModal, Loading, screenStyles as s } from '@/components/finance/ui';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { StatusPill } from '@/components/ui/status-pill';
import { TextField } from '@/components/ui/text-field';
import { Ink, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { saveCardGroup } from '@/lib/cards/id-card';
import { downloadPdf, fetchCardStudents, type CardStudent } from '@/lib/finance/api';
import { groupsForGrade } from '@/lib/finance/card-groups';
import { GRADES } from '@/lib/students/constants';
import { useAsyncData } from '@/lib/use-async-data';

const BULK_BATCH = 100;

export default function CardsScreen() {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [grade, setGrade] = useState('All');
  const [status, setStatus] = useState('All');
  const [fee, setFee] = useState('All');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [grouping, setGrouping] = useState<CardStudent | null>(null);
  const [groups, setGroups] = useState<Record<string, string>>({});

  const state = useAsyncData(async () => {
    const r = await fetchCardStudents();
    if (!r.ok) throw new Error(r.error);
    return r.students;
  }, [], { cacheKey: 'card-students' });

  const students = useMemo(() => (state.status === 'ready' ? state.data : []), [state]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((st) =>
      (!q || st.full_name.toLowerCase().includes(q) || st.roll_number.toLowerCase().includes(q) || (st.gr_number ?? '').toLowerCase().includes(q))
      && (grade === 'All' || st.grade === grade) && (status === 'All' || st.status === status)
      && (fee === 'All' || st.fee_status === fee.toLowerCase()));
  }, [students, query, grade, status, fee]);

  // Ticked students, or — with nothing ticked — everyone the filters match.
  const targets = picked.size > 0 ? filtered.filter((st) => picked.has(st.id)) : filtered;
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const groupOf = (st: CardStudent) => groups[st.id] ?? st.card_group;

  async function download() {
    const ids = targets.map((st) => st.id);
    if (ids.length === 0 || busy) return;
    setBusy(true); setMessage(null);
    const parts = Math.ceil(ids.length / BULK_BATCH);
    for (let i = 0; i < parts; i++) {
      const r = await downloadPdf('/api/students/cards', parts === 1 ? 'id-cards.pdf' : `id-cards-part-${i + 1}-of-${parts}.pdf`, 'Student ID cards', { ids: ids.slice(i * BULK_BATCH, (i + 1) * BULK_BATCH) });
      if (!r.ok) { setMessage({ tone: 'error', text: r.error }); break; }
    }
    setBusy(false);
  }

  return (
    <ThemedView style={s.container}>
      <SafeAreaView style={s.container}>
        <View style={s.header}><ScreenHeader title="Student ID cards" subtitle="Tick students, or filter and download them all" onBack={() => router.back()} /></View>
        {state.status === 'loading' && <Loading />}
        {state.status === 'error' && <ErrorState message={state.error} onRetry={state.reload} />}
        {state.status === 'ready' && (
          <FlatList
            data={filtered}
            keyExtractor={(st) => st.id}
            contentContainerStyle={s.content}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={7}
            removeClippedSubviews
            ListHeaderComponent={
              <View style={{ gap: Spacing.three }}>
                <TextField placeholder="Search by name, roll, or G.R. no…" value={query} onChangeText={setQuery} autoCapitalize="none" />
                <ChipSelect label="Grade" options={['All', ...GRADES] as readonly string[]} value={grade} onChange={setGrade} />
                <ChipSelect label="Status" options={['All', 'Active', 'Inactive'] as const} value={status} onChange={setStatus} />
                <ChipSelect label="Fee this month" options={['All', 'Paid', 'Unpaid'] as const} value={fee} onChange={setFee} />
                <Card style={{ gap: Spacing.two }}>
                  <ThemedText variant="bodyMedium">{picked.size > 0 ? `${targets.length} selected` : `All ${filtered.length} shown`}</ThemedText>
                  <View style={{ flexDirection: 'row', gap: Spacing.four }}>
                    <Pressable onPress={() => setPicked(new Set(filtered.map((st) => st.id)))}><ThemedText variant="small" style={{ color: Ink[600] }}>Select all {filtered.length} shown</ThemedText></Pressable>
                    {picked.size > 0 && <Pressable onPress={() => setPicked(new Set())}><ThemedText variant="small" color="textSecondary">Clear</ThemedText></Pressable>}
                  </View>
                  <Button label={busy ? 'Preparing cards…' : `Download ${targets.length} card${targets.length === 1 ? '' : 's'} (PDF)`} loading={busy} disabled={targets.length === 0} onPress={download} />
                </Card>
                {message && <Banner {...message} />}
              </View>
            }
            ListEmptyComponent={<ThemedText color="textSecondary" style={{ textAlign: 'center', marginTop: Spacing.four }}>No students match this filter.</ThemedText>}
            renderItem={({ item: st }) => {
              const on = picked.has(st.id);
              return (
                <Pressable onPress={() => toggle(st.id)}>
                  <Card style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.three, ...(on ? { backgroundColor: Ink[50], borderColor: Ink[200] } : null) }}>
                    {on ? <CheckSquare size={20} color={Ink[600]} /> : <Square size={20} color={theme.textMuted} />}
                    <Avatar name={st.full_name} size={32} />
                    <View style={{ flex: 1 }}>
                      <ThemedText variant="small">{st.full_name}</ThemedText>
                      <ThemedText variant="mono" color="textMuted" style={{ fontSize: 11 }}>{st.roll_number}{st.gr_number ? ` · GR ${st.gr_number}` : ''} · {st.grade}{st.section}</ThemedText>
                      <Pressable onPress={() => setGrouping(st)} hitSlop={6}>
                        <ThemedText variant="small" style={{ color: groupOf(st) ? Ink[600] : theme.textMuted }}>{groupOf(st) ? `Group: ${groupOf(st)}` : 'Choose group'}</ThemedText>
                      </Pressable>
                    </View>
                    <StatusPill tone={st.fee_status === 'paid' ? 'success' : 'danger'} label={st.fee_status === 'paid' ? 'Paid' : 'Unpaid'} />
                  </Card>
                </Pressable>
              );
            }}
          />
        )}
      </SafeAreaView>
      <GroupModal
        student={grouping}
        current={grouping ? groupOf(grouping) : null}
        onClose={() => setGrouping(null)}
        onSaved={(id, group) => { setGroups((g) => ({ ...g, [id]: group })); setGrouping(null); }}
      />
    </ThemedView>
  );
}

function GroupModal({ student, current, onClose, onSaved }: { student: CardStudent | null; current: string | null; onClose: () => void; onSaved: (id: string, group: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function choose(group: string) {
    if (!student) return;
    setBusy(true); setError(null);
    const r = await saveCardGroup(student.id, group);
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    onSaved(student.id, group);
  }

  const options = student ? groupsForGrade(student.grade) : [];
  return (
    <FormModal visible={!!student} title="Card group" subtitle={student ? `${student.full_name} · printed on the card` : undefined} onClose={onClose}>
      <ChipSelect options={options} value={current ?? ''} onChange={choose} />
      {busy && <ThemedText variant="small" color="textSecondary">Saving…</ThemedText>}
      {error && <Banner tone="error" text={error} />}
    </FormModal>
  );
}
