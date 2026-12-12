import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { ErrorState } from '@/components/error-state';
import { Banner, FormModal, KeyValueRow, Loading, screenStyles as s } from '@/components/finance/ui';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { TextField } from '@/components/ui/text-field';
import { Ink, Spacing } from '@/constants/theme';
import { fetchFeeHeads, saveFeeHead, type FeeHead } from '@/lib/finance/api';
import { formatRs } from '@/lib/finance/constants';
import { useAsyncData } from '@/lib/use-async-data';

export default function FeeHeadsScreen() {
  const [editing, setEditing] = useState<FeeHead | 'new' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const state = useAsyncData(async () => {
    const r = await fetchFeeHeads();
    if (!r.ok) throw new Error(r.error);
    return r.heads;
  }, []);

  return (
    <ThemedView style={s.container}>
      <SafeAreaView style={s.container}>
        <View style={s.header}><ScreenHeader title="Fee heads" subtitle="What the school charges for" onBack={() => router.back()} /></View>
        <ScrollView contentContainerStyle={s.content}>
          <Button label="Add fee head" onPress={() => setEditing('new')} />
          {message && <Banner tone="ok" text={message} />}
          {state.status === 'loading' && <Loading />}
          {state.status === 'error' && <ErrorState message={state.error} onRetry={state.reload} />}
          {state.status === 'ready' && (
            <Card style={{ gap: Spacing.one }}>
              {state.data.length === 0 && <ThemedText color="textSecondary">No fee heads yet.</ThemedText>}
              {state.data.map((h) => (
                <Pressable key={h.id} onPress={() => setEditing(h)}>
                  <KeyValueRow
                    left={h.name}
                    leftSub={`${h.is_monthly ? 'Monthly' : 'One-off'}${h.default_amount !== null ? ` · ${formatRs(h.default_amount)}` : ''}`}
                    right={h.is_active ? 'Active' : 'Inactive'}
                  />
                  <ThemedText variant="small" style={{ color: Ink[600] }}>Edit</ThemedText>
                </Pressable>
              ))}
            </Card>
          )}
        </ScrollView>
      </SafeAreaView>
      <HeadModal
        head={editing}
        onClose={() => setEditing(null)}
        onDone={(text) => { setEditing(null); setMessage(text); state.reload(); }}
      />
    </ThemedView>
  );
}

function HeadModal({ head, onClose, onDone }: { head: FeeHead | 'new' | null; onClose: () => void; onDone: (text: string) => void }) {
  const existing = head && head !== 'new' ? head : null;
  const [forKey, setForKey] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [monthly, setMonthly] = useState<'Monthly' | 'One-off'>('One-off');
  const [amount, setAmount] = useState('');
  const [active, setActive] = useState<'Active' | 'Inactive'>('Active');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const key = head === null ? null : existing?.id ?? 'new';
  if (key !== forKey) {
    setForKey(key);
    setName(existing?.name ?? '');
    setMonthly(existing?.is_monthly ? 'Monthly' : 'One-off');
    setAmount(existing?.default_amount != null ? String(existing.default_amount) : '');
    setActive(existing && !existing.is_active ? 'Inactive' : 'Active');
    setError(null);
  }

  async function save() {
    setBusy(true); setError(null);
    const r = await saveFeeHead({ id: existing?.id, name, isMonthly: monthly === 'Monthly', defaultAmount: amount.trim() === '' ? null : Number(amount), isActive: active === 'Active' });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    onDone(`${existing ? 'Saved' : 'Added'} ${name.trim()}.`);
  }

  return (
    <FormModal visible={head !== null} title={existing ? 'Edit fee head' : 'Add fee head'} onClose={onClose}>
      <TextField label="Name" value={name} onChangeText={setName} />
      <ChipSelect label="Kind" options={['Monthly', 'One-off'] as const} value={monthly} onChange={setMonthly} />
      <TextField label="Default amount (Rs, optional)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <ChipSelect label="Status" options={['Active', 'Inactive'] as const} value={active} onChange={setActive} />
      {error && <Banner tone="error" text={error} />}
      <Button label="Save" loading={busy} onPress={save} />
    </FormModal>
  );
}
