import { NextResponse } from 'next/server'
import { ADMIN_ROLES, PARENT_OR_ADMIN, authenticateRole } from '@/lib/api/mobile-role-handler'
import { fetchAllRules, fetchPublishedRules } from '@/lib/rules/data'

// Administration: every picture, drafts included. Parent: published pictures only, in the academy's
// order or newest first. Uploading new pictures goes to the shared multipart route POST /api/rules.
export async function GET(request: Request) {
  const auth = await authenticateRole(request, PARENT_OR_ADMIN)
  if (!auth.ok) return auth.response

  if ((ADMIN_ROLES as readonly string[]).includes(auth.role)) {
    return NextResponse.json({ role: auth.role, rules: await fetchAllRules(auth.supabase) })
  }
  const sort = new URL(request.url).searchParams.get('sort') === 'latest' ? 'latest' : 'academy'
  return NextResponse.json({ role: auth.role, rules: await fetchPublishedRules(sort, auth.supabase) })
}
