import type { ReactNode } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { ErrorState } from '@/components/error-state';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Semantic, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { useAsyncData } from '@/lib/use-async-data';

type State<T> = ReturnType<typeof useAsyncData<T>>;

// One screen frame for every complaints / meetings / rules screen: header with a back button, a
// loading spinner, an error state with Retry, and a scrolling body that re-fetches on pull-down.
export function ApiScreen<T>({ title, subtitle, state, children, trailing }: {
  title: string;
  subtitle?: string;
  state: State<T>;
  children: (data: T, reload: () => void) => ReactNode;
  trailing?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <ScreenHeader title={title} subtitle={subtitle} onBack={() => router.back()} trailing={trailing} />
        </View>
        {state.status === 'loading' ? (
          <ActivityIndicator color={theme.accent} style={{ marginTop: Spacing.six }} />
        ) : state.status === 'error' ? (
          <ErrorState message={state.error} onRetry={state.reload} />
        ) : (
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            refreshControl={<RefreshControl refreshing={false} onRefresh={state.reload} tintColor={theme.accent} />}>
            {children(state.data, state.reload)}
          </ScrollView>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

export type Note = { tone: 'ok' | 'error'; text: string } | null;

export function NoteLine({ note }: { note: Note }) {
  if (!note) return null;
  const ok = note.tone === 'ok';
  return (
    <View style={[styles.note, { backgroundColor: ok ? Semantic.successBg : Semantic.dangerBg }]} accessibilityRole={ok ? undefined : 'alert'}>
      <ThemedText variant="small" style={{ color: ok ? Semantic.success : Semantic.danger }}>{note.text}</ThemedText>
    </View>
  );
}

export function confirmAction(title: string, message: string, confirmLabel: string, onConfirm: () => void) {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// An api fetcher that throws on failure so useAsyncData shows its error state with Retry.
export async function unwrap<T>(p: Promise<({ ok: true } & T) | { ok: false; error: string }>): Promise<T> {
  const r = await p;
  if (!r.ok) throw new Error(r.error);
  return r as T;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: { paddingHorizontal: Spacing.four, paddingTop: Spacing.three, paddingBottom: Spacing.two },
  content: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.six },
  note: { borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12 },
});
