'use client'

import { useEffect, useState } from 'react'
import { X, Trash2 } from 'lucide-react'
import { deleteMarksUploadAction, listMarksUploadsAction, type MarksUploadGroup } from '@/lib/actions/marks-uploads'
import { EXAM_LABEL } from '@/lib/marks/upload-types'

const keyOf = (u: MarksUploadGroup) => `${u.examDate}|${u.examType}|${u.subject}`

// Side panel listing past marks uploads (by exam date, type and subject), each
// with a Delete button that asks for confirmation first.
export default function MarksUploadsDrawer({ onClose }: { onClose: () => void }) {
  const [uploads, setUploads] = useState<MarksUploadGroup[] | null>(null)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let mounted = true
    listMarksUploadsAction().then((r) => {
      if (!mounted) return
      if (!r.ok) setError(r.error)
      else setUploads(r.uploads)
    })
    return () => { mounted = false }
  }, [])

  async function confirmDelete(u: MarksUploadGroup) {
    setDeleting(true)
    setError('')
    const r = await deleteMarksUploadAction({ examDate: u.examDate, examType: u.examType, subject: u.subject })
    setDeleting(false)
    if (!r.ok) { setError(r.error); return }
    setConfirming(null)
    setUploads((prev) => (prev ?? []).filter((x) => keyOf(x) !== keyOf(u)))
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-label="Past marks uploads" className="relative w-full sm:max-w-md h-full bg-white shadow-2xl z-10 flex flex-col">
        <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-100 shrink-0">
          <div>
            <h3 className="text-[15px] font-bold text-neutral-900">Past uploads</h3>
            <p className="text-[12px] text-neutral-500 mt-0.5">Remove the marks filed for any exam date.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100">
            <X size={16} />
          </button>
        </div>

        {error && <p role="alert" className="px-6 py-3 text-[12.5px] text-danger">{error}</p>}
        {!uploads && !error && <div className="flex-1 flex items-center justify-center text-[13px] text-neutral-400">Loading uploads…</div>}

        {uploads && (
          <div className="flex-1 overflow-y-auto divide-y divide-neutral-100">
            {uploads.length === 0 && <p className="px-6 py-8 text-center text-[13px] text-neutral-400">No uploads to show.</p>}
            {uploads.map((u) => (
              <div key={keyOf(u)} className="px-6 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block text-[13px] font-medium text-neutral-900 truncate">{u.subject} · {EXAM_LABEL[u.examType]}</span>
                    <span className="block text-[11.5px] font-mono text-neutral-500">{u.examDate} · {u.marksCount} marks · {u.studentsCount} students</span>
                  </div>
                  {confirming !== keyOf(u) && (
                    <button type="button" onClick={() => { setError(''); setConfirming(keyOf(u)) }} className="shrink-0 inline-flex items-center gap-1 text-[12px] font-medium text-danger bg-danger-bg px-2.5 py-1.5 rounded-lg hover:opacity-80">
                      <Trash2 size={12} /> Delete
                    </button>
                  )}
                </div>
                {confirming === keyOf(u) && (
                  <div className="mt-2.5 rounded-xl bg-danger-bg p-3">
                    <p className="text-[12.5px] text-danger">This removes {u.marksCount} marks and cannot be undone.</p>
                    <div className="flex gap-2 mt-2">
                      <button type="button" disabled={deleting} onClick={() => confirmDelete(u)} className="text-[12px] font-semibold text-white bg-danger px-3 py-1.5 rounded-lg disabled:opacity-60">
                        {deleting ? 'Deleting…' : 'Yes, delete'}
                      </button>
                      <button type="button" disabled={deleting} onClick={() => setConfirming(null)} className="text-[12px] font-medium text-neutral-700 bg-white px-3 py-1.5 rounded-lg disabled:opacity-60">Cancel</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
