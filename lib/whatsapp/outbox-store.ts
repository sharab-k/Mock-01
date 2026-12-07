import 'server-only'
import { createClient } from '@supabase/supabase-js'
import type { OutboxRow, OutboxStore } from './worker'

// whatsapp_outbox is not in the generated types until the migration has been
// applied and `supabase gen types` re-run, so this uses an untyped service-role
// client. Once types/supabase.ts includes the table, switch to createAdminClient().
function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

const COLUMNS = 'id, kind, student_id, phone_raw, params, report_scope, report_month, attempts'
// A claimed row that never finishes (function crashed) becomes due again after this.
const CLAIM_LEASE_MS = 10 * 60_000

export function supabaseOutboxStore(): OutboxStore {
  const client = db()
  const table = () => client.from('whatsapp_outbox')

  return {
    async claimDue(limit) {
      const now = new Date()

      // An absence alert is only useful on the day. Anything still queued after
      // 24 h (the number wasn't live yet, a long outage) is dropped, not sent late —
      // so switching WhatsApp on never fires a backlog of old absences at parents.
      const stale = new Date(now.getTime() - 24 * 60 * 60_000).toISOString()
      const { error: staleError } = await table()
        .update({ status: 'skipped', last_error: 'Not sent within 24 hours; dropped as stale.' })
        .eq('kind', 'absence')
        .in('status', ['queued', 'sending'])
        .lt('created_at', stale)
      if (staleError) throw staleError

      const { data: due, error } = await table()
        .select('id')
        .in('status', ['queued', 'sending'])
        .lte('next_attempt_at', now.toISOString())
        .order('next_attempt_at')
        .limit(limit)
      if (error) throw error
      const ids = (due ?? []).map((r: { id: string }) => r.id)
      if (ids.length === 0) return []

      // The status/time guard makes the claim race-safe: two overlapping runs
      // can't both take the same row.
      const { data, error: claimError } = await table()
        .update({ status: 'sending', next_attempt_at: new Date(now.getTime() + CLAIM_LEASE_MS).toISOString() })
        .in('id', ids)
        .in('status', ['queued', 'sending'])
        .lte('next_attempt_at', now.toISOString())
        .select(COLUMNS)
      if (claimError) throw claimError
      return (data ?? []) as OutboxRow[]
    },

    async markSent(id, providerMsgId) {
      const { error } = await table().update({ status: 'sent', provider_msg_id: providerMsgId, sent_at: new Date().toISOString(), last_error: null }).eq('id', id)
      if (error) throw error
    },

    async markSkipped(id, reason) {
      const { error } = await table().update({ status: 'skipped', last_error: reason }).eq('id', id)
      if (error) throw error
    },

    async markFailed(id, message, attempts, retryAt) {
      const { error } = await table()
        .update(retryAt
          ? { status: 'queued', attempts, last_error: message, next_attempt_at: retryAt.toISOString() }
          : { status: 'failed', attempts, last_error: message })
        .eq('id', id)
      if (error) throw error
    },
  }
}
