import { callRoleAction } from '@/lib/api/mobile-role-handler'
import { bookSlotAction } from '@/lib/actions/meetings'

// A parent books one slot for one of their own children.
export async function POST(request: Request) {
  return callRoleAction(request, ['parent'], (body, supabase) =>
    bookSlotAction(body as Parameters<typeof bookSlotAction>[0], supabase),
  )
}
