import 'server-only'
import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { authenticateBearerRequest } from '@/lib/supabase/bearer'
import type { Database } from '@/types/supabase'

export type Role = Database['public']['Enums']['user_role']
export const ADMIN_ROLES = ['super_admin', 'admissions_admin'] as const satisfies readonly Role[]
export const PARENT_OR_ADMIN = ['parent', ...ADMIN_ROLES] as const satisfies readonly Role[]

export type RoleAuth =
  | { ok: true; supabase: SupabaseClient<Database>; userId: string; role: Role }
  | { ok: false; response: NextResponse }

// Bearer-authenticates the request, then refuses (403) unless the caller's profile role is one of
// `roles`. This is an early, friendly gate only — the actions and RLS still decide what the caller
// can actually read or change.
export async function authenticateRole(request: Request, roles: readonly Role[]): Promise<RoleAuth> {
  const auth = await authenticateBearerRequest(request)
  if (!auth.ok) return { ok: false, response: NextResponse.json({ error: auth.error }, { status: auth.status }) }

  const { data: profile } = await auth.supabase.from('profiles').select('role').eq('id', auth.userId).single()
  const role = profile?.role ?? null
  if (!role || !roles.includes(role)) return { ok: false, response: NextResponse.json({ error: 'Not authorized.' }, { status: 403 }) }
  return { ok: true, supabase: auth.supabase, userId: auth.userId, role }
}

type ActionResult = ({ ok: true } & Record<string, unknown>) | { ok: false; error: string }

// Like callMobileAction (lib/api/mobile-handler.ts) but with the role gate in front, and with the
// body supplied by the caller's `build` so a route can merge in its path id.
export async function callRoleAction<T extends ActionResult>(
  request: Request,
  roles: readonly Role[],
  run: (body: Record<string, unknown>, supabase: SupabaseClient<Database>) => Promise<T>,
  options: { hasBody?: boolean } = {},
): Promise<NextResponse> {
  const auth = await authenticateRole(request, roles)
  if (!auth.ok) return auth.response

  let body: Record<string, unknown> = {}
  if (options.hasBody !== false) {
    const parsed: unknown = await request.json().catch(() => null)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
    body = parsed as Record<string, unknown>
  }
  const result = await run(body, auth.supabase)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: /not (authorized|signed in)/i.test(result.error) ? 403 : 400 })
  return NextResponse.json(result)
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
