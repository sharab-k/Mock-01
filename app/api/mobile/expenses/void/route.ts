import { callMobileAction } from '@/lib/api/mobile-handler'
import { voidExpenseAction } from '@/lib/actions/expenses'

export async function POST(request: Request) {
  return callMobileAction(request, (body, supabase) =>
    voidExpenseAction(body as Parameters<typeof voidExpenseAction>[0], supabase))
}
