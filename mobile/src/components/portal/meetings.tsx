import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';

import { ApiScreen, DATE_RE, NoteLine, TIME_RE, confirmAction, unwrap, type Note } from '@/components/portal/shared';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusPill } from '@/components/ui/status-pill';
import { TextField } from '@/components/ui/text-field';
import { Ink, Radius, Semantic, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  addMeetingSlots, bookMeetingSlot, cancelMeetingBooking, createMeeting, deleteMeeting, deleteMeetingSlot, fetchAdminMeetings,
  fetchMeetingDetail, fetchParentMeetings, saveMeeting, type MeetingDetail, type ParentMeeting,
} from '@/lib/portal/api';
import { useAsyncData } from '@/lib/use-async-data';

type Result = { ok: true } | { ok: false; error: string };

// ---------- Parent ----------
function ParentMeetingCard({ meeting, onChanged }: { meeting: ParentMeeting; onChanged: () => void }) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);

  async function run(fn: () => Promise<Result>, okText: string) {
    setBusy(true); setNote(null);
    const r = await fn();
    setBusy(false);
    setNote(r.ok ? { tone: 'ok', text: okText } : { tone: 'error', text: r.error });
    onChanged();
  }

  return (
    <Card style={{ gap: Spacing.three }}>
      <View style={{ gap: 4 }}>
        <ThemedText variant="subtitle" style={{ fontSize: 17, lineHeight: 22 }}>{meeting.title}</ThemedText>
        <ThemedText variant="small" color="textSecondary">{meeting.dateLabel}</ThemedText>
        {meeting.briefing && <ThemedText variant="small" style={{ marginTop: 4 }}>{meeting.briefing}</ThemedText>}
      </View>
      <NoteLine note={note} />
      {meeting.kids.map((k) => (
        <View key={k.id} style={[styles.kidBox, { borderColor: theme.border }]}>
          <ThemedText variant="bodyMedium">{k.name}</ThemedText>
          {k.booking ? (
            <View style={{ gap: Spacing.two }}>
              <View style={styles.bookedBox}><ThemedText variant="small" style={{ color: Semantic.success }}>Booked: {k.booking.slotLabel}</ThemedText></View>
              <Button label="Cancel booking" variant="secondary" size="sm" disabled={busy} onPress={() => confirmAction('Cancel booking', `Cancel ${k.name}'s slot?`, 'Cancel booking', () => void run(() => cancelMeetingBooking(k.booking!.id), 'Booking cancelled.'))} />
            </View>
          ) : meeting.slots.length === 0 ? (
            <ThemedText variant="small" color="textSecondary">No time slots have been set up yet.</ThemedText>
          ) : (
            <View style={styles.slotWrap}>
              {meeting.slots.map((s) => (
                <Pressable
                  key={s.id}
                  disabled={busy || s.taken}
                  onPress={() => void run(() => bookMeetingSlot({ slotId: s.id, studentId: k.id }), 'Booked. See you then.')}
                  accessibilityLabel={s.taken ? `${s.label} already booked` : `Book ${s.label}`}
                  style={[styles.slot, { borderColor: s.taken ? theme.border : Ink[200], backgroundColor: s.taken ? theme.surfaceElement : Ink[50] }]}>
                  <ThemedText variant="mono" style={{ fontSize: 13, color: s.taken ? theme.textMuted : Ink[700], textDecorationLine: s.taken ? 'line-through' : 'none' }}>
                    {s.label}{s.with_whom ? ` · ${s.with_whom}` : ''}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      ))}
    </Card>
  );
}

export function ParentMeetingsScreen() {
  const state = useAsyncData(() => unwrap(fetchParentMeetings()), [], { staleMs: 0 });
  return (
    <ApiScreen title="Parents teacher meetings" subtitle="Read the briefing and book a slot for each child" state={state}>
      {({ meetings }, reload) => (
        <>
          {meetings.length === 0 && <ThemedText color="textSecondary">No meetings are open for booking right now.</ThemedText>}
          {meetings.map((m) => <ParentMeetingCard key={m.id} meeting={m} onChanged={reload} />)}
        </>
      )}
    </ApiScreen>
  );
}

// ---------- Administration ----------
function MeetingForm({ meeting, onSaved, onDeleted }: { meeting?: MeetingDetail['meeting']; onSaved: (id: string) => void; onDeleted?: () => void }) {
  const [title, setTitle] = useState(meeting?.title ?? '');
  const [date, setDate] = useState(meeting?.meeting_date ?? '');
  const [briefing, setBriefing] = useState(meeting?.briefing ?? '');
  const [published, setPublished] = useState(meeting?.is_published ?? false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const dateBad = date !== '' && !DATE_RE.test(date);

  async function save() {
    setBusy(true); setNote(null);
    const input = { title, meetingDate: date, briefing: briefing.trim() || null, isPublished: published };
    const r = meeting ? await saveMeeting(meeting.id, input) : await createMeeting(input);
    setBusy(false);
    if (!r.ok) { setNote({ tone: 'error', text: r.error }); return; }
    setNote({ tone: 'ok', text: meeting ? (published ? 'Saved. Parents can see this meeting.' : 'Saved as a draft.') : 'Created.' });
    onSaved(r.id);
  }

  async function remove() {
    if (!meeting) return;
    const r = await deleteMeeting(meeting.id);
    if (!r.ok) { setNote({ tone: 'error', text: r.error }); return; }
    onDeleted?.();
  }

  return (
    <Card style={{ gap: Spacing.three }}>
      <ThemedText variant="bodyMedium">{meeting ? 'Meeting briefing' : 'New meeting'}</ThemedText>
      <TextField label="Title" value={title} onChangeText={setTitle} maxLength={120} />
      <TextField label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" autoCapitalize="none" keyboardType="numbers-and-punctuation" error={dateBad ? 'Use YYYY-MM-DD' : undefined} />
      <TextField label="Briefing for parents" value={briefing} onChangeText={setBriefing} maxLength={4000} multiline style={{ minHeight: 100, textAlignVertical: 'top' }} />
      <Pressable onPress={() => setPublished((p) => !p)} style={styles.checkRow} accessibilityRole="checkbox" accessibilityState={{ checked: published }}>
        <View style={[styles.box, published && styles.boxOn]}>{published && <ThemedText variant="small" style={{ color: '#FFFFFF', lineHeight: 14 }}>✓</ThemedText>}</View>
        <ThemedText variant="small" style={{ flex: 1 }}>Published — parents can see this meeting and book slots</ThemedText>
      </Pressable>
      <NoteLine note={note} />
      <Button label={meeting ? 'Save' : 'Create meeting'} onPress={save} loading={busy} disabled={title.trim().length === 0 || !DATE_RE.test(date)} />
      {meeting && <Button label="Delete meeting" variant="danger" size="sm" onPress={() => confirmAction('Delete meeting', 'Delete this meeting, its slots and every booking?', 'Delete', () => void remove())} />}
    </Card>
  );
}

export function AdminMeetingsScreen({ detailBase }: { detailBase: string }) {
  const state = useAsyncData(() => unwrap(fetchAdminMeetings()), [], { staleMs: 0 });
  return (
    <ApiScreen title="Parents teacher meetings" subtitle="Set up a meeting, add slots, parents book their own" state={state}>
      {({ meetings }) => (
        <>
          <MeetingForm onSaved={(id) => router.push(`${detailBase}/${id}` as Href)} />
          {meetings.length === 0 && <ThemedText color="textSecondary">No meetings yet.</ThemedText>}
          {meetings.map((m) => (
            <Pressable key={m.id} onPress={() => router.push(`${detailBase}/${m.id}` as Href)}>
              <Card style={{ gap: 6 }}>
                <View style={styles.rowBetween}>
                  <ThemedText variant="bodyMedium" style={{ flex: 1 }}>{m.title}</ThemedText>
                  <StatusPill tone={m.is_published ? 'success' : 'neutral'} label={m.is_published ? 'Published' : 'Draft'} />
                </View>
                <ThemedText variant="small" color="textSecondary">{m.meeting_date} · {m.bookedCount} of {m.slotCount} slots booked</ThemedText>
              </Card>
            </Pressable>
          ))}
        </>
      )}
    </ApiScreen>
  );
}

function AddSlotsForm({ meetingId, date, onDone }: { meetingId: string; date: string; onDone: () => void }) {
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('12:00');
  const [minutes, setMinutes] = useState('10');
  const [withWhom, setWithWhom] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const valid = TIME_RE.test(start) && TIME_RE.test(end) && Number(minutes) >= 5 && Number(minutes) <= 120;

  async function add() {
    setBusy(true); setNote(null);
    const r = await addMeetingSlots(meetingId, { date, start, end, minutes: Number(minutes), withWhom: withWhom.trim() || undefined });
    setBusy(false);
    if (!r.ok) { setNote({ tone: 'error', text: r.error }); return; }
    setNote({ tone: 'ok', text: `Added ${r.created} slot${r.created === 1 ? '' : 's'}.` });
    onDone();
  }

  return (
    <Card style={{ gap: Spacing.three }}>
      <ThemedText variant="bodyMedium">Add time slots</ThemedText>
      <ThemedText variant="small" color="textSecondary">The range is cut into equal slots on the meeting date. Times are Pakistan time (24-hour, HH:MM).</ThemedText>
      <View style={styles.twoCol}>
        <View style={{ flex: 1 }}><TextField label="From" value={start} onChangeText={setStart} placeholder="09:00" autoCapitalize="none" keyboardType="numbers-and-punctuation" /></View>
        <View style={{ flex: 1 }}><TextField label="Until" value={end} onChangeText={setEnd} placeholder="12:00" autoCapitalize="none" keyboardType="numbers-and-punctuation" /></View>
      </View>
      <View style={styles.twoCol}>
        <View style={{ flex: 1 }}><TextField label="Minutes each" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><TextField label="With (optional)" value={withWhom} onChangeText={setWithWhom} maxLength={80} placeholder="Teacher" /></View>
      </View>
      <NoteLine note={note} />
      <Button label="Add slots" onPress={add} loading={busy} disabled={!valid} />
    </Card>
  );
}

export function AdminMeetingDetailScreen({ id }: { id: string }) {
  const state = useAsyncData(() => unwrap(fetchMeetingDetail(id)), [id], { staleMs: 0 });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState<Note>(null);

  async function act(slotId: string, fn: () => Promise<Result>, reload: () => void) {
    setBusyId(slotId); setNote(null);
    const r = await fn();
    setBusyId(null);
    if (!r.ok) setNote({ tone: 'error', text: r.error });
    reload();
  }

  return (
    <ApiScreen title={state.status === 'ready' ? state.data.meeting.title : 'Meeting'} subtitle={state.status === 'ready' ? state.data.dateLabel : undefined} state={state}>
      {({ meeting, slots }, reload) => {
        const booked = slots.filter((s) => s.booking).length;
        return (
          <>
            <MeetingForm key={`${meeting.title}|${meeting.meeting_date}|${meeting.is_published}`} meeting={meeting} onSaved={reload} onDeleted={() => router.back()} />
            <AddSlotsForm meetingId={meeting.id} date={meeting.meeting_date} onDone={reload} />
            <ThemedText variant="bodyMedium">Slots and bookings · {booked} of {slots.length} booked</ThemedText>
            <NoteLine note={note} />
            {slots.length === 0 && <ThemedText color="textSecondary">No slots yet. Add some above.</ThemedText>}
            {slots.map((s) => (
              <Card key={s.id} style={{ gap: 6 }}>
                <View style={styles.rowBetween}>
                  <ThemedText variant="mono">{s.label}</ThemedText>
                  {s.with_whom && <ThemedText variant="small" color="textSecondary">{s.with_whom}</ThemedText>}
                </View>
                {s.booking ? (
                  <View>
                    <ThemedText variant="bodyMedium">{s.booking.student_name}</ThemedText>
                    <ThemedText variant="small" color="textSecondary">{s.booking.student_class}{s.booking.parent_name ? ` · ${s.booking.parent_name}` : ''}{s.booking.parent_phone ? ` · ${s.booking.parent_phone}` : ''}</ThemedText>
                  </View>
                ) : <ThemedText variant="small" color="textMuted">Free</ThemedText>}
                <View style={styles.twoCol}>
                  {s.booking && <Button label="Cancel booking" variant="secondary" size="sm" disabled={busyId === s.id} onPress={() => void act(s.id, () => cancelMeetingBooking(s.booking!.id), reload)} />}
                  <Button label="Remove slot" variant="ghost" size="sm" disabled={busyId === s.id} onPress={() => {
                    if (!s.booking) void act(s.id, () => deleteMeetingSlot(s.id), reload);
                    else confirmAction('Remove slot', 'This slot is booked. Remove it and its booking?', 'Remove', () => void act(s.id, () => deleteMeetingSlot(s.id), reload));
                  }} />
                </View>
              </Card>
            ))}
          </>
        );
      }}
    </ApiScreen>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: Spacing.two },
  twoCol: { flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' },
  kidBox: { borderWidth: 1, borderRadius: Radius.md, padding: 12, gap: Spacing.two },
  bookedBox: { backgroundColor: Semantic.successBg, borderRadius: Radius.md, paddingVertical: 8, paddingHorizontal: 12 },
  slotWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { borderWidth: 1, borderRadius: Radius.md, paddingVertical: 7, paddingHorizontal: 10 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  box: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: Ink[400], alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: Ink[600], borderColor: Ink[600] },
});
