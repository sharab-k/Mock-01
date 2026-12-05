import { toE164 } from '@/lib/notifications/phone'
import type { WhatsAppProvider, TemplateMessage } from './provider'

export type OutboxRow = {
  id: string
  kind: 'absence' | 'report'
  student_id: string
  phone_raw: string | null
  params: Record<string, string>
  report_scope: 'week' | 'month' | null
  report_month: string | null
  attempts: number
}

// Where queued rows live. The Supabase implementation is in outbox-store.ts;
// the worker only sees this, which keeps it unit-testable.
export interface OutboxStore {
  /** Atomically takes up to `limit` due rows and marks them 'sending'. */
  claimDue(limit: number): Promise<OutboxRow[]>
  markSent(id: string, providerMsgId: string): Promise<void>
  markSkipped(id: string, reason: string): Promise<void>
  /** `retryAt` null = give up for good (status 'failed', never rescheduled). */
  markFailed(id: string, error: string, attempts: number, retryAt: Date | null): Promise<void>
}

export type WorkerDeps = {
  store: OutboxStore
  provider: WhatsAppProvider
  /** Renders the student's report PDF; only called for kind 'report'. */
  renderReport: (row: OutboxRow) => Promise<{ bytes: Uint8Array; filename: string }>
  templates: { absence: string; report: string }
  languageCode: string
  /** Pause between sends so a 600-message run is paced, not a burst. */
  delayMs: number
  sleep: (ms: number) => Promise<void>
  now: () => Date
  batchSize: number
  maxAttempts: number
}

export type WorkerSummary = { sent: number; failed: number; skipped: number; retrying: number }

// Retry after 5 min, 30 min, 2 h, … (attempt is the count AFTER this failure).
export function retryDelayMs(attempt: number): number {
  return Math.min(5 * 60_000 * 6 ** (attempt - 1), 6 * 60 * 60_000)
}

export function buildMessage(row: OutboxRow, to: string, deps: Pick<WorkerDeps, 'templates' | 'languageCode'>): TemplateMessage {
  if (row.kind === 'absence') {
    const where = [row.params.class, row.params.subject].filter(Boolean).join(' · ')
    return {
      to,
      templateName: deps.templates.absence,
      languageCode: deps.languageCode,
      bodyParams: [row.params.student_name ?? '', where || '—', row.params.date ?? ''],
    }
  }
  return {
    to,
    templateName: deps.templates.report,
    languageCode: deps.languageCode,
    bodyParams: [row.report_scope === 'month' ? 'monthly' : 'weekly', row.params.student_name ?? ''],
  }
}

export async function processOutbox(deps: WorkerDeps): Promise<WorkerSummary> {
  const summary: WorkerSummary = { sent: 0, failed: 0, skipped: 0, retrying: 0 }
  const rows = await deps.store.claimDue(deps.batchSize)

  for (const [i, row] of rows.entries()) {
    const to = toE164(row.phone_raw)
    if (!to) {
      await deps.store.markSkipped(row.id, 'No valid WhatsApp number on the parent profile.')
      summary.skipped++
      continue
    }

    let message = buildMessage(row, to, deps)
    if (row.kind === 'report') {
      try {
        message = { ...message, document: await deps.renderReport(row) }
      } catch (err) {
        await fail(deps, row, `Report PDF failed: ${err instanceof Error ? err.message : 'unknown'}`, true, summary)
        continue
      }
    }

    const result = await deps.provider.send(message)
    if (result.ok) {
      await deps.store.markSent(row.id, result.messageId)
      summary.sent++
    } else {
      await fail(deps, row, result.error, result.retryable, summary)
    }

    if (i < rows.length - 1) await deps.sleep(deps.delayMs)
  }
  return summary
}

async function fail(deps: WorkerDeps, row: OutboxRow, error: string, retryable: boolean, summary: WorkerSummary) {
  const attempts = row.attempts + 1
  if (retryable && attempts < deps.maxAttempts) {
    await deps.store.markFailed(row.id, error, attempts, new Date(deps.now().getTime() + retryDelayMs(attempts)))
    summary.retrying++
  } else {
    await deps.store.markFailed(row.id, error, attempts, null)
    summary.failed++
  }
}
