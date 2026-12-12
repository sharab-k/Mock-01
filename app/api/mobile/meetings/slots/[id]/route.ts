import { ADMIN_ROLES, callRoleAction } from '@/lib/api/mobile-role-handler'
import { deleteSlotAction } from '@/lib/actions/meetings'

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return callRoleAction(request, ADMIN_ROLES, (_body, supabase) => deleteSlotAction({ id }, supabase), { hasBody: false })
}
