-- Rollback: supabase/rollbacks/20261229100000_marks_absent_remarks_subject_rename_rollback.sql
--
-- 1. "Absent" for an exam is its own row here, never a 0 in marks, so it cannot
--    pull down any average.
-- 2. A teacher's remark on a mark.
-- 3. Renaming a subject carries its recorded marks with it.

ALTER TABLE public.marks ADD COLUMN remarks text CHECK (remarks IS NULL OR char_length(remarks) <= 200);

CREATE TABLE public.mark_absences (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject     text NOT NULL,
  exam_type   public.exam_type NOT NULL,
  term        text NOT NULL,
  exam_date   date NOT NULL,
  test_id     uuid REFERENCES public.tests(id) ON DELETE CASCADE,
  remarks     text CHECK (remarks IS NULL OR char_length(remarks) <= 200),
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_mark_absences ON public.mark_absences (student_id, subject, exam_type, exam_date, test_id) NULLS NOT DISTINCT;
CREATE INDEX idx_mark_absences_exam ON public.mark_absences (exam_date, subject);
CREATE INDEX idx_mark_absences_test ON public.mark_absences (test_id);
CREATE INDEX idx_mark_absences_recorded_by ON public.mark_absences (recorded_by);

ALTER TABLE public.mark_absences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mark_absences_select" ON public.mark_absences FOR SELECT TO authenticated
  USING ((SELECT public.current_role()) IN ('marks_admin', 'super_admin')
    OR EXISTS (SELECT 1 FROM public.parent_student_links l WHERE l.student_id = mark_absences.student_id AND l.parent_id = (SELECT auth.uid())));
CREATE POLICY "mark_absences_insert" ON public.mark_absences FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.current_role()) IN ('marks_admin', 'super_admin'));
CREATE POLICY "mark_absences_update" ON public.mark_absences FOR UPDATE TO authenticated
  USING ((SELECT public.current_role()) IN ('marks_admin', 'super_admin'))
  WITH CHECK ((SELECT public.current_role()) IN ('marks_admin', 'super_admin'));
CREATE POLICY "mark_absences_delete" ON public.mark_absences FOR DELETE TO authenticated
  USING ((SELECT public.current_role()) IN ('marks_admin', 'super_admin'));

-- A new score ends an "absent" for the same exam, however the score was entered
-- (web sheet, class test, spreadsheet upload or phone app).
CREATE FUNCTION public.marks_clear_absence() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  DELETE FROM public.mark_absences a
   WHERE a.student_id = NEW.student_id AND a.subject = NEW.subject AND a.exam_type = NEW.exam_type
     AND a.exam_date = NEW.exam_date AND a.test_id IS NOT DISTINCT FROM NEW.test_id;
  RETURN NULL;
END $$;
CREATE TRIGGER marks_clear_absence AFTER INSERT ON public.marks
  FOR EACH ROW EXECUTE FUNCTION public.marks_clear_absence();

-- Runs as the caller, so RLS still decides who may change what.
CREATE FUNCTION public.rename_subject(p_id uuid, p_name text) RETURNS void
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE s public.subjects%ROWTYPE;
BEGIN
  IF (SELECT public.current_role()) NOT IN ('marks_admin', 'super_admin') THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO s FROM public.subjects WHERE id = p_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Subject not found'; END IF;
  UPDATE public.subjects SET name = p_name WHERE id = p_id;
  UPDATE public.marks m SET subject = p_name FROM public.students st
    WHERE st.id = m.student_id AND st.grade_level = s.grade_level AND m.subject = s.name;
  UPDATE public.mark_absences a SET subject = p_name FROM public.students st
    WHERE st.id = a.student_id AND st.grade_level = s.grade_level AND a.subject = s.name;
END $$;
REVOKE EXECUTE ON FUNCTION public.rename_subject(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rename_subject(uuid, text) TO authenticated;
