-- Rollback for 20261229100000_marks_absent_remarks_subject_rename.sql
DROP FUNCTION IF EXISTS public.rename_subject(uuid, text);
DROP TRIGGER IF EXISTS marks_clear_absence ON public.marks;
DROP FUNCTION IF EXISTS public.marks_clear_absence();
DROP TABLE IF EXISTS public.mark_absences;
ALTER TABLE public.marks DROP COLUMN IF EXISTS remarks;
