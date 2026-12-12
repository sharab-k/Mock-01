import { ADMIN_ROLES, callRoleAction } from '@/lib/api/mobile-role-handler'
import { moveRuleAction } from '@/lib/actions/rules'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return callRoleAction(request, ADMIN_ROLES, (body, supabase) =>
    moveRuleAction({ ...body, id } as Parameters<typeof moveRuleAction>[0], supabase),
  )
}
