import { callMobileAction } from '@/lib/api/mobile-handler'
import { listMarksUploadsAction } from '@/lib/actions/marks-uploads'

// Past uploads for the mobile side panel (marks_admin / super_admin only —
// authorisation lives in the action and, below it, the database).
export async function POST(request: Request) {
  return callMobileAction(request, (_body, supabase) => listMarksUploadsAction(supabase))
}
