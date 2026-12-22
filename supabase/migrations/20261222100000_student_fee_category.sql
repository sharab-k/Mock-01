-- Rollback: supabase/rollbacks/20261222100000_student_fee_category_rollback.sql
--
-- How a student's fee is handled:
--   regular     — billed month by month (the default, unchanged behaviour)
--   lump_sum    — paid the whole fee at once; never billed monthly
--   scholarship — freeship / scholarship; never billed
-- Only the Super Admin may change it (fees are Super Admin only).

ALTER TABLE public.students
  ADD COLUMN fee_category text NOT NULL DEFAULT 'regular'
  CHECK (fee_category IN ('regular', 'lump_sum', 'scholarship'));

-- Admissions Admin can update other student fields, so RLS alone cannot protect
-- this one column. auth.uid() is NULL for SQL console / service-role work.
CREATE FUNCTION public.students_guard_fee_category() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND (SELECT public.current_role()) IS DISTINCT FROM 'super_admin'
     AND NEW.fee_category IS DISTINCT FROM (CASE WHEN TG_OP = 'UPDATE' THEN OLD.fee_category ELSE 'regular' END)
  THEN
    RAISE EXCEPTION 'Only the Super Admin can change the fee type' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_students_guard_fee_category
  BEFORE INSERT OR UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.students_guard_fee_category();

-- Monthly charge generation and vouchers now skip lump-sum and scholarship students.
CREATE OR REPLACE FUNCTION public.fee_generate_monthly_charges(p_year int, p_month int, p_due date)
RETURNS int LANGUAGE plpgsql SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF (SELECT public.current_role()) IS DISTINCT FROM 'super_admin' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  INSERT INTO public.fee_charges (student_id, head_id, year, month, amount, discount, due_date, created_by)
  SELECT s.id, h.id, p_year, p_month, s.tuition_fee, LEAST(s.monthly_discount, s.tuition_fee), p_due, auth.uid()
  FROM public.students s CROSS JOIN (SELECT id FROM public.fee_heads WHERE name = 'Tuition') h
  WHERE s.deleted_at IS NULL AND s.status = 'active' AND s.fee_category = 'regular'
    AND s.tuition_fee IS NOT NULL AND s.tuition_fee > 0
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.fee_generate_vouchers(p_year int, p_month int, p_due date, p_student_ids uuid[])
RETURNS int LANGUAGE plpgsql SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF (SELECT public.current_role()) IS DISTINCT FROM 'super_admin' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO public.fee_charges (student_id, head_id, year, month, amount, discount, due_date, created_by)
  SELECT s.id, h.id, p_year, p_month, s.tuition_fee, LEAST(s.monthly_discount, s.tuition_fee), p_due, auth.uid()
  FROM public.students s CROSS JOIN (SELECT id FROM public.fee_heads WHERE name = 'Tuition') h
  WHERE s.id = ANY (p_student_ids) AND s.deleted_at IS NULL AND s.status = 'active' AND s.fee_category = 'regular'
    AND s.tuition_fee IS NOT NULL AND s.tuition_fee > 0
  ON CONFLICT DO NOTHING;

  INSERT INTO public.fee_vouchers (student_id, year, month, due_date, amount, generated_by)
  SELECT s.id, p_year, p_month, p_due,
         COALESCE((SELECT sum(cb.due) FROM public.fee_charge_balances cb WHERE cb.student_id = s.id AND cb.year = p_year AND cb.month = p_month), 0),
         auth.uid()
  FROM public.students s
  WHERE s.id = ANY (p_student_ids) AND s.deleted_at IS NULL AND s.status = 'active' AND s.fee_category = 'regular'
  ON CONFLICT (student_id, year, month)
  DO UPDATE SET due_date = EXCLUDED.due_date, amount = EXCLUDED.amount, generated_by = EXCLUDED.generated_by, generated_at = now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
