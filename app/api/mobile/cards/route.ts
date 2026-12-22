import { NextResponse } from 'next/server'
import { fetchAllRows } from '@/lib/db/fetch-all'
import { authenticateRole } from '@/lib/api/mobile-finance'

// The ID-card list (the web's /super-admin/cards). The PDF and the group change go through the
// existing /api/students/cards and /api/students/[id]/group routes, which accept a bearer token.
export async function GET(request: Request) {
  const auth = await authenticateRole(request, 'super_admin')
  if (!auth.ok) return auth.response
  const supabase = auth.supabase
  const now = new Date()

  const [rows, payments] = await Promise.all([
    fetchAllRows((from, to) =>
      supabase.from('students')
        .select('id, roll_number, full_name, grade_level, section, status, gr_number, card_group, fee_category')
        .is('deleted_at', null).order('list_sort', { ascending: true }).order('id').range(from, to)),
    fetchAllRows((from, to) =>
      supabase.from('fee_payments').select('student_id, status')
        .eq('year', now.getFullYear()).eq('month', now.getMonth() + 1).order('student_id').range(from, to)),
  ])
  const feeByStudent = new Map(payments.map((p) => [p.student_id, p.status]))
  const students = rows.map((s) => ({
    id: s.id, full_name: s.full_name.trim(), gr_number: s.gr_number?.trim() || null, roll_number: s.roll_number,
    grade: s.grade_level, section: s.section, status: s.status === 'active' ? 'Active' : 'Inactive',
    card_group: s.card_group, fee_status: s.fee_category !== 'regular' || feeByStudent.get(s.id) === 'paid' ? 'paid' : 'unpaid',
  }))
  return NextResponse.json({ students })
}
