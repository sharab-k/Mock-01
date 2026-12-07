-- Rollback: supabase/rollbacks/20261203100000_whatsapp_outbox_rollback.sql
--
-- WhatsApp outbox. Every WhatsApp message (absence alert, weekly/monthly
-- report) is first QUEUED here; a worker (app/api/cron/whatsapp) sends them
-- through the configured provider at a steady pace, with retries, and records
-- the outcome. Queuing is separate from sending so that:
--   * marking a student absent never waits on, or fails because of, WhatsApp
--     (CLAUDE.md §7 — a notification problem must not roll back the record);
--   * a 600-message report run is paced instead of sent in one burst;
--   * a provider outage just leaves rows queued for the next run.
-- The portal inbox (portal_notifications) stays the guaranteed copy.

CREATE TYPE public.whatsapp_outbox_kind   AS ENUM ('absence', 'report');
CREATE TYPE public.whatsapp_outbox_status AS ENUM ('queued', 'sending', 'sent', 'failed', 'skipped');

CREATE TABLE public.whatsapp_outbox (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind           public.whatsapp_outbox_kind NOT NULL,
  parent_id      uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  student_id     uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  -- The number exactly as stored on the profile; the worker normalises it to E.164.
  phone_raw      text,
  -- Template variables, e.g. {"student_name":"Ahmed","class":"9th B","date":"3 December 2026"}
  params         jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Reports only: which PDF to attach (rendered by the worker, never stored).
  report_scope   text CHECK (report_scope IN ('week', 'month')),
  report_month   text,
  status         public.whatsapp_outbox_status NOT NULL DEFAULT 'queued',
  attempts       integer NOT NULL DEFAULT 0,
  last_error     text,
  provider_msg_id text,
  -- One message per (parent, student, event) — re-marking or re-pressing "send"
  -- can never double-message a parent.
  dedupe_key     text NOT NULL UNIQUE,
  created_by     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  sent_at        timestamptz
);

-- The worker's "what is due?" scan.
CREATE INDEX idx_whatsapp_outbox_due ON public.whatsapp_outbox (next_attempt_at) WHERE status IN ('queued', 'failed');
CREATE INDEX idx_whatsapp_outbox_student ON public.whatsapp_outbox (student_id);
CREATE INDEX idx_whatsapp_outbox_parent ON public.whatsapp_outbox (parent_id);
CREATE INDEX idx_whatsapp_outbox_created_by ON public.whatsapp_outbox (created_by);

ALTER TABLE public.whatsapp_outbox ENABLE ROW LEVEL SECURITY;

-- Staff can read the queue (to see what failed). Nobody writes through an app
-- role: rows come from the trigger below and the service-role worker only.
CREATE POLICY "staff_read_whatsapp_outbox"
  ON public.whatsapp_outbox FOR SELECT
  USING ((SELECT public.current_role()) IN ('attendance_admin', 'marks_admin', 'super_admin'));

-- Parents who ask to stop receiving WhatsApp. Checked by the worker before every send.
ALTER TABLE public.profiles ADD COLUMN whatsapp_opt_out boolean NOT NULL DEFAULT false;

-- Queue a WhatsApp absence alert for each linked parent whenever an attendance
-- row becomes 'absent' (same firing rules as the portal-inbox trigger).
-- Failures are downgraded to a WARNING so the attendance write always succeeds.
CREATE OR REPLACE FUNCTION public.enqueue_whatsapp_on_absence()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name  text;
  v_grade text;
BEGIN
  -- "9 B", "11" … grade plus section when the student has one.
  SELECT btrim(full_name), btrim(grade_level::text || ' ' || COALESCE(section::text, '')) INTO v_name, v_grade
  FROM public.students WHERE id = NEW.student_id;
  IF NOT FOUND THEN RETURN NEW; END IF;

  INSERT INTO public.whatsapp_outbox (kind, parent_id, student_id, phone_raw, params, dedupe_key, created_by)
  SELECT 'absence', l.parent_id, NEW.student_id, p.phone,
         jsonb_build_object(
           'student_name', v_name,
           'class', COALESCE(v_grade, ''),
           'date', to_char(NEW.class_date, 'FMDD FMMonth YYYY'),
           'subject', NEW.subject
         ),
         'absence:' || l.parent_id || ':' || NEW.student_id || ':' || NEW.class_date || ':' || NEW.subject,
         NEW.marked_by
  FROM public.parent_student_links l
  JOIN public.profiles p ON p.id = l.parent_id
  WHERE l.student_id = NEW.student_id
    AND p.whatsapp_opt_out = false
  ON CONFLICT (dedupe_key) DO NOTHING;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'enqueue_whatsapp_on_absence failed for student %: %', NEW.student_id, SQLERRM;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_whatsapp_absence_insert
  AFTER INSERT ON public.attendance_records
  FOR EACH ROW WHEN (NEW.status = 'absent')
  EXECUTE FUNCTION public.enqueue_whatsapp_on_absence();

CREATE TRIGGER trg_whatsapp_absence_update
  AFTER UPDATE OF status ON public.attendance_records
  FOR EACH ROW WHEN (NEW.status = 'absent' AND OLD.status IS DISTINCT FROM 'absent')
  EXECUTE FUNCTION public.enqueue_whatsapp_on_absence();
