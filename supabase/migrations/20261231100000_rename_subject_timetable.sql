-- Rollback: supabase/rollbacks/20261231100000_rename_subject_timetable_rollback.sql
--
-- Renaming a subject now also renames it on that grade's timetable, and picks up
-- marks that differ from the subject's name only in capitals or outer spaces.
--
-- attendance_records is left alone on purpose: subject-wise attendance uses the
-- fixed names in lib/attendance/first-year-subjects.ts, not the subjects table,
-- and looks past days up by them.
--
-- SECURITY DEFINER because only a super admin may write the timetable directly,
-- while a marks admin may rename subjects. The role check below is the boundary.

CREATE OR REPLACE FUNCTION public.rename_subject(p_id uuid, p_name text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.subjects%ROWTYPE;
BEGIN
  IF COALESCE((SELECT public.current_role())::text, '') NOT IN ('marks_admin', 'super_admin') THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO s FROM public.subjects WHERE id = p_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Subject not found'; END IF;
  -- Two subjects differing only in capitals would share each other's records.
  IF EXISTS (SELECT 1 FROM public.subjects o WHERE o.grade_level = s.grade_level AND o.id <> p_id
             AND o.deleted_at IS NULL AND lower(btrim(o.name)) = lower(btrim(p_name))) THEN
    RAISE EXCEPTION 'That grade already has this subject' USING ERRCODE = '23505';
  END IF;
  UPDATE public.subjects SET name = p_name WHERE id = p_id;
  UPDATE public.marks m SET subject = p_name FROM public.students st
    WHERE st.id = m.student_id AND st.grade_level = s.grade_level AND lower(btrim(m.subject)) = lower(btrim(s.name));
  UPDATE public.mark_absences a SET subject = p_name FROM public.students st
    WHERE st.id = a.student_id AND st.grade_level = s.grade_level AND lower(btrim(a.subject)) = lower(btrim(s.name));
  UPDATE public.class_timetable_periods t SET subject = p_name
    WHERE t.grade_level = s.grade_level::text AND lower(btrim(t.subject)) = lower(btrim(s.name));
END $$;
REVOKE EXECUTE ON FUNCTION public.rename_subject(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rename_subject(uuid, text) TO authenticated;
