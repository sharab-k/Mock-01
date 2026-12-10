import { callMobileAction } from '@/lib/api/mobile-handler'
import { deleteMarksUploadAction } from '@/lib/actions/marks-uploads'

export async function POST(request: Request) {
  return callMobileAction(request, (body, supabase) =>
    deleteMarksUploadAction(body as Parameters<typeof deleteMarksUploadAction>[0], supabase),
  )
}
