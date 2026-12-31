// The marks entry sheet's rules, kept free of React and Supabase so they can be tested.
export type SheetRow = { score: string; absent: boolean; remarks: string }
export const EMPTY_ROW: SheetRow = { score: '', absent: false, remarks: '' }

export type SheetState = 'entered' | 'absent' | 'blank'
export const rowState = (r: SheetRow): SheetState => (r.absent ? 'absent' : r.score !== '' ? 'entered' : 'blank')

export const sameRow = (a: SheetRow, b: SheetRow): boolean => a.score === b.score && a.absent === b.absent && a.remarks.trim() === b.remarks.trim()

/**
 * What saving has to do, given what was saved before and what is on screen.
 * A blank row that had something saved is removed; an untouched row is left alone.
 */
export function sheetChanges(ids: string[], saved: Record<string, SheetRow>, rows: Record<string, SheetRow>, totalChanged = false) {
  const scores: { studentId: string; score: number; remarks: string }[] = []
  const absent: { studentId: string; remarks: string }[] = []
  const cleared: string[] = []
  for (const id of ids) {
    const before = saved[id] ?? EMPTY_ROW
    const now = rows[id] ?? EMPTY_ROW
    // A corrected total has to reach every saved score, not only the edited ones.
    if (sameRow(before, now) && !(totalChanged && rowState(now) === 'entered')) continue
    if (now.absent) absent.push({ studentId: id, remarks: now.remarks.trim() })
    else if (now.score !== '') scores.push({ studentId: id, score: Number(now.score), remarks: now.remarks.trim() })
    else if (rowState(before) !== 'blank') cleared.push(id)
  }
  return { scores, absent, cleared }
}
