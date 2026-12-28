-- Rollback: supabase/rollbacks/20261228100000_fee_sync_triggers_definer_rollback.sql
--
-- Adding a fee charge or receipt as a signed-in Super Admin failed with "permission
-- denied for function fee_sync_monthly_status": these trigger functions ran as the
-- caller, who may not execute that function. They now run as their owner. Trigger
-- functions cannot be called directly, and the tables' RLS still decides who can write.

ALTER FUNCTION public.fee_charges_sync() SECURITY DEFINER;
ALTER FUNCTION public.fee_receipts_sync() SECURITY DEFINER;
