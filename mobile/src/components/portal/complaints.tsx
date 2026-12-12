import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';

import { ApiScreen, DATE_RE, NoteLine, unwrap, type Note } from '@/components/portal/shared';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { StatusPill } from '@/components/ui/status-pill';
import { TextField } from '@/components/ui/text-field';
import { Ink, Spacing } from '@/constants/theme';
import {
  COMPLAINT_LABEL, COMPLAINT_STATUSES, COMPLAINT_TONE, fetchComplaintDetail, fetchComplaints, submitComplaint, updateComplaint,
  type ComplaintRow, type ComplaintStatus, type Kid,
} from '@/lib/portal/api';
import { useAsyncData } from '@/lib/use-async-data';

const day = (iso: string) => iso.slice(0, 10);

function Pill({ status }: { status: ComplaintStatus }) {
  return <StatusPill tone={COMPLAINT_TONE[status]} label={COMPLAINT_LABEL[status]} />;
}

// ---------- Parent ----------
function NewComplaintForm({ kids, onDone }: { kids: Kid[]; onDone: () => void }) {
  const [kidId, setKidId] = useState(kids[0]?.id ?? '');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);

  if (kids.length === 0) return null;

  async function send() {
    setBusy(true); setNote(null);
    const r = await submitComplaint({ studentId: kidId, subject, details });
    setBusy(false);
    if (!r.ok) { setNote({ tone: 'error', text: r.error }); return; }
    setSubject(''); setDetails('');
    setNote({ tone: 'ok', text: `Complaint #${r.complaintNo} submitted.` });
    onDone();
  }

  const kidNames = kids.map((k) => k.name);
  return (
    <Card style={{ gap: Spacing.three }}>
      <ThemedText variant="bodyMedium">New complaint</ThemedText>
      {kids.length > 1 && (
        <ChipSelect label="About" options={kidNames} value={kids.find((k) => k.id === kidId)?.name ?? kidNames[0]!} onChange={(n) => setKidId(kids.find((k) => k.name === n)?.id ?? kidId)} />
      )}
      <TextField label="Subject" value={subject} onChangeText={setSubject} maxLength={120} placeholder="A short subject" />
      <TextField label="Details" value={details} onChangeText={setDetails} maxLength={2000} multiline numberOfLines={5} style={{ minHeight: 110, textAlignVertical: 'top' }} placeholder="Describe the concern" />
      <NoteLine note={note} />
      <Button label="Submit complaint" onPress={send} loading={busy} disabled={!kidId || subject.trim().length === 0 || details.trim().length < 5} />
    </Card>
  );
}

export function ParentComplaintsScreen() {
  const state = useAsyncData(() => unwrap(fetchComplaints()), [], { cacheKey: 'parent-complaints', staleMs: 0 });
  return (
    <ApiScreen title="Complaints" subtitle="Tell the academy about a concern and follow what was done" state={state}>
      {({ complaints, kids }, reload) => (
        <>
          <NewComplaintForm kids={kids} onDone={reload} />
          <ThemedText variant="bodyMedium">Your complaints</ThemedText>
          {complaints.length === 0 && <ThemedText color="textSecondary">You have not submitted any complaints.</ThemedText>}
          {complaints.map((c) => (
            <Card key={c.id} style={{ gap: 6 }}>
              <View style={styles.rowBetween}>
                <ThemedText variant="bodyMedium" style={{ flex: 1 }}>{c.subject}</ThemedText>
                <Pill status={c.status} />
              </View>
              <ThemedText variant="small" color="textSecondary">
                <ThemedText variant="mono" color="textSecondary" style={styles.inlineMono}>#{c.complaint_no}</ThemedText> · {c.student_name} · submitted {day(c.submitted_at)}
              </ThemedText>
              <ThemedText variant="small">{c.details}</ThemedText>
              {(c.action_taken || c.response) && (
                <View style={styles.reply}>
                  {c.action_taken && <ThemedText variant="small" style={{ color: Ink[800] }}>Action taken: {c.action_taken}</ThemedText>}
                  {c.response && <ThemedText variant="small" style={{ color: Ink[800] }}>Response: {c.response}</ThemedText>}
                  {c.action_date && <ThemedText variant="small" style={{ color: Ink[600] }}>On {c.action_date}</ThemedText>}
                </View>
              )}
            </Card>
          ))}
        </>
      )}
    </ApiScreen>
  );
}

// ---------- Administration (Super Admin + Admissions Admin) ----------
export function AdminComplaintsScreen({ detailBase }: { detailBase: string }) {
  const [status, setStatus] = useState<'All' | ComplaintStatus>('All');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  // A filter the server would refuse (half-typed date) is simply not sent yet.
  const dateOk = (v: string) => v === '' || DATE_RE.test(v);
  const key = `${status}|${q.trim()}|${dateOk(from) ? from : ''}|${dateOk(to) ? to : ''}`;
  const state = useAsyncData(
    () => unwrap(fetchComplaints({ status: status === 'All' ? '' : status, q, from: dateOk(from) ? from : '', to: dateOk(to) ? to : '' })),
    [key],
    { staleMs: 0 },
  );

  return (
    <ApiScreen title="Complaints" subtitle="Every complaint parents have submitted" state={state}>
      {({ complaints }) => (
        <>
          <Card style={{ gap: Spacing.three }}>
            <ChipSelect<'All' | ComplaintStatus> label="Status" options={['All', ...COMPLAINT_STATUSES]} value={status} onChange={setStatus} />
            <TextField label="Find" value={q} onChangeText={setQ} placeholder="Student, parent, subject, no." autoCapitalize="none" />
            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}><TextField label="From" value={from} onChangeText={setFrom} placeholder="YYYY-MM-DD" autoCapitalize="none" keyboardType="numbers-and-punctuation" error={dateOk(from) ? undefined : 'Use YYYY-MM-DD'} /></View>
              <View style={{ flex: 1 }}><TextField label="To" value={to} onChangeText={setTo} placeholder="YYYY-MM-DD" autoCapitalize="none" keyboardType="numbers-and-punctuation" error={dateOk(to) ? undefined : 'Use YYYY-MM-DD'} /></View>
            </View>
          </Card>
          <ThemedText variant="small" color="textSecondary">{complaints.length} complaint{complaints.length === 1 ? '' : 's'}</ThemedText>
          {complaints.length === 0 && <ThemedText color="textSecondary">No complaints match.</ThemedText>}
          {complaints.map((c: ComplaintRow) => (
            <Pressable key={c.id} onPress={() => router.push(`${detailBase}/${c.id}` as Href)}>
              <Card style={{ gap: 6 }}>
                <View style={styles.rowBetween}>
                  <ThemedText variant="bodyMedium" style={{ flex: 1 }}>#{c.complaint_no} · {c.subject}</ThemedText>
                  <Pill status={c.status} />
                </View>
                <ThemedText variant="small" color="textSecondary">{c.student_name} {c.student_class}{c.parent_name ? ` · ${c.parent_name}` : ''}</ThemedText>
                <ThemedText variant="small" color="textMuted">Submitted {day(c.submitted_at)}{c.action_date ? ` · action ${c.action_date}` : ''}</ThemedText>
              </Card>
            </Pressable>
          ))}
        </>
      )}
    </ApiScreen>
  );
}

function UpdateForm({ complaint, onDone }: { complaint: ComplaintRow; onDone: () => void }) {
  const [status, setStatus] = useState<ComplaintStatus>(complaint.status);
  const [actionTaken, setActionTaken] = useState(complaint.action_taken ?? '');
  const [response, setResponse] = useState(complaint.response ?? '');
  const [actionDate, setActionDate] = useState(complaint.action_date ?? '');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const dateBad = actionDate !== '' && !DATE_RE.test(actionDate);

  async function save() {
    setBusy(true); setNote(null);
    const r = await updateComplaint(complaint.id, { status, actionTaken, response, actionDate: actionDate || null });
    setBusy(false);
    if (!r.ok) { setNote({ tone: 'error', text: r.error }); return; }
    setNote({ tone: 'ok', text: 'Saved.' });
    onDone();
  }

  return (
    <Card style={{ gap: Spacing.three }}>
      <ThemedText variant="bodyMedium">Action and response</ThemedText>
      <ChipSelect<ComplaintStatus> label="Status" options={COMPLAINT_STATUSES} value={status} onChange={setStatus} />
      <TextField label="Action taken" value={actionTaken} onChangeText={setActionTaken} maxLength={2000} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
      <TextField label="Response to the parent" value={response} onChangeText={setResponse} maxLength={2000} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
      <TextField label="Action date (optional)" value={actionDate} onChangeText={setActionDate} placeholder="YYYY-MM-DD" autoCapitalize="none" keyboardType="numbers-and-punctuation" error={dateBad ? 'Use YYYY-MM-DD' : undefined} />
      <NoteLine note={note} />
      <Button label="Save" onPress={save} loading={busy} disabled={dateBad || (status === 'resolved' && response.trim().length === 0)} />
      {status === 'resolved' && response.trim().length === 0 && <ThemedText variant="small" color="textSecondary">Write a response before resolving.</ThemedText>}
    </Card>
  );
}

export function AdminComplaintDetailScreen({ id }: { id: string }) {
  const state = useAsyncData(() => unwrap(fetchComplaintDetail(id)), [id], { staleMs: 0 });
  return (
    <ApiScreen title="Complaint" subtitle={state.status === 'ready' ? `#${state.data.complaint.complaint_no}` : undefined} state={state}>
      {({ complaint: c, history }, reload) => (
        <>
          <Card style={{ gap: 6 }}>
            <View style={styles.rowBetween}>
              <ThemedText variant="bodyMedium" style={{ flex: 1 }}>{c.subject}</ThemedText>
              <Pill status={c.status} />
            </View>
            <ThemedText variant="small" color="textSecondary">
              {c.student_name} · {c.student_class} · submitted {day(c.submitted_at)}{c.parent_name ? ` by ${c.parent_name}` : ''}{c.parent_phone ? ` · ${c.parent_phone}` : ''}
            </ThemedText>
            <ThemedText variant="small">{c.details}</ThemedText>
          </Card>
          <UpdateForm key={`${c.status}|${c.action_date}|${history.length}`} complaint={c} onDone={reload} />
          <ThemedText variant="bodyMedium">History</ThemedText>
          {history.map((e) => (
            <View key={e.id} style={styles.event}>
              <ThemedText variant="small" color="textSecondary">{e.created_at.slice(0, 16).replace('T', ' ')} · {COMPLAINT_LABEL[e.status]}{e.actor_name ? ` · ${e.actor_name}` : ''}</ThemedText>
              {e.action_taken && <ThemedText variant="small">Action: {e.action_taken}</ThemedText>}
              {e.response && <ThemedText variant="small">Response: {e.response}</ThemedText>}
            </View>
          ))}
        </>
      )}
    </ApiScreen>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: Spacing.two },
  twoCol: { flexDirection: 'row', gap: Spacing.two },
  inlineMono: { fontSize: 13 },
  reply: { backgroundColor: Ink[50], borderRadius: 10, padding: 12, gap: 4 },
  event: { borderLeftWidth: 2, borderLeftColor: Ink[200], paddingLeft: 12, gap: 2 },
});
