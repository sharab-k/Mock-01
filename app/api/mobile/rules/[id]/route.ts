import { ADMIN_ROLES, callRoleAction } from '@/lib/api/mobile-role-handler'
import { deleteRuleAction, updateRuleAction } from '@/lib/actions/rules'

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params
  return callRoleAction(request, ADMIN_ROLES, (body, supabase) =>
    updateRuleAction({ ...body, id } as Parameters<typeof updateRuleAction>[0], supabase),
  )
}

export async function DELETE(request: Request, { params }: Ctx) {
  const { id } = await params
  return callRoleAction(request, ADMIN_ROLES, (_body, supabase) => deleteRuleAction({ id }, supabase), { hasBody: false })
}
