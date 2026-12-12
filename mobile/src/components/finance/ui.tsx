import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusPill, type PillTone } from '@/components/ui/status-pill';
import { Radius, Semantic, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { MONTH_NAMES, STATUS_LABEL, type FeeChargeStatus } from '@/lib/finance/constants';
import type { DownloadResult } from '@/lib/finance/api';

const STATUS_TONE: Record<FeeChargeStatus, PillTone> = { paid: 'success', unpaid: 'neutral', partially_paid: 'warning', overdue: 'danger' };

export function FeeStatusPill({ status }: { status: FeeChargeStatus }) {
  return <StatusPill tone={STATUS_TONE[status]} label={STATUS_LABEL[status]} />;
}

export function Centered({ children }: { children: ReactNode }) {
  return <View style={styles.centered}>{children}</View>;
}

export function Loading() {
  const theme = useTheme();
  return <Centered><ActivityIndicator color={theme.accent} /></Centered>;
}

export function Banner({ tone, text }: { tone: 'ok' | 'error'; text: string }) {
  return (
    <View style={[styles.banner, { backgroundColor: tone === 'ok' ? Semantic.successBg : Semantic.dangerBg }]}>
      <ThemedText variant="small" style={{ color: tone === 'ok' ? Semantic.success : Semantic.danger }}>{text}</ThemedText>
    </View>
  );
}

export function MonthNav({ year, month, onChange }: { year: number; month: number; onChange: (year: number, month: number) => void }) {
  const theme = useTheme();
  const go = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    onChange(d.getFullYear(), d.getMonth() + 1);
  };
  return (
    <View style={styles.monthNav}>
      <Pressable onPress={() => go(-1)} hitSlop={10} accessibilityLabel="Previous month"><ChevronLeft size={20} color={theme.textSecondary} /></Pressable>
      <ThemedText variant="mono" style={{ fontSize: 15 }}>{MONTH_NAMES[month - 1]} {year}</ThemedText>
      <Pressable onPress={() => go(1)} hitSlop={10} accessibilityLabel="Next month"><ChevronRight size={20} color={theme.textSecondary} /></Pressable>
    </View>
  );
}

export function Tile({ label, value, tone }: { label: string; value: string; tone?: 'success' | 'warning' | 'danger' }) {
  const color = tone === 'success' ? Semantic.success : tone === 'warning' ? Semantic.warning : tone === 'danger' ? Semantic.danger : undefined;
  return (
    <Card style={styles.tile}>
      <ThemedText variant="label" color="textSecondary">{label}</ThemedText>
      <ThemedText variant="mono" style={[{ fontSize: 16, fontWeight: '700' as const }, color ? { color } : null]}>{value}</ThemedText>
    </Card>
  );
}

export function KeyValueRow({ left, leftSub, right, rightSub }: { left: string; leftSub?: string; right?: string; rightSub?: string }) {
  return (
    <View style={styles.kv}>
      <View style={{ flex: 1 }}>
        <ThemedText variant="small">{left}</ThemedText>
        {leftSub ? <ThemedText variant="mono" color="textMuted" style={{ fontSize: 11 }}>{leftSub}</ThemedText> : null}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {right ? <ThemedText variant="mono" style={{ fontSize: 13, fontWeight: '600' as const }}>{right}</ThemedText> : null}
        {rightSub ? <ThemedText variant="small" color="textMuted">{rightSub}</ThemedText> : null}
      </View>
    </View>
  );
}

// Full-screen form sheet used by every add / edit / void dialog the web shows as a modal.
export function FormModal({ visible, title, subtitle, onClose, children }: { visible: boolean; title: string; subtitle?: string; onClose: () => void; children: ReactNode }) {
  const theme = useTheme();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ThemedView style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.modalHead}>
            <View style={{ flex: 1 }}>
              <ThemedText variant="subtitle">{title}</ThemedText>
              {subtitle ? <ThemedText variant="small" color="textSecondary">{subtitle}</ThemedText> : null}
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><X size={20} color={theme.textSecondary} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: Spacing.four, gap: Spacing.three }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </SafeAreaView>
      </ThemedView>
    </Modal>
  );
}

// A PDF button that shows its own busy state and reports a failure inline.
export function PdfButton({ label, run, onError }: { label: string; run: () => Promise<DownloadResult>; onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      label={busy ? 'Preparing…' : label}
      variant="secondary"
      loading={busy}
      onPress={async () => {
        setBusy(true);
        const result = await run();
        setBusy(false);
        if (!result.ok) onError(result.error);
      }}
    />
  );
}

export const screenStyles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: Spacing.four, paddingBottom: Spacing.two },
  content: { padding: Spacing.four, paddingTop: Spacing.two, gap: Spacing.three, paddingBottom: Spacing.six },
  row: { flexDirection: 'row', gap: Spacing.two },
  wrap: { flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' },
});

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  banner: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.four, paddingVertical: Spacing.two },
  tile: { flexGrow: 1, flexBasis: '45%', gap: 4, padding: Spacing.three },
  kv: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three, paddingVertical: Spacing.two },
  modalHead: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three, padding: Spacing.four, paddingBottom: Spacing.two },
});
