-- Rollback for 20261212100000_app_downloads_bucket.sql
DELETE FROM storage.objects WHERE bucket_id = 'app-downloads';
DELETE FROM storage.buckets WHERE id = 'app-downloads';
