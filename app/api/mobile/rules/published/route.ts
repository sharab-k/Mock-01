import { ADMIN_ROLES, callRoleAction } from '@/lib/api/mobile-role-handler'
import { setRulesPublishedAction } from '@/lib/actions/rules'

// Publish or unpublish one or many pictures ({ ids, published }).
export async function POST(request: Request) {
  return callRoleAction(request, ADMIN_ROLES, (body, supabase) =>
    setRulesPublishedAction(body as Parameters<typeof setRulesPublishedAction>[0], supabase),
  )
}
