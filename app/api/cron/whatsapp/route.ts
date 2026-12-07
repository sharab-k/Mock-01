import { NextResponse } from 'next/server'
import { metaCloudProvider } from '@/lib/whatsapp/meta-cloud'
import { supabaseOutboxStore } from '@/lib/whatsapp/outbox-store'
import { processOutbox, type OutboxRow } from '@/lib/whatsapp/worker'
import { fetchReportData } from '@/lib/reports/report-data'
import { renderReportPdf } from '@/lib/reports/pdf-lite'

export const maxDuration = 60

// Drains the WhatsApp outbox. Called every minute by an external scheduler (e.g. cron-job.org), which sends
// `Authorization: Bearer $CRON_SECRET`. Each run takes a small batch and paces
// the sends, so 600 weekly reports go out over ~25 minutes, not in one burst.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
  const token = process.env.WHATSAPP_TOKEN
  if (!phoneNumberId || !token) {
    return NextResponse.json({ ok: false, error: 'WhatsApp is not configured yet.' }, { status: 503 })
  }

  const summary = await processOutbox({
    store: supabaseOutboxStore(),
    provider: metaCloudProvider({ phoneNumberId, token }),
    renderReport: async (row: OutboxRow) => {
      const data = await fetchReportData(row.student_id, row.report_month, 'month')
      if (!data) throw new Error('Student not found.')
      const bytes = await renderReportPdf(data)
      return { bytes: new Uint8Array(bytes), filename: `progress-report-${data.student.rollNumber}.pdf` }
    },
    templates: {
      absence: process.env.WHATSAPP_TEMPLATE_ABSENCE ?? 'absence_alert',
      report: process.env.WHATSAPP_TEMPLATE_REPORT ?? 'progress_report',
    },
    languageCode: process.env.WHATSAPP_TEMPLATE_LANGUAGE ?? 'en',
    delayMs: 2000,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now: () => new Date(),
    batchSize: 25,
    maxAttempts: 4,
  })
  return NextResponse.json({ ok: true, ...summary })
}
