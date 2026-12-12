import { callMobileApi, getMobileApi, type ApiResult } from '@/lib/api/client';
import { supabase } from '@/lib/supabase/client';
import type { PillTone } from '@/components/ui/status-pill';

// Complaints, parents-teacher meetings and rules — the three features that exist on the web for the
// parent, admissions admin and super admin. Every call goes to app/api/mobile/{complaints,meetings,rules}
// (bearer token); the server enforces the role, RLS decides what rows come back.

// ---------- Complaints ----------
export const COMPLAINT_STATUSES = ['pending', 'in_progress', 'resolved'] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];
export const COMPLAINT_LABEL: Record<ComplaintStatus, string> = { pending: 'Pending', in_progress: 'In progress', resolved: 'Resolved' };
// Only the existing semantic tones: warning (waiting), ink (being worked on), success (done).
export const COMPLAINT_TONE: Record<ComplaintStatus, PillTone> = { pending: 'warning', in_progress: 'ink', resolved: 'success' };

export type ComplaintRow = {
  id: string; complaint_no: number; student_id: string; student_name: string; student_class: string;
  subject: string; details: string; status: ComplaintStatus;
  action_taken: string | null; response: string | null; action_date: string | null;
  submitted_at: string; parent_name: string | null; parent_phone: string | null;
};
export type ComplaintEvent = { id: string; status: ComplaintStatus; action_taken: string | null; response: string | null; action_date: string | null; created_at: string; actor_name: string | null };
export type Kid = { id: string; name: string };

export type ComplaintFilters = { status?: ComplaintStatus | ''; from?: string; to?: string; q?: string };

export function fetchComplaints(filters: ComplaintFilters = {}) {
  const qs = new URLSearchParams();
  if (filters.status) qs.set('status', filters.status);
  if (filters.from) qs.set('from', filters.from);
  if (filters.to) qs.set('to', filters.to);
  if (filters.q?.trim()) qs.set('q', filters.q.trim());
  const query = qs.toString();
  return getMobileApi<{ complaints: ComplaintRow[]; kids: Kid[] }>(`/api/mobile/complaints${query ? `?${query}` : ''}`);
}
export const fetchComplaintDetail = (id: string) => getMobileApi<{ complaint: ComplaintRow; history: ComplaintEvent[] }>(`/api/mobile/complaints/${id}`);
export const submitComplaint = (input: { studentId: string; subject: string; details: string }) => callMobileApi<{ complaintNo: number }>('/api/mobile/complaints', input);
export const updateComplaint = (id: string, input: { status: ComplaintStatus; actionTaken?: string; response?: string; actionDate?: string | null }) =>
  callMobileApi(`/api/mobile/complaints/${id}`, input, 'PATCH');

// ---------- Meetings ----------
export type MeetingSummary = { id: string; title: string; meeting_date: string; briefing: string | null; is_published: boolean; slotCount: number; bookedCount: number };
export type ParentMeeting = {
  id: string; title: string; dateLabel: string; briefing: string | null;
  slots: { id: string; label: string; with_whom: string | null; taken: boolean }[];
  kids: { id: string; name: string; booking: { id: string; slotLabel: string } | null }[];
};
export type MeetingBooking = { id: string; slot_id: string; student_name: string; student_class: string; parent_name: string | null; parent_phone: string | null };
export type MeetingDetail = {
  meeting: { id: string; title: string; meeting_date: string; briefing: string | null; is_published: boolean };
  dateLabel: string;
  slots: { id: string; label: string; with_whom: string | null; booking: MeetingBooking | null }[];
};

export const fetchAdminMeetings = () => getMobileApi<{ meetings: MeetingSummary[] }>('/api/mobile/meetings');
export const fetchParentMeetings = () => getMobileApi<{ meetings: ParentMeeting[] }>('/api/mobile/meetings');
export const fetchMeetingDetail = (id: string) => getMobileApi<MeetingDetail>(`/api/mobile/meetings/${id}`);
export type MeetingInput = { title: string; meetingDate: string; briefing: string | null; isPublished: boolean };
export const createMeeting = (input: MeetingInput) => callMobileApi<{ id: string }>('/api/mobile/meetings', input);
export const saveMeeting = (id: string, input: MeetingInput) => callMobileApi<{ id: string }>(`/api/mobile/meetings/${id}`, input, 'PATCH');
export const deleteMeeting = (id: string) => callMobileApi(`/api/mobile/meetings/${id}`, {}, 'DELETE');
export const addMeetingSlots = (id: string, input: { date: string; start: string; end: string; minutes: number; withWhom?: string }) =>
  callMobileApi<{ created: number }>(`/api/mobile/meetings/${id}/slots`, input);
export const deleteMeetingSlot = (slotId: string) => callMobileApi(`/api/mobile/meetings/slots/${slotId}`, {}, 'DELETE');
export const bookMeetingSlot = (input: { slotId: string; studentId: string }) => callMobileApi('/api/mobile/meetings/bookings', input);
export const cancelMeetingBooking = (bookingId: string) => callMobileApi(`/api/mobile/meetings/bookings/${bookingId}`, {}, 'DELETE');

// ---------- Rules ----------
export type RuleDoc = {
  id: string; title: string; description: string | null; sort_order: number; is_published: boolean;
  published_at: string | null; updated_at: string; image_url: string | null;
};
export const fetchRules = (sort: 'academy' | 'latest' = 'academy') => getMobileApi<{ rules: RuleDoc[] }>(`/api/mobile/rules?sort=${sort}`);
export const updateRule = (id: string, input: { title: string; description: string | null }) => callMobileApi(`/api/mobile/rules/${id}`, input, 'PATCH');
export const deleteRule = (id: string) => callMobileApi(`/api/mobile/rules/${id}`, {}, 'DELETE');
export const moveRule = (id: string, direction: 'up' | 'down') => callMobileApi(`/api/mobile/rules/${id}/move`, { direction });
export const setRulesPublished = (ids: string[], published: boolean) => callMobileApi('/api/mobile/rules/published', { ids, published });

export type PickedImage = { uri: string; name: string; mimeType?: string; file?: File };

// Multipart upload to the shared /api/rules routes (they accept the bearer token as well as the web
// cookie). `replaceId` swaps the picture of one existing rule instead of adding new ones.
export async function uploadRulePictures(images: { asset: PickedImage; title: string }[], replaceId?: string): Promise<ApiResult<{ created?: number }>> {
  const base = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (!base) return { ok: false, error: 'API base URL is not configured.' };
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { ok: false, error: 'Not signed in.' };

  const form = new FormData();
  for (const { asset, title } of images) {
    const part = asset.file ?? ({ uri: asset.uri, name: asset.name, type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob);
    if (replaceId) form.append('file', part);
    else { form.append('files', part); form.append('titles', title); }
  }
  try {
    const res = await fetch(`${base}${replaceId ? `/api/rules/${replaceId}/image` : '/api/rules'}`, {
      method: 'POST', headers: { Authorization: `Bearer ${session.access_token}` }, body: form,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: json?.error ?? 'The upload failed. Please try again.' };
    return { ok: true, ...(json as { created?: number }) };
  } catch {
    return { ok: false, error: 'Network error. Please check your connection and try again.' };
  }
}
