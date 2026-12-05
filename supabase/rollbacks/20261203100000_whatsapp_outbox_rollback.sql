DROP TRIGGER IF EXISTS trg_whatsapp_absence_insert ON public.attendance_records;
DROP TRIGGER IF EXISTS trg_whatsapp_absence_update ON public.attendance_records;
DROP FUNCTION IF EXISTS public.enqueue_whatsapp_on_absence();
ALTER TABLE public.profiles DROP COLUMN IF EXISTS whatsapp_opt_out;
DROP TABLE IF EXISTS public.whatsapp_outbox;
DROP TYPE IF EXISTS public.whatsapp_outbox_status;
DROP TYPE IF EXISTS public.whatsapp_outbox_kind;
