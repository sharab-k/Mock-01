// Browser side of the class result download: fetch the Excel file and save it, or hand back the server's reason so
// the screen can show it. A plain link could not do this — it would just open the error text.
export type ResultDownload = { ok: true } | { ok: false; notEnrolled: boolean; error: string }

export async function downloadResultFile(q: { grade: string; section: string; subject: string; date: string }): Promise<ResultDownload> {
  try {
    const res = await fetch(`/api/marks/export?${new URLSearchParams(q).toString()}`, { cache: 'no-store' })
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null
      return { ok: false, notEnrolled: res.status === 404, error: body?.error ?? 'Could not download the result. Please try again.' }
    }
    const name = res.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'result.xlsx'
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    return { ok: true }
  } catch {
    return { ok: false, notEnrolled: false, error: 'Could not download the result. Check your internet connection and try again.' }
  }
}
