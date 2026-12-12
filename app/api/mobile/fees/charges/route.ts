import { callMobileAction } from '@/lib/api/mobile-handler'
import { addChargeAction } from '@/lib/actions/fees'

export async function POST(request: Request) {
  return callMobileAction(request, (body, supabase) =>
    addChargeAction(body as Parameters<typeof addChargeAction>[0], supabase))
}
