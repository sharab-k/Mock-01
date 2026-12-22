import { callMobileAction } from '@/lib/api/mobile-handler'
import { setFeeCategoryAction } from '@/lib/actions/fees'

// Fee type (monthly / lump sum / scholarship). The action checks for Super Admin.
export async function POST(request: Request) {
  return callMobileAction(request, (body, supabase) =>
    setFeeCategoryAction(body as Parameters<typeof setFeeCategoryAction>[0], supabase),
  )
}
