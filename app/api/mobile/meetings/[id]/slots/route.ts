import { ADMIN_ROLES, callRoleAction } from '@/lib/api/mobile-role-handler'
import { addSlotsAction } from '@/lib/actions/meetings'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return callRoleAction(request, ADMIN_ROLES, (body, supabase) =>
    addSlotsAction({ ...body, meetingId: id } as Parameters<typeof addSlotsAction>[0], supabase),
  )
}
