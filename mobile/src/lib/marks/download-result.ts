import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { supabase } from '@/lib/supabase/client';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

export type ResultDownload = { ok: true } | { ok: false; notEnrolled: boolean; error: string };

const failed = (error: string, notEnrolled = false): ResultDownload => ({ ok: false, notEnrolled, error });

// The class result Excel is built by the web server (app/api/marks/export); this saves it on the phone and opens
// the share sheet. The file download only says that it failed, so on failure the same address is asked once more
// to get the server's reason — "no such exam" is a 404.
export async function downloadClassResult(q: { grade: string; section: string; subject: string; date: string }): Promise<ResultDownload> {
  if (!API_BASE_URL) return failed('API base URL is not configured.');
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return failed('Not signed in.');

  const query = (Object.keys(q) as (keyof typeof q)[]).map((k) => `${k}=${encodeURIComponent(q[k])}`).join('&');
  const url = `${API_BASE_URL}/api/marks/export?${query}`;
  const headers = { Authorization: `Bearer ${session.access_token}` };

  try {
    const file = await File.downloadFileAsync(url, Paths.cache, { headers, idempotent: true });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        dialogTitle: `Result ${q.grade}-${q.section} ${q.subject} ${q.date}`,
      });
    }
    return { ok: true };
  } catch {
    try {
      const res = await fetch(url, { headers });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        return failed(body?.error ?? 'Could not download the result. Please try again.', res.status === 404);
      }
    } catch {
      return failed('Could not download the result. Check your internet connection and try again.');
    }
    return failed('Could not save the file on this phone. Please try again.');
  }
}
