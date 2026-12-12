import { callMobileAction } from '@/lib/api/mobile-handler'
import { voidReceiptAction } from '@/lib/actions/fees'

export async function POST(request: Request) {
  return callMobileAction(request, (body, supabase) =>
    voidReceiptAction(body as Parameters<typeof voidReceiptAction>[0], supabase))
}
