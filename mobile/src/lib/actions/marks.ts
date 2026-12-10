import { callMobileApi } from '@/lib/api/client';

export type BulkSaveMarksInput = {
  subject: string;
  examType: 'monthly' | 'half_yearly' | 'final';
  maxScore: number;
  /** YYYY-MM-DD, not in the future; the server defaults to today. */
  examDate?: string;
  classLabel?: string;
  entries: { studentId: string; studentName: string; score: number }[];
};

// Mobile client for lib/actions/marks.ts's bulkSaveMarksAction (Phase 0's
// app/api/mobile/marks route) — same insert/update + edit-history + grade
// alert pipeline as the web's MarksEnterContent.
export async function bulkSaveMarksAction(input: BulkSaveMarksInput) {
  return callMobileApi<{ inserted: number; updated: number; notified: number }>('/api/mobile/marks', input);
}

export type MarksUploadGroup = {
  examDate: string;
  examType: 'monthly' | 'half_yearly' | 'final';
  subject: string;
  marksCount: number;
  studentsCount: number;
};

// Past uploads (grouped by exam date, type, subject) — lib/actions/marks-uploads.ts.
export async function listMarksUploadsAction() {
  return callMobileApi<{ uploads: MarksUploadGroup[] }>('/api/mobile/marks/uploads', {});
}

// Removes every mark of one upload; the database refuses any role but
// marks_admin / super_admin.
export async function deleteMarksUploadAction(input: Pick<MarksUploadGroup, 'examDate' | 'examType' | 'subject'>) {
  return callMobileApi<{ deleted: number }>('/api/mobile/marks/uploads/delete', input);
}
