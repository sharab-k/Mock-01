import { PARENT_OR_ADMIN, callRoleAction } from '@/lib/api/mobile-role-handler'
import { cancelBookingAction } from '@/lib/actions/meetings'

// A parent cancels their own booking; the administration may cancel any (RLS decides which rows match).
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return callRoleAction(request, PARENT_OR_ADMIN, (_body, supabase) => cancelBookingAction({ id }, supabase), { hasBody: false })
}
