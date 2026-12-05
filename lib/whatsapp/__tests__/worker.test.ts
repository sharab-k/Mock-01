import { describe, expect, it, vi } from 'vitest'
import { processOutbox, retryDelayMs, type OutboxRow, type OutboxStore, type WorkerDeps } from '../worker'
import type { WhatsAppProvider } from '../provider'

const absence = (over: Partial<OutboxRow> = {}): OutboxRow => ({
  id: 'r1', kind: 'absence', student_id: 's1', phone_raw: '0300 1234567',
  params: { student_name: 'Ahmed', class: '9', date: '3 December 2026', subject: '' },
  report_scope: null, report_month: null, attempts: 0, ...over,
})

function setup(rows: OutboxRow[], provider: WhatsAppProvider) {
  const store: OutboxStore = {
    claimDue: vi.fn().mockResolvedValue(rows),
    markSent: vi.fn().mockResolvedValue(undefined),
    markSkipped: vi.fn().mockResolvedValue(undefined),
    markFailed: vi.fn().mockResolvedValue(undefined),
  }
  const sleep = vi.fn().mockResolvedValue(undefined)
  const deps: WorkerDeps = {
    store, provider, sleep,
    renderReport: vi.fn().mockResolvedValue({ bytes: new Uint8Array([1]), filename: 'r.pdf' }),
    templates: { absence: 'absence_alert', report: 'progress_report' },
    languageCode: 'en', delayMs: 10, now: () => new Date('2026-12-03T00:00:00Z'), batchSize: 50, maxAttempts: 4,
  }
  return { store, deps, sleep }
}

describe('processOutbox', () => {
  it('sends to the E.164 number with the student name filled in', async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, messageId: 'wamid.1' })
    const { store, deps } = setup([absence()], { send })
    const summary = await processOutbox(deps)
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: '+923001234567', bodyParams: ['Ahmed', '9', '3 December 2026'] }))
    expect(store.markSent).toHaveBeenCalledWith('r1', 'wamid.1')
    expect(summary.sent).toBe(1)
  })

  it('skips rows with no usable number instead of calling the provider', async () => {
    const send = vi.fn()
    const { store, deps } = setup([absence({ phone_raw: 'n/a' })], { send })
    const summary = await processOutbox(deps)
    expect(send).not.toHaveBeenCalled()
    expect(store.markSkipped).toHaveBeenCalled()
    expect(summary.skipped).toBe(1)
  })

  it('schedules a retry for a retryable failure and gives up on a permanent one', async () => {
    const send = vi.fn()
      .mockResolvedValueOnce({ ok: false, error: 'timeout', retryable: true })
      .mockResolvedValueOnce({ ok: false, error: 'bad number', retryable: false })
    const { store, deps } = setup([absence(), absence({ id: 'r2' })], { send })
    const summary = await processOutbox(deps)
    expect(store.markFailed).toHaveBeenNthCalledWith(1, 'r1', 'timeout', 1, expect.any(Date))
    expect(store.markFailed).toHaveBeenNthCalledWith(2, 'r2', 'bad number', 1, null)
    expect(summary).toMatchObject({ retrying: 1, failed: 1 })
  })

  it('stops retrying after maxAttempts', async () => {
    const send = vi.fn().mockResolvedValue({ ok: false, error: 'timeout', retryable: true })
    const { store, deps } = setup([absence({ attempts: 3 })], { send })
    await processOutbox(deps)
    expect(store.markFailed).toHaveBeenCalledWith('r1', 'timeout', 4, null)
  })

  it('attaches the PDF to a report and paces sends', async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, messageId: 'm' })
    const report = (id: string) => absence({ id, kind: 'report', report_scope: 'week' })
    const { deps, sleep } = setup([report('a'), report('b')], { send })
    await processOutbox(deps)
    expect(send.mock.calls[0][0]).toMatchObject({ templateName: 'progress_report', bodyParams: ['weekly', 'Ahmed'], document: { filename: 'r.pdf' } })
    expect(sleep).toHaveBeenCalledTimes(1)
  })

  it('backs off progressively', () => {
    expect(retryDelayMs(1)).toBe(300_000)
    expect(retryDelayMs(2)).toBe(1_800_000)
  })
})
