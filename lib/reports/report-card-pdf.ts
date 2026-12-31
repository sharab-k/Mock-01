import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { ReportCard } from './report-card'
import { LOGO_PNG_BASE64 } from './logo'

// Black text on white throughout, so nothing prints faded.
const BLACK = rgb(0, 0, 0)
const HEAD = rgb(0.91, 0.922, 0.953)
const PAGE = { w: 595.28, h: 841.89 }
const M = 40
const W = PAGE.w - M * 2
// Column left edges: subject, obtained, total, %, grade, absent, remarks
const COLS = [0, 150, 205, 250, 298, 348, 388]

// Standard PDF fonts cover WinAnsi only; anything else becomes '?' instead of failing the file.
function safe(text: string, font: PDFFont): string {
  let out = ''
  for (const ch of text) {
    try { font.encodeText(ch); out += ch } catch { out += '?' }
  }
  return out
}
function fit(text: string, font: PDFFont, size: number, width: number): string {
  let t = safe(text, font)
  while (t.length > 1 && font.widthOfTextAtSize(t, size) > width) t = `${t.slice(0, -2)}.`
  return t
}

export async function renderReportCardsPdf(cards: ReportCard[], meta: { grade: string; section: string; periodLabel: string }): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.setTitle(`Report card — Grade ${meta.grade}-${meta.section} — ${meta.periodLabel}`)
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const logo = await doc.embedPng(LOGO_PNG_BASE64)

  for (const card of cards) {
    let page: PDFPage = doc.addPage([PAGE.w, PAGE.h])
    let y = PAGE.h - M
    const text = (s: string, x: number, size = 10, font = regular) => page.drawText(safe(s, font), { x, y, size, font, color: BLACK })

    const logoH = 46
    page.drawImage(logo, { x: M, y: y - 36, width: (logo.width / logo.height) * logoH, height: logoH })
    const tx = M + (logo.width / logo.height) * logoH + 12
    y -= 6
    text('J.E ACADEMY', tx, 22, bold)
    y -= 18
    text(`REPORT CARD  ·  ${meta.periodLabel.toUpperCase()}`, tx, 11, bold)
    y -= 34
    text(card.fullName, M, 15, bold)
    y -= 17
    text(`Class ${meta.grade}-${meta.section}   ·   Roll ${card.rollNumber}${card.grNumber ? `   ·   GR ${card.grNumber}` : ''}`, M, 11)
    y -= 24

    const row = (cells: string[], font: PDFFont, fill?: ReturnType<typeof rgb>) => {
      if (y < M + 90) { page = doc.addPage([PAGE.w, PAGE.h]); y = PAGE.h - M - 20 }
      page.drawRectangle({ x: M, y: y - 6, width: W, height: 20, borderColor: BLACK, borderWidth: 0.6, ...(fill ? { color: fill } : {}) })
      cells.forEach((c, i) => {
        const width = (COLS[i + 1] ?? W) - COLS[i] - 8
        page.drawText(fit(c, font, 10, width), { x: M + COLS[i] + 5, y, size: 10, font, color: BLACK })
      })
      y -= 20
    }
    row(['Subject', 'Obtained', 'Total', '%', 'Grade', 'Abs', 'Remarks'], bold, HEAD)
    for (const l of card.lines) {
      const has = l.total > 0
      row([l.subject, has ? String(l.obtained) : '—', has ? String(l.total) : '—', l.percentage === null ? '—' : `${l.percentage}%`, l.grade, l.absences ? String(l.absences) : '', l.remarks], regular)
    }
    row(['OVERALL', String(card.obtained), String(card.total), card.percentage === null ? '—' : `${card.percentage}%`, card.grade, '', ''], bold, HEAD)

    y -= 14
    text('Absent exams are not counted in the percentage.', M, 9)
    y = M + 30
    text('Class teacher: ______________________', M, 10)
    text('Principal: ______________________', M + 300, 10)
  }
  return doc.save()
}
