-- Rollback for 20261228100000_fee_sync_triggers_definer.sql
ALTER FUNCTION public.fee_charges_sync() SECURITY INVOKER;
ALTER FUNCTION public.fee_receipts_sync() SECURITY INVOKER;
