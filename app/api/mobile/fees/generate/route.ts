import { callMobileAction } from '@/lib/api/mobile-handler'
import { generateMonthlyChargesAction } from '@/lib/actions/fees'

export async function POST(request: Request) {
  return callMobileAction(request, (body, supabase) =>
    generateMonthlyChargesAction(body as Parameters<typeof generateMonthlyChargesAction>[0], supabase))
}
