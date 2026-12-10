import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Semantic, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { deleteMarksUploadAction, listMarksUploadsAction, type MarksUploadGroup } from '@/lib/actions/marks';

const EXAM_LABEL = { monthly: 'Monthly', half_yearly: 'Half-Yearly', final: 'Final' } as const;
const keyOf = (u: MarksUploadGroup) => `${u.examDate}|${u.examType}|${u.subject}`;

// Past uploads, with a confirmed Delete per upload (marks_admin / super_admin).
export function MarksUploadsModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const [uploads, setUploads] = useState<MarksUploadGroup[] | null>(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let mounted = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUploads(null);
    setError('');
    setConfirming(null);
    listMarksUploadsAction().then((r) => {
      if (!mounted) return;
      if (!r.ok) setError(r.error);
      else setUploads(r.uploads);
    });
    return () => { mounted = false; };
  }, [visible]);

  async function confirmDelete(u: MarksUploadGroup) {
    setDeleting(true);
    setError('');
    const r = await deleteMarksUploadAction({ examDate: u.examDate, examType: u.examType, subject: u.subject });
    setDeleting(false);
    if (!r.ok) { setError(r.error); return; }
    setConfirming(null);
    setUploads((prev) => (prev ?? []).filter((x) => keyOf(x) !== keyOf(u)));
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ThemedView style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <ThemedText variant="title" style={{ fontSize: 18 }}>Past uploads</ThemedText>
              <ThemedText variant="small" color="textMuted">Remove the marks filed for any exam date.</ThemedText>
            </View>
            <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Close"><X size={20} color={theme.textSecondary} /></Pressable>
          </View>

          {!!error && <ThemedText variant="small" style={{ color: Semantic.danger, paddingHorizontal: Spacing.four }}>{error}</ThemedText>}
          {!uploads && !error && <View style={styles.centered}><ThemedText color="textSecondary">Loading uploads…</ThemedText></View>}

          {uploads && (
            <ScrollView contentContainerStyle={styles.list}>
              {uploads.length === 0 && <ThemedText color="textSecondary" style={{ textAlign: 'center' }}>No uploads to show.</ThemedText>}
              {uploads.map((u) => (
                <Card key={keyOf(u)} style={{ gap: Spacing.two }}>
                  <ThemedText variant="small" style={{ fontWeight: '600' }}>{u.subject} · {EXAM_LABEL[u.examType]}</ThemedText>
                  <ThemedText variant="mono" color="textMuted" style={{ fontSize: 12 }}>{u.examDate} · {u.marksCount} marks · {u.studentsCount} students</ThemedText>
                  {confirming === keyOf(u) ? (
                    <View style={{ gap: Spacing.two }}>
                      <ThemedText variant="small" style={{ color: Semantic.danger }}>This removes {u.marksCount} marks and cannot be undone.</ThemedText>
                      <View style={styles.row}>
                        <Button label={deleting ? 'Deleting…' : 'Yes, delete'} variant="danger" size="sm" loading={deleting} disabled={deleting} onPress={() => confirmDelete(u)} />
                        <Button label="Cancel" variant="secondary" size="sm" disabled={deleting} onPress={() => setConfirming(null)} />
                      </View>
                    </View>
                  ) : (
                    <View style={styles.row}>
                      <Button label="Delete" variant="danger" size="sm" onPress={() => { setError(''); setConfirming(keyOf(u)); }} />
                    </View>
                  )}
                </Card>
              ))}
            </ScrollView>
          )}
        </SafeAreaView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', padding: Spacing.four, gap: Spacing.three },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: Spacing.four, paddingTop: Spacing.two, gap: Spacing.two, paddingBottom: Spacing.six },
  row: { flexDirection: 'row', gap: Spacing.two },
});
