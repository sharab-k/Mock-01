import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { ArrowDown, ArrowUp } from 'lucide-react-native';

import { ApiScreen, NoteLine, confirmAction, unwrap, type Note } from '@/components/portal/shared';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { StatusPill } from '@/components/ui/status-pill';
import { TextField } from '@/components/ui/text-field';
import { Ink, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  deleteRule, fetchRules, moveRule, setRulesPublished, updateRule, uploadRulePictures, type PickedImage, type RuleDoc,
} from '@/lib/portal/api';
import { useAsyncData } from '@/lib/use-async-data';

const MAX_FILES = 20;
type Result = { ok: true } | { ok: false; error: string };

function RulePicture({ rule, onOpen }: { rule: RuleDoc; onOpen: () => void }) {
  const theme = useTheme();
  if (!rule.image_url) return <View style={[styles.noPicture, { backgroundColor: theme.surfaceElement }]}><ThemedText variant="small" color="textMuted">No picture</ThemedText></View>;
  return (
    <Pressable onPress={onOpen} accessibilityLabel={`Open ${rule.title} full size`}>
      <Image source={{ uri: rule.image_url }} style={[styles.picture, { backgroundColor: theme.surfaceElement }]} resizeMode="cover" />
    </Pressable>
  );
}

function FullSize({ rule, onClose }: { rule: RuleDoc | null; onClose: () => void }) {
  return (
    <Modal visible={!!rule} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close picture">
        {rule?.image_url && <Image source={{ uri: rule.image_url }} style={styles.full} resizeMode="contain" />}
        <ThemedText variant="small" style={{ color: '#FFFFFF', marginTop: Spacing.three }}>{rule?.title} · tap to close</ThemedText>
      </Pressable>
    </Modal>
  );
}

// ---------- Parent ----------
export function ParentRulesScreen() {
  const [sort, setSort] = useState<'Academy order' | 'Newest first'>('Academy order');
  const [open, setOpen] = useState<RuleDoc | null>(null);
  const state = useAsyncData(() => unwrap(fetchRules(sort === 'Newest first' ? 'latest' : 'academy')), [sort], { staleMs: 0 });

  return (
    <ApiScreen title="Rules and regulations" subtitle="The academy's current rules. Tap a picture to open it full size" state={state}>
      {({ rules }) => (
        <>
          <ChipSelect options={['Academy order', 'Newest first'] as const} value={sort} onChange={setSort} />
          {rules.length === 0 && <ThemedText color="textSecondary">No rules have been published yet.</ThemedText>}
          {rules.map((r) => (
            <Card key={r.id} style={{ padding: 0, overflow: 'hidden' }}>
              <RulePicture rule={r} onOpen={() => setOpen(r)} />
              <View style={{ padding: Spacing.three, gap: 4 }}>
                <ThemedText variant="bodyMedium">{r.title}</ThemedText>
                {r.description && <ThemedText variant="small" color="textSecondary">{r.description}</ThemedText>}
                {r.published_at && <ThemedText variant="small" color="textMuted">Published {r.published_at.slice(0, 10)}</ThemedText>}
              </View>
            </Card>
          ))}
          <FullSize rule={open} onClose={() => setOpen(null)} />
        </>
      )}
    </ApiScreen>
  );
}

// ---------- Administration ----------
async function pickImages(multiple: boolean): Promise<PickedImage[]> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['image/jpeg', 'image/png', 'image/webp'], multiple, copyToCacheDirectory: true });
  if (res.canceled) return [];
  return res.assets.slice(0, MAX_FILES).map((a) => ({ uri: a.uri, name: a.name, mimeType: a.mimeType, file: a.file }));
}

function RuleEditor({ rule, first, last, onDone, onOpen }: { rule: RuleDoc; first: boolean; last: boolean; onDone: (n: Note, changed: boolean) => void; onOpen: () => void }) {
  const [title, setTitle] = useState(rule.title);
  const [description, setDescription] = useState(rule.description ?? '');
  const [busy, setBusy] = useState(false);
  const dirty = title !== rule.title || description !== (rule.description ?? '');

  async function run(fn: () => Promise<Result>, okText: string) {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    onDone(r.ok ? { tone: 'ok', text: okText } : { tone: 'error', text: r.error }, r.ok);
  }

  async function replace() {
    const [asset] = await pickImages(false);
    if (asset) await run(() => uploadRulePictures([{ asset, title: rule.title }], rule.id), 'Picture replaced.');
  }

  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <RulePicture rule={rule} onOpen={onOpen} />
      <View style={{ padding: Spacing.three, gap: Spacing.two }}>
        <View style={styles.rowBetween}>
          <StatusPill tone={rule.is_published ? 'success' : 'neutral'} label={rule.is_published ? 'Published' : 'Draft'} />
          {rule.published_at && <ThemedText variant="small" color="textMuted">since {rule.published_at.slice(0, 10)}</ThemedText>}
        </View>
        <TextField label="Title" value={title} onChangeText={setTitle} maxLength={120} />
        <TextField label="Description (optional)" value={description} onChangeText={setDescription} maxLength={2000} multiline style={{ minHeight: 64, textAlignVertical: 'top' }} />
        <View style={styles.wrap}>
          <Button label="Save text" size="sm" variant="secondary" disabled={busy || !dirty || !title.trim()} onPress={() => void run(() => updateRule(rule.id, { title, description: description.trim() || null }), 'Saved.')} />
          <Button label={rule.is_published ? 'Unpublish' : 'Publish'} size="sm" variant="secondary" disabled={busy} onPress={() => void run(() => setRulesPublished([rule.id], !rule.is_published), rule.is_published ? 'Unpublished.' : 'Published — parents can see it now.')} />
          <Button label="Replace picture" size="sm" variant="secondary" disabled={busy} onPress={() => void replace()} />
        </View>
        <View style={styles.wrap}>
          <Pressable disabled={busy || first} onPress={() => void run(() => moveRule(rule.id, 'up'), 'Moved up.')} accessibilityLabel="Move up" style={[styles.iconBtn, (busy || first) && styles.dim]}><ArrowUp size={16} color={Ink[700]} /></Pressable>
          <Pressable disabled={busy || last} onPress={() => void run(() => moveRule(rule.id, 'down'), 'Moved down.')} accessibilityLabel="Move down" style={[styles.iconBtn, (busy || last) && styles.dim]}><ArrowDown size={16} color={Ink[700]} /></Pressable>
          <Button label="Delete" size="sm" variant="danger" disabled={busy} onPress={() => confirmAction('Delete picture', `Delete "${rule.title}"? This cannot be undone.`, 'Delete', () => void run(() => deleteRule(rule.id), 'Deleted.'))} />
        </View>
      </View>
    </Card>
  );
}

function UploadForm({ onDone }: { onDone: () => void }) {
  const [picked, setPicked] = useState<{ asset: PickedImage; title: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);

  async function choose() {
    const assets = await pickImages(true);
    if (assets.length) { setPicked(assets.map((a) => ({ asset: a, title: a.name.replace(/\.[^.]+$/, '') }))); setNote(null); }
  }
  async function upload() {
    setBusy(true); setNote(null);
    const r = await uploadRulePictures(picked);
    setBusy(false);
    if (!r.ok) { setNote({ tone: 'error', text: r.error }); return; }
    const n = r.created ?? picked.length;
    setNote({ tone: 'ok', text: `Uploaded ${n} picture${n === 1 ? '' : 's'} as drafts. Publish them when they are ready.` });
    setPicked([]);
    onDone();
  }

  return (
    <Card style={{ gap: Spacing.three }}>
      <ThemedText variant="bodyMedium">Upload pictures</ThemedText>
      <ThemedText variant="small" color="textSecondary">Choose one or several JPG, PNG or WebP pictures (up to {MAX_FILES} at a time, 6 MB each). Give each a title. They are saved as drafts until you publish them.</ThemedText>
      <Button label="Choose pictures" variant="secondary" onPress={() => void choose()} />
      {picked.map((p, i) => (
        <TextField key={`${p.asset.uri}-${i}`} label={`Title ${i + 1}`} value={p.title} maxLength={120} onChangeText={(t) => setPicked((cur) => cur.map((x, k) => (k === i ? { ...x, title: t } : x)))} />
      ))}
      <NoteLine note={note} />
      <Button label={picked.length ? `Upload ${picked.length} picture${picked.length === 1 ? '' : 's'}` : 'Upload'} onPress={upload} loading={busy} disabled={picked.length === 0} />
    </Card>
  );
}

export function AdminRulesScreen() {
  const state = useAsyncData(() => unwrap(fetchRules()), [], { staleMs: 0 });
  const [note, setNote] = useState<Note>(null);
  const [open, setOpen] = useState<RuleDoc | null>(null);

  return (
    <ApiScreen title="Rules and regulations" subtitle="Upload the rules as pictures and publish them for parents" state={state}>
      {({ rules }, reload) => {
        async function bulk(published: boolean) {
          const ids = rules.filter((r) => r.is_published !== published).map((r) => r.id);
          if (ids.length === 0) return;
          const r = await setRulesPublished(ids, published);
          setNote(r.ok ? { tone: 'ok', text: published ? 'Everything is published.' : 'Everything is unpublished.' } : { tone: 'error', text: r.error });
          if (r.ok) reload();
        }
        return (
          <>
            <UploadForm onDone={reload} />
            <NoteLine note={note} />
            <ThemedText variant="bodyMedium">{rules.length} picture{rules.length === 1 ? '' : 's'} · {rules.filter((r) => r.is_published).length} published</ThemedText>
            <View style={styles.wrap}>
              <Button label="Publish all" size="sm" variant="secondary" disabled={rules.every((r) => r.is_published)} onPress={() => void bulk(true)} />
              <Button label="Unpublish all" size="sm" variant="secondary" disabled={rules.every((r) => !r.is_published)} onPress={() => void bulk(false)} />
            </View>
            {rules.length === 0 && <ThemedText color="textSecondary">No pictures yet. Upload the academy&apos;s rules above.</ThemedText>}
            {rules.map((r, i) => (
              <RuleEditor key={`${r.id}-${r.updated_at}`} rule={r} first={i === 0} last={i === rules.length - 1} onOpen={() => setOpen(r)}
                onDone={(n, changed) => { setNote(n); if (changed) reload(); }} />
            ))}
            <FullSize rule={open} onClose={() => setOpen(null)} />
          </>
        );
      }}
    </ApiScreen>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, alignItems: 'center' },
  picture: { width: '100%', aspectRatio: 4 / 3 },
  noPicture: { width: '100%', aspectRatio: 4 / 3, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,22,41,0.92)', alignItems: 'center', justifyContent: 'center', padding: Spacing.three },
  full: { width: '100%', height: '80%' },
  iconBtn: { padding: 9, borderRadius: Radius.md, backgroundColor: Ink[50] },
  dim: { opacity: 0.4 },
});
