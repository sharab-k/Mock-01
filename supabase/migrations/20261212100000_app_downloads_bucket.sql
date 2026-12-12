-- Rollback: supabase/rollbacks/20261212100000_app_downloads_bucket_rollback.sql
--
-- (UNUSED: the APK is ~53 MB, over Supabase's 50 MB free-plan file cap, so it is
-- served from a GitHub release instead — see app/api/app-download/route.ts.)
-- Public bucket that held the Android app (je-academy.apk) behind the
-- "Download app" button on the public home page.
--
-- It is PUBLIC on purpose: the file is the same app anyone is invited to install,
-- and it contains no secrets (the anon key and API URL baked into it are public
-- by design). There is deliberately no storage policy for anon or authenticated,
-- so nobody can upload, replace or delete through the API with a normal login —
-- only the service role (the release step) can write to it.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'app-downloads',
  'app-downloads',
  true,
  157286400, -- 150 MB
  ARRAY['application/vnd.android.package-archive', 'application/octet-stream', 'application/zip']
)
ON CONFLICT (id) DO NOTHING;
