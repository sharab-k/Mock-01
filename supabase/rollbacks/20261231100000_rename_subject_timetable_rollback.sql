-- Restores rename_subject as 20261229100000 created it. Names already changed by a
-- rename stay changed.
CREATE OR REPLACE FUNCTION public.rename_subject(p_id uuid, p_name text) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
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
