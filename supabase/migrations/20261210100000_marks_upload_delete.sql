-- ============================================================================
-- Delete a marks bulk upload (one exam date + exam type + subject)
-- ----------------------------------------------------------------------------
-- Marks carry no upload-batch id, so an "upload" is the set of non-custom-test
-- marks sharing (exam_date, exam_type, subject). marks_upload_groups() lists
-- them for the side panel; delete_marks_upload() removes one and returns how
-- many marks went (marks_edit_history cascades with them).
--
-- Both are SECURITY INVOKER: the marks RLS policies (marks_select/marks_delete,
-- marks_admin + super_admin only) still decide what is seen and removed. The
-- explicit role check in delete_marks_upload exists because RLS alone would
-- make a refused caller's DELETE silently remove 0 rows instead of failing.
-- Rollback: supabase/rollbacks/20261210100000_marks_upload_delete_rollback.sql
-- ============================================================================
CREATE OR REPLACE FUNCTION public.marks_upload_groups()
RETURNS TABLE (exam_date date, exam_type public.exam_type, subject text, marks_count integer, students_count integer, last_recorded timestamptz)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT m.exam_date, m.exam_type, m.subject,
         count(*)::integer, count(DISTINCT m.student_id)::integer, max(m.created_at)
  FROM public.marks m
  WHERE m.test_id IS NULL
  GROUP BY m.exam_date, m.exam_type, m.subject
  ORDER BY m.exam_date DESC, m.subject
  LIMIT 500
$$;

CREATE OR REPLACE FUNCTION public.delete_marks_upload(p_exam_date date, p_exam_type public.exam_type, p_subject text)
RETURNS integer
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF public.current_role() NOT IN ('marks_admin', 'super_admin') THEN
    RAISE EXCEPTION 'not authorized to delete marks uploads' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.marks
   WHERE test_id IS NULL AND exam_date = p_exam_date AND exam_type = p_exam_type AND subject = p_subject;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

REVOKE EXECUTE ON FUNCTION public.marks_upload_groups() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.delete_marks_upload(date, public.exam_type, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.marks_upload_groups() TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_marks_upload(date, public.exam_type, text) TO authenticated;
